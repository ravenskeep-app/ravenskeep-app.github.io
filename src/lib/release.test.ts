import { describe, expect, it, vi } from 'vitest';
import {
  cacheRelease,
  formatDate,
  formatSize,
  isCI,
  loadRelease,
  parseSha256,
  RELEASE_FALLBACK,
  type ReleaseInfo,
} from './release';

const SHA = 'fa2ebfdd99111b4c8ae9c25fe09982949b36b661b72a460b3c904d7edca6e4b5';
const EXE_URL = 'https://github.com/ravenskeep-app/releases/releases/download/v0.1.4/RavensKeep-Setup-0.1.4.exe';

const latest = {
  tag_name: 'v0.1.4',
  published_at: '2026-12-09T07:11:01Z',
  assets: [
    { name: 'RavensKeep-Setup-0.1.4.exe', size: 17483944, browser_download_url: EXE_URL },
    { name: 'RavensKeep-Setup-0.1.4.exe.sha256', size: 94, browser_download_url: `${EXE_URL}.sha256` },
  ],
};

/** A fetch that answers each URL from `routes`, and 404 for anything else. */
function fakeFetch(routes: Record<string, () => Response>) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    const route = Object.entries(routes).find(([suffix]) => url.endsWith(suffix));
    return route ? route[1]() : new Response('Not Found', { status: 404, statusText: 'Not Found' });
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

/** A fetch with no network. */
const offline: typeof fetch = async () => {
  throw new TypeError('fetch failed');
};

const api = (body: unknown) => () => Response.json(body);
const text = (body: string) => () => new Response(body);
const good = () =>
  fakeFetch({
    '/releases/latest': api(latest),
    '.exe.sha256': text(`${SHA}  RavensKeep-Setup-0.1.4.exe\r\n`),
  });

const LOCAL = {};
const ACTIONS = { CI: 'true', GITHUB_ACTIONS: 'true', GITHUB_TOKEN: 'ghs_token' };

