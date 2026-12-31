# Architecture

A short guide to how WebForge Studio fits together for version 3.13.0. For the complete file list, see [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md). If this page and the code disagree, the code and tests are the source of truth; update this page in the same pull request.

## At a glance

- **Static app, no build step.** The HTML, CSS and JavaScript in this repository are served as they are. There is no bundler, no server code and no WebForge backend.
- **Hosted app and website together.** Public pages and the studio share one folder. `studio.html` is the editor, with its core in an inline script and its feature modules loaded from `js/studio-*.js`.
- **One renderer.** `js/studio-data.js` holds the block registry (382 blocks), the 96 starter templates, theme tokens and the renderer. The studio, the template store and the export builders all use it, so the canvas, previews and exported pages show the same markup.
- **Local data.** Websites, media, components, My Templates and settings stay in the browser, in IndexedDB with a local storage fallback. Nothing is uploaded to XPDevs.

## Layers

### 1. Pages and public site

The public pages are `index.html`, `dashboard.html`, `store.html`, `guide.html`, `code-guide.html`, `changelog.html`, `sitemap.html`, `privacy.html`, `terms.html` and `404.html`, with `studio.html` as the editor.

- `js/site-i18n.js` and `js/i18n/*.json` carry the chosen language across every public page.
- `js/site-controls.js` adds the public language dropdown and the settings icon in the phone view.
- `js/guide.js` runs search, section tracking and pagers for the builder guide and code guide.
- `js/clean-urls.js` keeps addresses and links clean without `.html` and points links back at `.html` files when a folder is opened with `file://`. Host redirect files in `export/` and the fallback router in `404.html` complete the model. For details, see [PUBLISHING.md](PUBLISHING.md#clean-urls-and-hosting).

### 2. Shared data and renderer

`js/studio-data.js` is the shared library. It holds `REG` for blocks, starter templates, theme tokens, the site renderer and the runtime script. The editor binds its live state, page router and page getter through `StudioData.bind`, so block markup always reads current data.

- `js/studio-content.js` adds extra blocks, templates and colour themes.
- `js/studio-templates.js` adds 180 generated sector templates and is loaded on demand or after idle time.
- `js/studio-mytemplates.js` stores user templates and shares them with the studio, dashboard and store.
- `js/studio-fonts.js` fetches the bundled WOFF2 files from `assets/fonts/` at runtime and registers uploaded fonts from the asset library, so the canvas, previews and exports share the same font data. No base64 font data is stored in JavaScript. The bundled fonts are under the SIL Open Font License, Version 1.1, with attribution in `assets/fonts/README.md` and licence files in `assets/fonts/licenses/`.

### 3. Editor core and feature modules

The editor core in `studio.html` owns the project state, page and block model, canvas, inspector, history and persistence. It loads feature modules at the end of the page, all in the same page scope:

- **Editing and viewing:** `studio-responsive.js`, `studio-phone.js`, `studio-viewmemory.js`, `studio-tabs.js`, `studio-codeconsole.js`.
- **Content and tools:** `studio-tools.js`, `studio-plus.js`, `studio-pro.js`, `studio-more.js`, `studio-media.js`, `studio-import.js`, `studio-mytemplates.js`, `studio-backup.js`.
- **Storage and safety:** `studio-storage-guard.js`, `studio-progress.js`, `wf-zip-read.js`, `wf-backend.js`.
- **Infrastructure:** `studio-routes.js`, `studio-i18n.js`, `studio-update.js`, `site-controls.js`.

The dashboard loads its own smaller set: `studio-routes.js`, `studio-mytemplates.js`, `dashboard-qol.js` and `studio-storage-guard.js`, plus `site-i18n.js` and `site-controls.js`. The template store loads `studio-data.js`, `studio-content.js`, `studio-templates.js` and `studio-mytemplates.js`.

### 4. Editing model

- A website has pages. Each page has metadata, optional CSS and head tags, and a list of blocks in `els`.
- Blocks are entries in the shared registry. The renderer turns a block into HTML from its type and props.
- Responsive overrides live on the block as device rules for tablet and mobile. Desktop stays the master layout. Tablet rules are emitted in a media query from 641 to 1024 pixels and mobile rules at 640 pixels and below, so the canvas and the export use the same values.
- Pages and websites have stable numbers from `studio-routes.js`. The dashboard and studio use the same numbers in links such as `studio#/project/2/page/3`.

### 5. Export pipeline

Exports are built in the browser from the same renderer:

- **ZIP package:** one HTML file per page with used CSS, script features and fonts, plus `fonts/` (bundled and uploaded fonts in use), a `media/` folder for chunked video and audio, optional host files, `robots.txt`, `sitemap.xml`, a README and the editable project file.
- **Website file:** one routed HTML file with hash page addresses, fonts and images inline.
- **Project file:** the editable project data.
- **Separate files:** HTML pages with shared `styles.css` and `script.js`, plus responsive image folders and `fonts/`.
- **Code builder:** exports write the code editor's own virtual files, with CSS and JS inlined for one HTML file or kept with their folders in a ZIP.

Large ZIP exports and ZIP reading use `studio-progress.js` and `wf-zip-read.js` for progress and Cancel. For the exact contents, see [PUBLISHING.md](PUBLISHING.md#what-the-zip-contains).

### 6. Import pipeline

`js/studio-import.js` handles project files and HTML websites:

- **Project files:** project JSON, older and wrapped variants, templates, arrays of projects and ZIP backups are checked field by field, then rebuilt into pages. Unknown block types become imported HTML. A report says what was kept, changed or ignored.
- **ZIP files:** `wf-zip-read.js` reads stored and deflate archives with progress and abort, and refuses encrypted, ZIP64 and damaged archives.
- **HTML websites:** each file becomes a page. One block per element is the default, nested wrappers are walked, internal links are rewritten, page styles are collected into page CSS and scoped on the canvas, and scripts stay off unless the user ticks Keep scripts.
- **Drop routing:** the drop handler sends JSON and ZIP files to the project importer, HTML files to the HTML importer, and media files to the canvas.

### 7. Storage, backup and recovery

- Websites, pages, blocks, components, shared assets, My Templates and named versions are saved in IndexedDB, with local storage as a fallback when IndexedDB is blocked.
- A save writes only the changed website. The storage guard checks free space before large imports and shows warnings and a save failure banner. See [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md) for the thresholds and rules.
- `studio-backup.js` handles folder backups, restore from JSON or ZIP, durable undo and storage protection. `dashboard-qol.js` writes the one click backup ZIP from the dashboard.
- Drafts, undo points, Trash and Deleted pages stay in the browser; a backup ZIP or project file is the only copy that survives clearing browser data.

### 8. Updates and offline use

- `studio-update.js` compares the `wf-version` meta tag with `updates.json` and manages the update chip and service worker update flow.
- `sw.js` caches the studio and public files, maps clean paths to `.html` files and serves the offline page.
- For the release steps, see [RELEASING.md](RELEASING.md).

## Data flow in one pass

1. A user edits a block on the canvas or in the inspector. The editor updates the block in the current page and schedules a save.
2. Autosave writes the changed website to browser storage. History records a restore point.
3. The renderer draws the block from the registry and its props, including tablet and mobile overrides for the chosen canvas.
4. Export builds files from the same renderer, adds only the styles, scripts and fonts a page uses, and downloads them or packages them in a ZIP.
5. Import reads a project or HTML file, validates it, rebuilds blocks and pages, and saves the result as a new website or as a replacement with an undo point.

## Tests as the safety net

The Playwright suite in `tests/` runs in Chromium, Firefox and WebKit. It checks the public pages and links, counts in the guide, the editor, imports, exports, storage and recovery, the publishing studio and past bugs. See [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md#tests) and [CONTRIBUTING.md](../CONTRIBUTING.md).
