/**
 * The latest RavensKeep release, read from the GitHub API when the site builds, so the download
 * button links straight to the installer and names its version without any JavaScript.
 */

import { getApi, getOk, type GitHubReadOptions, type GitHubRelease, readOrFallback, RELEASES_API } from './github';
import { LINKS } from './site';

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

/**
 * Reads the latest release. In CI a failure throws, so the build fails and the last good
 * deployment stays live. Elsewhere it warns and returns {@link RELEASE_FALLBACK}.
 */
export async function loadRelease({
  fetch: fetchFn = fetch,
  env = process.env,
  warn,
}: GitHubReadOptions = {}): Promise<ReleaseInfo> {
  return readOrFallback(
    () => fetchRelease(fetchFn, env.GITHUB_TOKEN),
    {
      what: 'the latest RavensKeep release',
      instead: `Linking to ${RELEASE_FALLBACK.exeUrl} with no version.`,
      value: RELEASE_FALLBACK,
    },
    { env, warn },
  );
}

async function fetchRelease(fetchFn: typeof fetch, token: string | undefined): Promise<Release> {
  const release = await getApi<GitHubRelease>(fetchFn, `${RELEASES_API}/latest`, token);
  if (!release.published_at) throw new Error(`release ${release.tag_name} isn't published`);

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
