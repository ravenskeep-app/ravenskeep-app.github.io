/**
 * The changelog: the release notes of every published RavensKeep release, read from the
 * GitHub API when the site builds. Nobody edits it by hand. A new release shows up with the
 * next build, which the release workflow's `release-published` dispatch starts.
 */
import type { Loader } from 'astro/loaders';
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
 * Lines in fenced code blocks aren't headings, and nothing goes deeper than `######`.
 */
export function shiftHeadings(markdown: string, top: number): string {
  const lines = markdown.split('\n');
  let fence: string | null = null;
  const headings: { index: number; level: number; rest: string }[] = [];
  lines.forEach((line, index) => {
    const fenceMark = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (fenceMark) {
      if (fence === null) fence = fenceMark[0];
      else if (fenceMark[0] === fence) fence = null;
      return;
    }
    const heading = fence === null ? line.match(/^ {0,3}(#{1,6})([ \t].*|)$/) : null;
    if (heading) headings.push({ index, level: heading[1].length, rest: heading[2] });
  });
  if (headings.length === 0) return markdown;
  const by = Math.max(0, top - Math.min(...headings.map((h) => h.level)));
  for (const { index, level, rest } of headings) lines[index] = `${'#'.repeat(Math.min(6, level + by))}${rest}`;
  return lines.join('\n');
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
