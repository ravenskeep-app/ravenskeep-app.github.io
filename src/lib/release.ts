/**
 * The latest RavensKeep release, read from the GitHub API when the site builds, so the download
 * button links straight to the installer and names its version without any JavaScript.
 */

import { LINKS } from './site';

const LATEST_RELEASE_API = 'https://api.github.com/repos/ravenskeep-app/releases/releases/latest';
const INSTALLER = /^RavensKeep-Setup-.+\.exe$/;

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
  return [env.CI, env.GITHUB_ACTIONS].some((v) => v !== undefined && v !== '' && v !== 'false');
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

  const exe = release.assets.find((a) => INSTALLER.test(a.name));
  if (!exe) throw new Error(`release ${release.tag_name} has no RavensKeep-Setup-*.exe asset`);
  const checksum = release.assets.find((a) => a.name === `${exe.name}.sha256`);
  if (!checksum) throw new Error(`release ${release.tag_name} has no ${exe.name}.sha256 asset`);

  return {
    version: release.tag_name.replace(/^v/, ''),
    date: release.published_at,
    exeUrl: exe.browser_download_url,
    exeSize: exe.size,
    sha256: parseSha256(await getOk(fetchFn, checksum.browser_download_url).then((r) => r.text())),
  };
}

async function getOk(fetchFn: typeof fetch, url: string, headers?: Record<string, string>): Promise<Response> {
  const response = await fetchFn(url, { headers });
  if (!response.ok) throw new Error(`GET ${url} answered ${response.status} ${response.statusText}`.trim());
  return response;
}

/** The hash from a `sha256sum`-style file: "<hex>  <file name>". */
export function parseSha256(text: string): string {
  const hash = text.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('the .sha256 asset holds no SHA-256');
  return hash;
}

let cached: Promise<ReleaseInfo> | undefined;

/** The latest release, read once per build however many components ask. */
export function getRelease(): Promise<ReleaseInfo> {
  return (cached ??= loadRelease());
}

/** "17 MB" for an installer of 17,483,944 bytes, as Windows counts megabytes. */
export function formatSize(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** "9 December 2026". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
