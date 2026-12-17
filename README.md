# ravenskeep.app

The website for [RavensKeep](https://github.com/ravenskeep-app/releases), a co-pilot for your
tabletop RPG table. It's built with [Astro](https://astro.build) and
[Starlight](https://starlight.astro.build), and served by GitHub Pages at https://ravenskeep.app.

## Run it locally

You need Node.js 22.23.4 or newer (Node 24 works).

```sh
npm install
npm run dev       # http://localhost:4321, reloads as you edit
npm test          # unit tests (vitest)
npm run check     # type-check the Astro and TypeScript files
npm run build     # the static site, in dist/
npm run preview   # serve dist/
```

## Where things are

| Path | What |
|---|---|
| `src/pages/index.astro` | The landing page, built from the sections in `src/components/` |
| `src/content/docs/guide/` | The user guide. Its sidebar order is in `astro.config.mjs` |
| `src/content/docs/` | The FAQ, Privacy and Feedback pages, and the 404 page |
| `src/pages/changelog.astro` | The changelog, from the `changelog` collection |
| `src/components/starlight/` | Overrides of Starlight's components: the shared footer and head tags, and no theme picker (the site is dark only, like the app) |
| `src/lib/github.ts` | Reads the GitHub API when the site builds, and fails a CI build when it can't |
| `src/lib/release.ts` | Reads the latest release when the site builds |
| `src/lib/changelog.ts` | Reads every release's notes for the changelog, as a content loader |
| `src/lib/site.ts` | The site's title, description and links |
| `src/lib/screenshots.ts` | The app screenshots in `src/assets/screenshots/`, with their alt text |
| `src/styles/tokens.css` | The app's colour tokens and fonts, from `app/lib/theme.dart` in the app repository |
| `public/` | Files served as they are: `CNAME`, the favicon and the touch icon |

## The download data

The download buttons link straight to the installer of the latest release of
[`ravenskeep-app/releases`](https://github.com/ravenskeep-app/releases/releases/latest), and show its
version, size and SHA-256. `src/lib/release.ts` reads them from the GitHub API at build time, so the
page needs no JavaScript and visitors never meet the API's rate limits.

- In CI (`CI` or `GITHUB_ACTIONS` is set), the build **fails** if it can't read the release, or the
  release has no `RavensKeep-Setup-*.exe` and matching `.sha256`. The last good deployment stays live.
- Locally, without a network, the build logs a warning and links to the latest-release page on
  GitHub, with no version.

Set `GITHUB_TOKEN` to use your own API quota. The workflow passes its token.

## The changelog

`/changelog` is built from the release notes of
[`ravenskeep-app/releases`](https://github.com/ravenskeep-app/releases/releases), newest first,
skipping drafts and prereleases. `src/lib/changelog.ts` reads them with the same GitHub helper
and the same rules: in CI a failed read fails the build, and locally the page links to the
releases on GitHub instead. Nobody edits it by hand: to change it, edit the notes on the release,
then rebuild. A new release shows up with the next build, which the `release-published`
dispatch below starts.

## The guide

The user guide lives here, in `src/content/docs/`, and nowhere else: the releases README only
links to it. Write it for players and game masters, and check every button name, settings path
and shortcut against the app. Each page has an "Edit page" link to its file on GitHub.

## How it deploys

`.github/workflows/deploy.yml` tests, builds and deploys the site to GitHub Pages. It runs on:

- a push to `main`,
- **Run workflow** in the Actions tab (`workflow_dispatch`),
- a daily schedule, as a safety net,
- a `repository_dispatch` of type `release-published`, which the app's release workflow sends so a
  new version shows up at once.

Pull requests run the tests and the build, but don't deploy.

GitHub turns off scheduled workflows in a public repository after 60 days without activity, so the
dispatch is the main trigger. To rebuild by hand from a terminal:

```sh
gh workflow run deploy.yml -R ravenskeep-app/ravenskeep-app.github.io
# or, as the release workflow does:
gh api repos/ravenskeep-app/ravenskeep-app.github.io/dispatches -f event_type=release-published
```

### Pages settings

Pages must build from **GitHub Actions** (Settings › Pages › Source), not from a branch. A
branch build would publish this repository as it stands: the README rendered by Jekyll and the
raw source files, with no root `CNAME`. Switch the source, and pin the custom domain, **before**
the first push of this site to `main`. The site already deployed keeps serving until the first
Actions deployment replaces it.

```sh
gh api -X PUT repos/ravenskeep-app/ravenskeep-app.github.io/pages -f build_type=workflow -f cname=ravenskeep.app
```

With an Actions build, the custom domain lives in the Pages settings, and `public/CNAME` keeps a
copy of it in the site. To check the source, the domain and HTTPS:

```sh
gh api repos/ravenskeep-app/ravenskeep-app.github.io/pages --jq '{build_type, cname, https_enforced, status}'
```

That should show `"build_type": "workflow"`, `"cname": "ravenskeep.app"` and
`"https_enforced": true`. If HTTPS is off, turn it on:

```sh
gh api -X PUT repos/ravenskeep-app/ravenskeep-app.github.io/pages -F https_enforced=true
```

Then check that `curl -sI https://www.ravenskeep.app` answers with a redirect to
`https://ravenskeep.app/`. After that, merge: the push to `main` deploys. The `github-pages`
environment already exists, and only `main` may deploy to it.

After the first Actions deployment, check again:

```sh
gh api repos/ravenskeep-app/ravenskeep-app.github.io/pages --jq '{build_type, cname, https_enforced, status}'
curl -sI https://ravenskeep.app        # 200, and the page is the new landing page
curl -sI https://www.ravenskeep.app    # 301 to https://ravenskeep.app/
```

## Rules for the site

- Only the app's blue scheme, from `src/styles/tokens.css`. `ok`, `err` and `now` are only for
  status. No orange, amber or gold accents.
- No analytics, cookies, web fonts or other third-party requests.
- Every picture has alt text.
