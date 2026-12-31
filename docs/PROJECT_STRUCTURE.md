# Project structure

A map of the WebForge Studio repository for version 3.13.0. The app has no build step: the HTML, CSS and JavaScript files in this repository are the app. The public website and the studio chrome use the XPDevs design system, shared in `css/xpdevs.css`.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home page for new users: hero with a studio preview, three real studio views, code mode, browser support with a short FAQ, and clean links to every page |
| `dashboard.html` | Dashboard: saved websites with search, status filters, a card menu, Trash, the Continue card and a backup bar, plus My Templates and the shared asset library |
| `studio.html` | The editor: canvas, pages with drag reorder and Deleted pages, tablet and mobile versions, site check, history and updates. It also holds the editor core as an inline script and loads the feature modules at the end of the page |
| `store.html` | Standalone template store with 276 complete websites, live previews and filters |
| `guide.html` | Builder documentation designed for desktop, with search, chapter sidebar, page contents and print styles |
| `code-guide.html` | Deep code guide for HTML, CSS and JavaScript: 19 chapters, code examples and a reference, sharing the guide layout and behaviour |
| `changelog.html` | Release notes page: every version with the latest release first, sharing the legal page layout |
| `sitemap.html` | HTML site map listing every public page, guide chapter and legal page |
| `privacy.html` | Privacy policy for the studio and this website |
| `terms.html` | Terms of service |
| `404.html` | Clean URL fallback router and designed not found page, styled with XPDevs tokens |

## Styles and scripts

| File | What it does |
| --- | --- |
| `css/xpdevs.css` | XPDevs design system: light and dark tokens, type stack, buttons, badges, cards, fields, callouts, top bar, skip link, shared header styles and the neutral label rules |
| `css/guide.css` | Guide layout styled with XPDevs tokens: sidebar, contents, legal pages, site map and print styles |
| `css/site-footer.css` | Shared four column footer used across the site, styled with XPDevs tokens |
| `css/site-controls.css` | Styles for the public language dropdown and the phone view settings icon |
| `css/fonts.css` | Local font faces for the bundled fonts: Inter, Bricolage Grotesque, JetBrains Mono, Plus Jakarta Sans, DM Sans, Space Grotesk, Playfair Display, Lora and Oswald |
| `js/guide.js` | Guide search, active section tracking, pager and keyboard shortcuts |
| `js/clean-urls.js` | Keeps addresses and links clean without `.html` on every page, cleans links added later, and points clean links at the real files when a folder is opened with `file://` |
| `js/site-i18n.js` | Public site language: follows the studio language setting, picks the browser language on a first visit and loads dictionaries from `js/i18n/` |
| `js/site-controls.js` | Language dropdown on every public page and the settings icon in the studio phone view |
| `js/i18n/*.json` | Public site dictionaries, one file per language. There are 26 files; British English is the default in the page markup, for 27 languages in total |
| `js/studio-data.js` | Shared block registry (382 blocks), the 96 starter templates, theme tokens and the renderer used by the studio, store and exports |
| `js/studio-fonts.js` | Runtime font loader that fetches the bundled WOFF2 files from `assets/fonts/` and registers uploaded fonts from the asset library for the canvas, previews and exports |
| `js/studio-content.js` | Extra blocks, templates and colour themes |
| `js/studio-templates.js` | 180 generated sector templates: 24 sectors by page format, each with its own palette, copy and 1 to 4 pages. The studio loads this file on demand |
| `js/studio-mytemplates.js` | My Templates: saves a website as a reusable template and shares it with the studio, dashboard and template store |
| `js/studio-media.js` | Media format check, conversion in the browser and the format dialog for video and audio imports, including canvas capture conversion in Safari and other WebKit browsers |
| `js/studio-i18n.js` | Studio interface language engine and full dictionaries for 27 languages, including block names, categories, right to left direction for Arabic and Hebrew, and a batched translation observer. New strings for Trash, backups, ZIP progress, save warnings, dialogs and banners are translated too |
| `js/studio-more.js` | Named versions, the weight panel with image weight warnings and resize, the page weight and export size report, and the publish checklist |
| `js/studio-tools.js` | Content packs, collections, code editor, motion timeline, SVG and image studios, languages, form endpoints, layout presets and the deployment assistant |
| `js/studio-plus.js` | 191 local Studio actions across 12 categories, with its own searchable panel and command palette entries |
| `js/studio-import.js` | Project JSON and ZIP importer, the HTML importer that turns every element in a page into its own block, and the file drop router for project, HTML and media files |
| `js/studio-pro.js` | Publishing studio: blog posts, store settings, form endpoints, site search, audits and a handoff report |
| `js/studio-responsive.js` | Desktop, tablet and mobile overrides with live preview and exported media rules |
| `js/studio-update.js` | Version and service worker update detection |
| `js/studio-backup.js` | Folder backups, backup restore from JSON or ZIP with progress and My Templates, storage protection and undo history that survives a reload |
| `js/studio-progress.js` | Shared progress dialog with Cancel and Escape for large ZIP exports, ZIP imports and backup restore |
| `js/wf-zip-read.js` | Small ZIP reader for stored and deflated archives, with progress and abort |
| `js/dashboard-qol.js` | Dashboard backup writer: one ZIP with every website, the shared library, components and My Templates |
| `js/studio-storage-guard.js` | Storage warnings, a free space check before large imports and a save failure banner |
| `js/studio-tabs.js` | Two tab warning when the same website is open in another studio tab |
| `js/studio-viewmemory.js` | Per website memory for zoom, screen, open panels and scroll position |
| `js/studio-codeconsole.js` | Code builder error console for preview errors and failed requests, plus the Format button |
| `js/studio-phone.js` | Compact phone editing view for adding blocks, text, links and image edits, page switching, save, preview and publishing on small screens |
| `js/studio-routes.js` | Stable numbers for every website and page, shared by the dashboard and the studio so direct links always agree |
| `js/wf-backend.js` | Optional user configured backend: saves the backend switch and address in this browser, checks the address and sends requests only when the user turns it on. Loaded by `studio.html`. Off by default, and WebForge has no server of its own |

