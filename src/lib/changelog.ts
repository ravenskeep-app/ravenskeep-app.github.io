/**
 * The changelog: the release notes of every published RavensKeep release, read from the
 * GitHub API when the site builds. Nobody edits it by hand. A new release shows up with the
 * next build, which the release workflow's `release-published` dispatch starts.
 */
import type { Loader } from 'astro/loaders';
import type { Heading, Nodes } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { getApi, type GitHubReadOptions, type GitHubRelease, readOrFallback, RELEASES_API } from './github';
import { formatDate } from './release';
import { LINKS } from './site';

/** How many releases the API returns a page, at most. */
const PAGE_SIZE = 100;

/** One published release, as the changelog shows it. */
export interface ChangelogRelease {
  /** The version without its leading "v", such as "0.1.4". */
  version: string;
  /** When it was published, as an ISO 8601 timestamp. */
  date: string;
  /** Its page on GitHub. */
  url: string;
  /** Its release notes, as Markdown. */
  notes: string;
}

/** The releases the changelog lists: published, not prereleases, newest first. */
export function selectReleases(releases: GitHubRelease[]): ChangelogRelease[] {
  return releases
    .filter((r): r is GitHubRelease & { published_at: string } => !r.draft && !r.prerelease && !!r.published_at)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .map((r) => ({
      version: r.tag_name.replace(/^v/, ''),
      date: r.published_at,
      url: r.html_url,
      notes: (r.body ?? '').replace(/\r\n?/g, '\n').trim(),
    }));
}

/** Every release of `ravenskeep-app/releases`, page by page. */
export async function fetchReleases(fetchFn: typeof fetch, token: string | undefined): Promise<GitHubRelease[]> {
  const all: GitHubRelease[] = [];
  for (let page = 1; ; page++) {
    const releases = await getApi<GitHubRelease[]>(fetchFn, `${RELEASES_API}?per_page=${PAGE_SIZE}&page=${page}`, token);
    all.push(...releases);
    if (releases.length < PAGE_SIZE) return all;
  }
}

/**
 * The published releases, newest first. In CI a failed read fails the build. Locally it warns
 * and returns null, and the page links to the releases on GitHub instead.
 */
export async function loadChangelog({
  fetch: fetchFn = fetch,
  env = process.env,
  warn,
}: GitHubReadOptions = {}): Promise<ChangelogRelease[] | null> {
  return readOrFallback(
    async () => selectReleases(await fetchReleases(fetchFn, env.GITHUB_TOKEN)),
    {
      what: 'the RavensKeep release notes',
      instead: `The changelog links to ${LINKS.releases} instead.`,
      value: null,
    },
    { env, warn },
  );
}

/**
 * Moves the headings in `markdown` down so the highest is level `top`, keeping their order
 * under each other. The notes use `##` and `###`, and must sit under the version's `##`.
 * Headings are found by parsing the Markdown, so lines in code blocks are never taken for one.
 * An underlined (setext) heading becomes a `#` heading, and nothing goes deeper than `######`.
 * Everything else is left exactly as it was written.
 */
export function shiftHeadings(markdown: string, top: number): string {
  const headings: Heading[] = [];
  const collect = (node: Nodes) => {
    if (node.type === 'heading') headings.push(node);
    else if ('children' in node) node.children.forEach(collect);
  };
  collect(fromMarkdown(markdown));
  if (headings.length === 0) return markdown;
  const by = Math.max(0, top - Math.min(...headings.map((h) => h.depth)));

  let out = markdown;
  // From the end, so each edit leaves the offsets of the ones before it as they were.
  for (const heading of headings.reverse()) {
    const start = heading.position?.start.offset;
    const end = heading.position?.end.offset;
    if (start === undefined || end === undefined) continue;
    const hashes = '#'.repeat(Math.min(6, heading.depth + by));
    const source = out.slice(start, end);
    const atx = source.match(/^(\s*)#+/);
    let rewritten: string;
    if (atx) {
      rewritten = atx[1] + hashes + source.slice(atx[0].length);
    } else {
      // Setext: its text, on one line, without the underline.
      const first = heading.children[0]?.position?.start.offset ?? start;
      const last = heading.children.at(-1)?.position?.end.offset ?? first;
      rewritten = `${hashes} ${out.slice(first, last).replace(/\s*\n\s*/g, ' ')}`;
    }
    out = out.slice(0, start) + rewritten + out.slice(end);
  }
  return out;
}

/**
 * The changelog as one Markdown document: a `##` heading per version, its date and a link to
 * the release, then its notes. One document, so headings that recur in every release's notes,
 * such as "Live sessions", still get anchors of their own.
 */
export function changelogMarkdown(releases: ChangelogRelease[]): string {
  return releases
    .map(({ version, date, url, notes }) =>
      [
        `## Version ${version}`,
        `<time datetime="${date}">${formatDate(date)}</time> · [Release on GitHub](${url})`,
        shiftHeadings(notes, 3),
      ]
        .filter(Boolean)
        .join('\n\n'),
    )
    .join('\n\n');
}

/** The id of the one entry the `changelog` collection holds. */
export const CHANGELOG_ID = 'changelog';

/**
 * A content loader for the `changelog` collection. It stores one entry, rendered from
 * {@link changelogMarkdown}, with the releases as its data. When the notes can't be read
 * (locally, offline), it stores nothing.
 */
export function changelogLoader(options: GitHubReadOptions = {}): Loader {
  return {
    name: 'ravenskeep-changelog',
    async load({ store, parseData, renderMarkdown, generateDigest, logger }) {
      const releases = await loadChangelog({ warn: (message) => logger.warn(message), ...options });
      store.clear();
      if (releases === null) return;
      const body = changelogMarkdown(releases);
      const data = await parseData({ id: CHANGELOG_ID, data: { releases } });
      store.set({ id: CHANGELOG_ID, data, body, digest: generateDigest(body), rendered: await renderMarkdown(body) });
      logger.info(`Read the notes of ${releases.length} releases.`);
    },
  };
}
