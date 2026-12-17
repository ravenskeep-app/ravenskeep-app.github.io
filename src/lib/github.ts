/**
 * Reading `ravenskeep-app/releases` from the GitHub API when the site builds. The download
 * button (`release.ts`) and the changelog (`changelog.ts`) share these, so both send the same
 * headers, give up on a hung request the same way, and fail a CI build the same way.
 */

export const RELEASES_API = 'https://api.github.com/repos/ravenskeep-app/releases/releases';

/** How long each request may take before the read counts as failed, so a hung request can't stall the build. */
const FETCH_TIMEOUT_MS = 20_000;

export type Env = Record<string, string | undefined>;

/** A release, as the API's `releases` endpoints return it. Only the fields the site reads. */
export interface GitHubRelease {
  tag_name: string;
  name: string | null;
  /** Null for a draft, which was never published. */
  published_at: string | null;
  html_url: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: GitHubAsset[];
}

export interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

/** What every read from GitHub can be given, so the tests can stand in for the network. */
export interface GitHubReadOptions {
  fetch?: typeof fetch;
  env?: Env;
  warn?: (message: string) => void;
}

/** Whether the build runs in CI, where a failed read must fail the build. */
export function isCI(env: Env): boolean {
  return [env.CI, env.GITHUB_ACTIONS].some((v) => !['', '0', 'false'].includes((v ?? '').trim().toLowerCase()));
}

/** GETs `url`, and throws unless it answers 2xx. */
export async function getOk(fetchFn: typeof fetch, url: string, headers?: Record<string, string>): Promise<Response> {
  const response = await fetchFn(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GET ${url} answered ${response.status} ${response.statusText}`.trim());
  return response;
}

/** GETs a GitHub API URL as JSON, with `GITHUB_TOKEN` when it's set, to use its quota. */
export async function getApi<T>(fetchFn: typeof fetch, url: string, token: string | undefined): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return (await getOk(fetchFn, url, headers).then((r) => r.json())) as T;
}

/** What {@link readOrFallback} reads, and what the site shows when it can't. */
export interface Fallback<F> {
  /** What is read, for the messages: "the latest RavensKeep release". */
  what: string;
  /** What the site does instead, for the warning: "Linking to … with no version." */
  instead: string;
  value: F;
}

/**
 * Runs `read`. In CI a failure throws, so the build fails and the last good deployment stays
 * live. Elsewhere, such as `npm run dev` without a network, it warns and returns the fallback.
 */
export async function readOrFallback<T, F>(
  read: () => Promise<T>,
  { what, instead, value }: Fallback<F>,
  { env = process.env, warn = console.warn }: Pick<GitHubReadOptions, 'env' | 'warn'> = {},
): Promise<T | F> {
  try {
    return await read();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (isCI(env)) throw new Error(`Couldn't read ${what}: ${reason}`, { cause: error });
    warn(`[github] Couldn't read ${what} (${reason}). ${instead}`);
    return value;
  }
}