## Tests

Run `npm install` once, then `npm test` (or `npx playwright test`). The suite starts a local server with `tools/test-server.js` and runs with one worker on the configured port. It runs in Chromium, Firefox and WebKit. Add `--project=chromium`, `--project=firefox` or `--project=webkit` to run one engine. Set `WF_TEST_PORT=3101` to run on another port. The Playwright configuration is in `playwright.config.js`.

There are 48 spec files in `tests/`, with shared fixtures in `tests/fixtures` and media fixtures in `tests/media-fixtures.js`. The suite covers clean addresses and links on every public page, the guide and code guide, the studio language and site language, the code builder and its export, the error console and formatter, responsive image sets, image weight warnings, the phone editing view, lean exports and host files, bundled and uploaded fonts, blocks, tables, responsive controls, imports, drag and drop, Trash and backups, ZIP progress, the two tab warning, view memory and the storage guard, Studio tools, Studio actions, the publishing studio, storage and backups, export options and regression tests for past bugs.

Every pull request runs the suite in Chromium, Firefox and WebKit through the workflow in `.github/workflows/pr-checks.yml`, on port 3100. Failed jobs upload `test-results/` as a file you can download for 7 days. For contribution rules, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Hosting and configuration

Host configuration files live in `export/`, not the project root. Copy the files a host needs to the site root when you deploy it. For which host uses which file, see [PUBLISHING.md](PUBLISHING.md#hosting-and-configuration).

| File | Purpose |
| --- | --- |
| `updates.json` | Latest published version, build and release notes |
| `sw.js` | Offline cache, clean path mapping, legal pages and skip waiting support |
| `export/_redirects` | Clean URL rules for Netlify and Cloudflare Pages, including `changelog`, `privacy`, `terms` and `sitemap` |
| `export/_headers` | Security and cache defaults for hosts that read it |
| `export/netlify.toml` | Netlify build, redirect and header configuration |
| `export/.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `export/vercel.json` | Vercel clean URL and rewrite configuration |
| `sitemap.xml` | Sitemap of the eight public pages, with clean addresses |
| `robots.txt` | Crawl rules and the sitemap address |
| `manifest.webmanifest` | Installable app metadata |
| `404.html` | Resolves clean paths on hosts without rewrite support |

## Assets and helpers

| File | Purpose |
| --- | --- |
| `assets/favicon.svg` | Site favicon, logo mark and installable app icon: the blue rounded square with the white WebForge W |
| `assets/screenshots/` | Desktop captures of the landing page, library, editor, drag and drop, store, guide, publishing and responsive views, plus a taller editor capture |
| `assets/home-editor.png`, `assets/home-code.png` | Hero editor view and code builder view used on the landing page |
| `assets/og-image.png` | 1200 by 630 social share card, updated for version 3.13.0 |
| `assets/fonts/` | WOFF2 files for the nine bundled font families, served from this site instead of a font service. Attribution is in `assets/fonts/README.md` |
| `assets/fonts/licenses/` | Full SIL Open Font License text and copyright notice for each bundled font family |
| `assets/apple-touch-icon.png`, `assets/icon-192.png`, `assets/icon-512.png`, `assets/icon-maskable-512.png` | Home screen icons for iOS and Android, including a maskable icon |
| `tools/host.html` | Standalone preview helper for HTML snippets |
| `tools/test-server.js` | Static test server that maps clean addresses to `.html` files for the Playwright tests |
| `tools/responsive-check.js` | Loads each public page at common device widths and reports horizontal overflow |
| `tools/export-responsive-check.js` | Exports sample templates and checks every page for horizontal overflow |
| `tools/style-check.js` | Checks that a text colour set in the style tab reaches the export |
| `tests/` | Playwright browser tests for the studio, the code builder, the guides, publishing, storage and past bug fixes |
| `package.json`, `package-lock.json` | Test dependency and the `npm test` script |
| `playwright.config.js` | Playwright projects, port and local server settings |
| `.github/workflows/pr-checks.yml` | Pull request checks in Chromium, Firefox and WebKit |

## Fonts

The bundled font files live in `assets/fonts/`, with matching `@font-face` rules in `css/fonts.css` and family definitions in `js/studio-data.js`. `js/studio-fonts.js` fetches those files from `assets/fonts/` when the studio starts, so no base64 copy is kept in JavaScript. Single file exports embed the used font bytes; ZIP and separate file exports write them once to a `fonts/` folder.

All nine bundled fonts are licensed under the SIL Open Font License, Version 1.1. Copyright notices and links are in `assets/fonts/README.md`, and the full licence text for each family is in `assets/fonts/licenses/`.

Uploaded fonts (WOFF2, WOFF, TTF or OTF) are stored in the browser asset library. The studio registers them as custom font faces, lists them in the Heading font, Body font and font family menus, and includes them in exports when a website uses them. There is no separate build step for fonts.

## Public website

- Landing page, template store, guide, code guide, changelog, dashboard, site map, privacy policy, terms of service and a designed 404 page.
- Clean addresses without `.html` on every public page. Links, the address bar, the canonical address and the social share address stay clean. `js/clean-urls.js` also cleans links that the studio and dashboard add later.
- Redirect rules for Netlify, Cloudflare Pages and Vercel, a fallback router in `404.html`, and service worker mappings for every clean path, including `changelog`, `privacy`, `terms` and `sitemap`.
- Shared four column footer and a site map of every public page, guide chapter and legal page.
- Installable app manifest, theme colour and security headers.
- Home screen icons for iOS and Android, including a maskable icon.
- Fonts are self hosted from `assets/fonts/` through `css/fonts.css`, so the public pages and the studio load no remote font. The studio loads the bundled font files at runtime and keeps uploaded fonts in the browser asset library.
- Neutral labels: sentence case headings, one muted text colour and no coloured dots or coloured status text.
- Privacy and terms pages updated on 29 December 2026 to match 3.13.0: Trash and Deleted pages limits, browser storage, the optional user backend, sample media hosts, support email handling, UK data protection rights, GPL v3 primacy and user built shops. The 404 page uses the current navigation, footer, skip link and metadata, and still shows its links when JavaScript is off.
