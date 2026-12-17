/** Stand-ins for the network, for the tests of the build-time GitHub reads. */
import { vi } from 'vitest';

/** A fetch that answers each URL from `routes`, matched by how the URL ends, and 404 for anything else. */
export function fakeFetch(routes: Record<string, () => Response>) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    const route = Object.entries(routes).find(([suffix]) => url.endsWith(suffix));
    return route ? route[1]() : new Response('Not Found', { status: 404, statusText: 'Not Found' });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

/** A fetch with no network. */
export const offline: typeof fetch = async () => {
  throw new TypeError('fetch failed');
};

/** A route that answers with `body` as JSON. */
export const api = (body: unknown) => () => Response.json(body);
/** A route that answers with `body` as text. */
export const text = (body: string) => () => new Response(body);

/** A local build. */
export const LOCAL = {};
/** A build in GitHub Actions, with the workflow's token. */
export const ACTIONS = { CI: 'true', GITHUB_ACTIONS: 'true', GITHUB_TOKEN: 'ghs_token' };