describe('loadRelease', () => {
  it('reads the tag, date, installer and its SHA-256', async () => {
    const release = await loadRelease({ fetch: good(), env: LOCAL });
    expect(release).toEqual({
      version: '0.1.4',
      date: '2026-12-09T07:11:01Z',
      exeUrl: EXE_URL,
      exeSize: 17483944,
      sha256: SHA,
    });
  });

  it('sends GITHUB_TOKEN to the API when it is set', async () => {
    const fetch = good();
    await loadRelease({ fetch, env: ACTIONS });
    const [url, init] = fetch.mock.calls[0];
    expect(String(url)).toBe('https://api.github.com/repos/ravenskeep-app/releases/releases/latest');
    expect(init.headers.Authorization).toBe('Bearer ghs_token');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('picks the installer named for the tag, not a beta or arm64 build beside it', async () => {
    const assets = [
      { name: 'notes.txt', size: 1, browser_download_url: 'https://x/notes.txt' },
      { name: 'RavensKeep-Setup-0.1.5-beta.exe', size: 1, browser_download_url: 'https://x/beta.exe' },
      { name: 'RavensKeep-Setup-0.1.4-arm64.exe', size: 1, browser_download_url: 'https://x/arm64.exe' },
      ...latest.assets,
    ];
    const fetch = fakeFetch({
      '/releases/latest': api({ ...latest, assets }),
      '.exe.sha256': text(SHA),
    });
    expect((await loadRelease({ fetch, env: LOCAL })).exeUrl).toBe(EXE_URL);
  });

  describe('in CI', () => {
    it('fails when the API request fails', async () => {
      const fetch = fakeFetch({ '/releases/latest': () => new Response('', { status: 500, statusText: 'Server Error' }) });
      await expect(loadRelease({ fetch, env: ACTIONS })).rejects.toThrow(/500 Server Error/);
    });

    it('fails when there is no network', async () => {
      await expect(loadRelease({ fetch: offline, env: { GITHUB_ACTIONS: 'true' } })).rejects.toThrow(/fetch failed/);
    });

    it('fails when the release has no installer', async () => {
      const fetch = fakeFetch({ '/releases/latest': api({ ...latest, assets: [latest.assets[1]] }) });
      await expect(loadRelease({ fetch, env: ACTIONS })).rejects.toThrow(/no RavensKeep-Setup-0\.1\.4\.exe asset/);
    });

    it('fails when the only installer is for another version', async () => {
      const assets = [
        { name: 'RavensKeep-Setup-0.1.5-beta.exe', size: 1, browser_download_url: 'https://x/beta.exe' },
        { name: 'RavensKeep-Setup-0.1.5-beta.exe.sha256', size: 1, browser_download_url: 'https://x/beta.exe.sha256' },
      ];
      const fetch = fakeFetch({ '/releases/latest': api({ ...latest, assets }) });
      await expect(loadRelease({ fetch, env: ACTIONS })).rejects.toThrow(/no RavensKeep-Setup-0\.1\.4\.exe asset/);
    });

    it('fails when the checksum file has no line for the installer', async () => {
      const fetch = fakeFetch({
        '/releases/latest': api(latest),
        '.exe.sha256': text(`${SHA}  RavensKeep-Setup-0.1.3.exe\n`),
      });
      await expect(loadRelease({ fetch, env: ACTIONS })).rejects.toThrow(/no SHA-256 for RavensKeep-Setup-0\.1\.4\.exe/);
    });

    it('fails when the release has no checksum', async () => {
      const fetch = fakeFetch({ '/releases/latest': api({ ...latest, assets: [latest.assets[0]] }) });
      await expect(loadRelease({ fetch, env: ACTIONS })).rejects.toThrow(/no RavensKeep-Setup-0\.1\.4\.exe\.sha256 asset/);
    });

    it('fails when the checksum file holds no hash', async () => {
      const fetch = fakeFetch({ '/releases/latest': api(latest), '.exe.sha256': text('oops') });
      await expect(loadRelease({ fetch, env: { CI: '1' } })).rejects.toThrow(/holds no SHA-256/);
    });
  });

  describe('locally', () => {
    it('falls back to the latest-release page with a warning', async () => {
      const warn = vi.fn();
      const release = await loadRelease({ fetch: offline, env: LOCAL, warn });
      expect(release).toEqual(RELEASE_FALLBACK);
      expect(release.exeUrl).toBe('https://github.com/ravenskeep-app/releases/releases/latest');
      expect(release.version).toBeNull();
      expect(warn).toHaveBeenCalledOnce();
      expect(warn.mock.calls[0][0]).toMatch(/fetch failed/);
    });

    it('falls back when the release has no installer', async () => {
      const warn = vi.fn();
      const fetch = fakeFetch({ '/releases/latest': api({ ...latest, assets: [] }) });
      expect(await loadRelease({ fetch, env: { CI: 'false' }, warn })).toEqual(RELEASE_FALLBACK);
      expect(warn).toHaveBeenCalledOnce();
    });
  });
});

describe('cacheRelease', () => {
  const release = {
    version: '0.1.4',
    date: '2026-12-09T07:11:01Z',
    exeUrl: EXE_URL,
    exeSize: 17483944,
    sha256: SHA,
  };

  it('shares one read between callers and keeps a success', async () => {
    const load = vi.fn(async () => release);
    const get = cacheRelease(load);
    expect(await Promise.all([get(), get()])).toEqual([release, release]);
    expect(await get()).toBe(release);
    expect(load).toHaveBeenCalledOnce();
  });

  it('reads again after a fallback', async () => {
    const load = vi.fn<() => Promise<ReleaseInfo>>().mockResolvedValueOnce(RELEASE_FALLBACK).mockResolvedValueOnce(release);
    const get = cacheRelease(load);
    expect(await get()).toBe(RELEASE_FALLBACK);
    expect(await get()).toBe(release);
    expect(await get()).toBe(release);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reads again after an error', async () => {
    const load = vi.fn<() => Promise<ReleaseInfo>>().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(release);
    const get = cacheRelease(load);
    await expect(get()).rejects.toThrow('down');
    expect(await get()).toBe(release);
  });
});

describe('isCI', () => {
  it.each([
    [{}, false],
    [{ CI: '' }, false],
    [{ CI: 'false' }, false],
    [{ CI: 'False' }, false],
    [{ CI: 'FALSE' }, false],
    [{ CI: '0' }, false],
    [{ CI: '0', GITHUB_ACTIONS: 'false' }, false],
    [{ CI: 'true' }, true],
    [{ CI: '1' }, true],
    [{ GITHUB_ACTIONS: 'true' }, true],
  ])('%o is %s', (env, expected) => {
    expect(isCI(env)).toBe(expected);
  });
});

describe('parseSha256', () => {
  const EXE = 'RavensKeep-Setup-0.1.4.exe';
  const OTHER = 'f'.repeat(64);

  it('reads a sha256sum line and lowercases it', () => {
    expect(parseSha256(`${SHA.toUpperCase()} *${EXE}\n`, EXE)).toBe(SHA);
  });

  it('finds the installer’s line among several', () => {
    expect(parseSha256(`${OTHER}  RavensKeep-Setup-0.1.4-arm64.exe\r\n${SHA}  ${EXE}\r\n`, EXE)).toBe(SHA);
  });

  it('takes a lone bare hash as the installer’s', () => {
    expect(parseSha256(`${SHA}\n`, EXE)).toBe(SHA);
  });

  it('fails when no line names the installer', () => {
    expect(() => parseSha256(`${OTHER}  a.exe\n${SHA}  b.exe\n`, EXE)).toThrow(/no SHA-256 for/);
    expect(() => parseSha256(`${OTHER}\n${SHA}\n`, EXE)).toThrow(/no SHA-256 for/);
  });
});

describe('formatting', () => {
  it('rounds the size to whole megabytes', () => {
    expect(formatSize(17483944)).toBe('17 MB');
    expect(formatSize(50331648)).toBe('48 MB');
  });

  it('writes the date out in full', () => {
    expect(formatDate('2026-12-09T07:11:01Z')).toBe('9 December 2026');
  });
});
