import { describe, expect, it, vi } from 'vitest';
import {
  changelogLoader,
  changelogMarkdown,
  type ChangelogRelease,
  loadChangelog,
  selectReleases,
  shiftHeadings,
} from './changelog';
import { ACTIONS, api, fakeFetch, LOCAL, offline } from './fake-fetch';
import type { GitHubRelease } from './github';

const PAGE = '/releases?per_page=100';

/** A release as the API returns it: published, and not a prerelease, unless `overrides` says so. */
function release(tag: string, publishedAt: string | null, overrides: Partial<GitHubRelease> = {}): GitHubRelease {
  return {
    tag_name: tag,
    name: `RavensKeep ${tag.slice(1)}`,
    published_at: publishedAt,
    html_url: `https://github.com/ravenskeep-app/releases/releases/tag/${tag}`,
    body: `### Live sessions\r\n- Changes in ${tag}.`,
    draft: false,
    prerelease: false,
    assets: [],
    ...overrides,
  };
}

const v013 = release('v0.1.3', '2026-12-06T04:31:37Z');
const v014 = release('v0.1.4', '2026-12-09T07:11:01Z');
const v001 = release('v0.0.1', '2026-11-18T22:27:53Z');
const beta = release('v0.1.5-beta.1', '2026-12-12T10:00:00Z', { prerelease: true });
const draft = release('v0.1.5', null, { draft: true });

describe('selectReleases', () => {
  it('lists the published releases newest first, whatever order the API used', () => {
    expect(selectReleases([v013, v001, v014]).map((r) => r.version)).toEqual(['0.1.4', '0.1.3', '0.0.1']);
  });

  it('skips drafts and prereleases', () => {
    expect(selectReleases([draft, beta, v014, v013]).map((r) => r.version)).toEqual(['0.1.4', '0.1.3']);
  });

  it('keeps the date, the release page and the notes, with Windows line ends made plain', () => {
    expect(selectReleases([v014])).toEqual([
      {
        version: '0.1.4',
        date: '2026-12-09T07:11:01Z',
        url: 'https://github.com/ravenskeep-app/releases/releases/tag/v0.1.4',
        notes: '### Live sessions\n- Changes in v0.1.4.',
      },
    ]);
  });

  it('takes a release with no notes as an empty one', () => {
    expect(selectReleases([{ ...v014, body: null }])[0].notes).toBe('');
  });
});

describe('loadChangelog', () => {
  it('reads every page of releases, with the token', async () => {
    const full = Array.from({ length: 100 }, (_, i) => release(`v0.0.${i + 100}`, '2026-01-01T00:00:00Z'));
    const fetch = fakeFetch({ [`${PAGE}&page=1`]: api(full), [`${PAGE}&page=2`]: api([v014]) });
    const releases = await loadChangelog({ fetch, env: ACTIONS });
    expect(releases).toHaveLength(101);
    expect(releases?.[0].version).toBe('0.1.4');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer ghs_token');
  });

  it('shows a new release after the next build', async () => {
    const before = fakeFetch({ [`${PAGE}&page=1`]: api([v013]) });
    const after = fakeFetch({ [`${PAGE}&page=1`]: api([v014, v013]) });
    expect((await loadChangelog({ fetch: before, env: LOCAL }))?.map((r) => r.version)).toEqual(['0.1.3']);
    expect((await loadChangelog({ fetch: after, env: LOCAL }))?.map((r) => r.version)).toEqual(['0.1.4', '0.1.3']);
  });

  it('fails the build in CI when it can’t read the releases', async () => {
    await expect(loadChangelog({ fetch: offline, env: ACTIONS })).rejects.toThrow(
      /Couldn't read the RavensKeep release notes: fetch failed/,
    );
  });

  it('warns and returns null locally when it can’t read the releases', async () => {
    const warn = vi.fn();
    expect(await loadChangelog({ fetch: offline, env: LOCAL, warn })).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toMatch(/fetch failed.*links to https:\/\/github\.com\/ravenskeep-app\/releases\/releases/);
  });
});

