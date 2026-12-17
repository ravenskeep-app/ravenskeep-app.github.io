/**
 * The latest RavensKeep release, read from the GitHub API when the site builds, so the download
 * button links straight to the installer and names its version without any JavaScript.
 */

import { LINKS } from './site';

const LATEST_RELEASE_API = 'https://api.github.com/repos/ravenskeep-app/releases/releases/latest';
/** How long each request may take before the read counts as failed, so a hung request can't stall the build. */
const FETCH_TIMEOUT_MS = 20_000;

/** The latest release's installer. */
export interface Release {
  /** The version without its leading "v", such as "0.1.4". */
  version: string;
  /** When the release was published, as an ISO 8601 timestamp. */
  date: string;
  exeUrl: string;
  /** The installer's size in bytes. */
  exeSize: number;
  /** The installer's SHA-256, as lowercase hex. */
  sha256: string;
}

/**
 * What the site shows when it couldn't read the release, in local development only: a link to
 * the latest release on GitHub, and no version.
 */
export interface ReleaseFallback {
  version: null;
  date: null;
  exeUrl: string;
  exeSize: null;
  sha256: null;
}

export type ReleaseInfo = Release | ReleaseFallback;

export const RELEASE_FALLBACK: ReleaseFallback = {
  version: null,
  date: null,
  exeUrl: LINKS.latestRelease,
  exeSize: null,
  sha256: null,
};

interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface GitHubRelease {
  tag_name: string;
  published_at: string;
  assets: GitHubAsset[];
}

export interface LoadReleaseOptions {
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
  warn?: (message: string) => void;
}

/** Whether the build runs in CI, where a missing release must fail the build. */
export function isCI(env: Record<string, string | undefined>): boolean {
  return [env.CI, env.GITHUB_ACTIONS].some((v) => !['', '0', 'false'].includes((v ?? '').trim().toLowerCase()));
}

/**
 * Reads the latest release. In CI a failure throws, so the build fails and the last good
 * deployment stays live. Elsewhere it warns and returns {@link RELEASE_FALLBACK}.
 */
export async function loadRelease({
  fetch: fetchFn = fetch,
  env = process.env,
  warn = console.warn,
}: LoadReleaseOptions = {}): Promise<ReleaseInfo> {
  try {
    return await fetchRelease(fetchFn, env.GITHUB_TOKEN);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (isCI(env)) throw new Error(`Couldn't read the latest RavensKeep release: ${reason}`, { cause: error });
    warn(`[release] Couldn't read the latest release (${reason}). Linking to ${RELEASE_FALLBACK.exeUrl} with no version.`);
    return RELEASE_FALLBACK;
  }
}

async function fetchRelease(fetchFn: typeof fetch, token: string | undefined): Promise<Release> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const release = (await getOk(fetchFn, LATEST_RELEASE_API, headers).then((r) => r.json())) as GitHubRelease;

  // The installer named for this release's tag, so a beta or other build beside it is never picked.
  const version = release.tag_name.replace(/^v/, '');
  const exeName = `RavensKeep-Setup-${version}.exe`;
  const exe = release.assets.find((a) => a.name === exeName);
  if (!exe) throw new Error(`release ${release.tag_name} has no ${exeName} asset`);
  const checksum = release.assets.find((a) => a.name === `${exeName}.sha256`);
  if (!checksum) throw new Error(`release ${release.tag_name} has no ${exeName}.sha256 asset`);

  return {
    version,
    date: release.published_at,
    exeUrl: exe.browser_download_url,
    exeSize: exe.size,
    sha256: parseSha256(await getOk(fetchFn, checksum.browser_download_url).then((r) => r.text()), exeName),
  };
}

async function getOk(fetchFn: typeof fetch, url: string, headers?: Record<string, string>): Promise<Response> {
  const response = await fetchFn(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GET ${url} answered ${response.status} ${response.statusText}`.trim());
  return response;
}

/**
 * The hash of `fileName` from a `sha256sum`-style file, whose lines read "<hex>  <file name>"
 * (or "<hex> *<file name>"). A file of one bare hash, with no name, is taken as that file's.
 */
export function parseSha256(text: string, fileName: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim().match(/^([0-9a-f]{64})(?:\s+\*?(.+))?$/i))
    .filter((m) => m !== null);
  const line = lines.find((m) => m[2] === fileName) ?? (lines.length === 1 && !lines[0][2] ? lines[0] : undefined);
  if (!line) throw new Error(`the .sha256 asset holds no SHA-256 for ${fileName}`);
  return line[1].toLowerCase();
}

/**
 * Wraps `load` so that callers share one read, and keep a successful one. A fallback (or an
 * error) isn't kept, so `npm run dev` started offline picks the release up once it's back online.
 */
export function cacheRelease(load: () => Promise<ReleaseInfo>): () => Promise<ReleaseInfo> {
  let cached: Promise<ReleaseInfo> | undefined;
  return () => {
    if (!cached) {
      const pending = load();
      cached = pending;
      const forget = () => {
        if (cached === pending) cached = undefined;
      };
      pending.then((release) => release.version === null && forget(), forget);
    }
    return cached;
  };
}

/** The latest release, read once per build however many components ask. */
export const getRelease = cacheRelease(() => loadRelease());

/** "17 MB" for an installer of 17,483,944 bytes, as Windows counts megabytes. */
export function formatSize(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** "9 December 2026". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
