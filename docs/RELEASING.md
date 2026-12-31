# Releasing WebForge Studio

How version detection, updates and a new release work. The files stay static; no server code is involved.

## How updates work

- **Running version:** the studio reads `<meta name="wf-version" content="3.13.0">` from `studio.html`. `index.html` and `dashboard.html` carry the same meta tag so the pages agree.
- **Latest published version:** `updates.json` at the site root holds `version`, `build`, `channel`, `released`, `notes` and `minVersion`. Each note has a `type` and `text`. The latest notes include a final line about the offline cache version.
- **When the studio checks:** on load, when the tab becomes visible after six hours, every six hours, when the connection returns, and from the **Check for updates** button. The studio fetches `updates.json` with no cache and compares the two versions. Opening from `file://` reports local mode instead of trying to fetch.
- **Update available chip:** when a newer version exists, the chip shows the latest version, build and changelog, a diagnostics copy and a **Reload and update** button.
- **Service worker updates:** a newly installed service worker is detected separately. Applying it posts `SKIP_WAITING`, waits for `controllerchange` and reloads. `sw.js` caches the studio, maps clean addresses, serves a custom offline page and supports skip waiting updates. The cache name is `webforge-v47` for version 3.13.0.

## Publishing a release

1. Change `<meta name="wf-version" content="3.13.0">` in `studio.html` to the new version. Update the same value in `index.html` and `dashboard.html` so the pages agree.
2. Change `version`, `build`, `released` and `notes` in `updates.json`. Add one note per user facing change. If a note mentions the offline cache, keep it in step with `sw.js`.
3. Change `CACHE` in `sw.js` to the next cache version, such as `webforge-v48`, and update the cache note in `updates.json` and the comment at the top of `sw.js` to match.
4. Add the release to `changelog.html` and `CHANGELOG.md`, newest first, with the date and a short summary.
5. Update the matching guide, `CHANGELOG.md`, `docs/` pages and any counts if the release changes what users can do.
6. If the interface changed, refresh the screenshots in `assets/screenshots/` and `assets/og-image.png` if the social card changed.
7. Run the Playwright suite, or open a pull request so `.github/workflows/pr-checks.yml` runs it in Chromium, Firefox and WebKit. Fix any failures before merge.
8. For a public site deploy, copy any changed host configuration from `export/` to the site root as your host needs. See [PUBLISHING.md](PUBLISHING.md#hosting-and-configuration).

## Release checklist

- [ ] Version in `studio.html`, `index.html`, `dashboard.html`, `updates.json`, `changelog.html` and `CHANGELOG.md` agree.
- [ ] `updates.json` has the right `build`, `released` and `notes`.
- [ ] `CACHE` in `sw.js` is bumped, and the cache note matches.
- [ ] Tests pass in Chromium, Firefox and WebKit, or the pull request checks pass.
- [ ] Guide, docs and counts match the app.
- [ ] Screenshots and social card are current if the interface changed.

## Current release

Version 3.13.0, released on 29 December 2026, with build `2026.12.29.1` and offline cache `webforge-v47`. The full history is in [CHANGELOG.md](../CHANGELOG.md).