describe('shiftHeadings', () => {
  it('moves the highest heading to the given level and the rest down with it', () => {
    expect(shiftHeadings('## Install\ntext\n### Detail', 3)).toBe('### Install\ntext\n#### Detail');
  });

  it('leaves notes alone whose headings already start low enough', () => {
    const notes = '### Live sessions\n- A fix.';
    expect(shiftHeadings(notes, 3)).toBe(notes);
  });

  it('leaves fenced code, hashtags and Markdown with no headings alone', () => {
    const notes = '## Install\n```sh\n# a shell comment\n```\n#hashtag';
    expect(shiftHeadings(notes, 3)).toBe('### Install\n```sh\n# a shell comment\n```\n#hashtag');
    expect(shiftHeadings('- A fix.', 3)).toBe('- A fix.');
  });

  it('leaves a longer fence open past a shorter fence line inside it', () => {
    const notes = '## Install\n````md\n```\n# not a heading\n```\n````\n## After';
    expect(shiftHeadings(notes, 3)).toBe('### Install\n````md\n```\n# not a heading\n```\n````\n### After');
  });

  it('turns underlined (setext) headings into # headings at the shifted level', () => {
    expect(shiftHeadings('Install\n-------\nRun it.', 3)).toBe('### Install\nRun it.');
    expect(shiftHeadings('Title\n===\n## Sub', 3)).toBe('### Title\n#### Sub');
  });

  it('keeps a setext heading’s inline Markdown, and reads a --- after a blank line as a rule', () => {
    expect(shiftHeadings('**Live** sessions\n---', 3)).toBe('### **Live** sessions');
    expect(shiftHeadings('A fix.\n\n---\n\n### Next', 3)).toBe('A fix.\n\n---\n\n### Next');
  });

  it('shifts closing #s and indented headings like any other', () => {
    expect(shiftHeadings('  ## Install ##', 3)).toBe('  ### Install ##');
  });

  it('goes no deeper than level 6', () => {
    expect(shiftHeadings('# One\n###### Six', 3)).toBe('### One\n###### Six');
  });
});

describe('changelogMarkdown', () => {
  const releases: ChangelogRelease[] = selectReleases([v013, v014]);

  it('gives each version a heading, its date and a link to the release, newest first', () => {
    expect(changelogMarkdown(releases)).toBe(
      [
        '## Version 0.1.4',
        '<time datetime="2026-12-09T07:11:01Z">9 December 2026</time> · [Release on GitHub](https://github.com/ravenskeep-app/releases/releases/tag/v0.1.4)',
        '### Live sessions\n- Changes in v0.1.4.',
        '## Version 0.1.3',
        '<time datetime="2026-12-06T04:31:37Z">6 December 2026</time> · [Release on GitHub](https://github.com/ravenskeep-app/releases/releases/tag/v0.1.3)',
        '### Live sessions\n- Changes in v0.1.3.',
      ].join('\n\n'),
    );
  });

  it('puts the notes’ own ## headings under the version', () => {
    const [notes] = selectReleases([{ ...v014, body: '## Install\nRun it.' }]);
    expect(changelogMarkdown([notes])).toContain('\n\n### Install\nRun it.');
  });

  it('leaves out the notes of a release that has none', () => {
    const [empty] = selectReleases([{ ...v014, body: '' }]);
    expect(changelogMarkdown([empty]).endsWith('[Release on GitHub](https://github.com/ravenskeep-app/releases/releases/tag/v0.1.4)')).toBe(true);
  });
});

describe('changelogLoader', () => {
  /** The loader's context, with a store that keeps what it's given. */
  function context() {
    const entries = new Map<string, Record<string, unknown>>();
    return {
      entries,
      ctx: {
        store: {
          clear: vi.fn(() => entries.clear()),
          set: vi.fn((entry: { id: string }) => entries.set(entry.id, entry)),
        },
        parseData: async ({ data }: { data: unknown }) => data,
        renderMarkdown: async (body: string) => ({ html: `<rendered>${body.length}</rendered>` }),
        generateDigest: () => 'digest',
        logger: { warn: vi.fn(), info: vi.fn() },
      },
    };
  }

  it('stores the whole changelog as one rendered entry', async () => {
    const { entries, ctx } = context();
    const fetch = fakeFetch({ [`${PAGE}&page=1`]: api([draft, v013, v014]) });
    await changelogLoader({ fetch, env: LOCAL }).load(ctx as never);
    const entry = entries.get('changelog') as { data: { releases: ChangelogRelease[] }; body: string; rendered: unknown };
    expect(entry.data.releases.map((r) => r.version)).toEqual(['0.1.4', '0.1.3']);
    expect(entry.body).toBe(changelogMarkdown(entry.data.releases));
    expect(entry.rendered).toEqual({ html: `<rendered>${entry.body.length}</rendered>` });
  });

  it('stores nothing, with a warning, when it can’t read the releases locally', async () => {
    const { entries, ctx } = context();
    await changelogLoader({ fetch: offline, env: LOCAL }).load(ctx as never);
    expect(entries.size).toBe(0);
    expect(ctx.logger.warn).toHaveBeenCalledOnce();
  });
});
