# WebForge Studio 3.13.0

A manual visual website builder that runs entirely in your browser. Compose pages from real blocks, style every layer, and export plain HTML, CSS and JavaScript you can host anywhere.

The public website and the studio chrome use the XPDevs design system, shared in `css/xpdevs.css`.

**No account. No backend. No copy written by AI. Your files, hosted anywhere.**

Version 3.13.0 adds drag and drop for layers, pages and media files. It also adds ten quality of life features to the studio and the dashboard: Trash for websites and deleted pages; one click backups with a reminder and ZIP restore; a Continue card; view memory for each website; a two tab warning; storage warnings and save failure alerts; progress and Cancel for large ZIP exports and imports; ZIP project import; Safari video conversion; and lazy template loading with complete interface translations. Version 3.12.4 is a stability and speed release. Video and audio files are checked for real playback when you import them: files that do not play are not added, the dialog lists the supported formats and offers another file, and playable formats outside the list can be converted in the browser: video to WebM or MP4, and audio to WebM, OGG, M4A or WAV. Video and audio now play on the canvas, in Preview and in Review, without a strict format attribute blocking them. Conversion streams small blobs and the Chromium test keeps the studio JavaScript heap under 20 MB. Preview and Review labels are easier to read, saved templates in the template store appear at once, and the home page shows the correct version. Version 3.12.3 adds My Templates, a History panel and chunked video and audio imports up to 1 GB. Save any website as a template from the Page tab, then find it in the dashboard and the template store, where you can preview, use, rename or delete it. Start a new template from either page and build it as a normal website. The History tab in the right panel lists each restore point with a short action name. Video and audio files up to 1 GB now import in 8 MB chunks, so large media no longer crashes the browser, and ZIP exports write the real files into a media folder. Version 3.12 adds full editing at each screen size. On the tablet and mobile canvases, drag a block to reorder that screen, drag its side handles to resize it, and change any style in the Inspector for that screen only. Tablet overrides now stop at 640 pixels so they do not leak into the phone layout. Version 3.11 adds a language setting for the WebForge Studio interface, makes the site language follow it by default, carries the chosen language to every public page with a small top dropdown, links Code mode to the visual builder's own files and edits, removes the small toast messages at the bottom of the screen, adds video and audio files to the shared media library and adds a full factory reset. The dashboard library can rename and delete media. The interface supports 27 languages: British English (default), American English, French, Spanish, German, Italian, Portuguese, Dutch, Swedish, Norwegian Bokmål, Danish, Finnish, Polish, Russian, Ukrainian, Turkish, Arabic, Hebrew, Hindi, Indonesian, Vietnamese, Thai, Chinese Simplified, Chinese Traditional, Japanese, Korean (South Korea) and Korean (North Korea). Block names, categories, the Insert panel, Layers, style controls, dialogs, the Check tab, status text and dashboard counts are translated. Choosing a supported site language also switches the interface and element names to that language. Language updates arrive in one frame and skip canvas content and previews. The automated suite passes on Chromium, Firefox and WebKit. Version 3.10 adds a full manual code builder and a deep code guide. Switch the studio to Code mode to write HTML, CSS and JavaScript in virtual files with a live preview on the right. Choose Split, Code, Preview or Full screen, test Desktop, Tablet and Mobile widths, and export one HTML file with CSS and JS inline or a ZIP of every file. The new code guide has 19 chapters and teaches HTML, CSS and JavaScript from the first tag to publishing, with examples for the code builder. Everything from 3.9 stays, including the table builder, the full right click menu and clean, minimal code export. The editor now also keeps responsive image sets, warns about heavy images, shows preview errors in the code builder and offers a compact editing view on a phone.

## Contents

- [At a glance](#at-a-glance)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Project structure](#project-structure)
- [Building a site](#building-a-site)
- [Publishing and exporting](#publishing-and-exporting)
- [Clean URLs and hosting](#clean-urls-and-hosting)
- [Storage, privacy and limits](#storage-privacy-and-limits)
- [Updates and releases](#updates-and-releases)
- [Licence](#licence)
- [Credits](#credits)
- [Features](#features)

## At a glance

| Item | Detail |
| --- | --- |
| **Version** | 3.13.0 |
| **Type** | Static browser app, no backend |
| **Licence** | GNU General Public License, version 3 |
| **Templates** | 276 complete sites across 49 categories |
| **Blocks** | 382 in the registry |
| **Library size** | 469 finished pages and 3,334 placed blocks |
| **Studio actions** | 191 across 12 categories |
| **Storage** | IndexedDB, with local storage fallback |
| **Account required** | No |
| **Deleted work** | Website Trash and Deleted pages, kept in this browser |
| **Backup** | One click ZIP from the dashboard; restore JSON or ZIP in Settings, Data |
| **Export formats** | ZIP package, website file, project file and separate files |

## Screenshots

These are captures of the running studio in a desktop browser, not mockups. The websites shown are the included templates, opened as a normal local project.

**Landing page**

![The WebForge Studio landing page at version 3.13.0 with the hero and editor preview, three real studio views, the code builder section and browser support](assets/screenshots/dashboard.png)

**Your websites, saved in the browser**

![The local website library with the Continue card, the backup reminder, status tabs and Trash above three saved websites with page counts and block counts](assets/screenshots/library.png)

**The editor: canvas, layers and the style inspector**

![The editor with a Studio site template on the canvas, the style inspector on the left and layers with drag grips on the right](assets/screenshots/editor.png)

**Drag and drop: reorder a layer**

![The Layers panel during a drag: Gallery of four is dimmed and a blue drop line sits above Team grid](assets/screenshots/drag-and-drop.png)

**Template store**

![The template store with category chips, search, sort options, My Templates and live template previews](assets/screenshots/store.png)

**The guide**

![The guide with a chapter sidebar, page contents and search](assets/screenshots/guide.png)

**Publishing studio**

![The publishing studio overview with recent writing, project stats and the audit checklist](assets/screenshots/publishing.png)

**Responsive rules on a tablet layout**

![The tablet layout with the responsive layout panel open beside the canvas](assets/screenshots/responsive.png)

## Quick start

1. Download or clone this folder.
2. Open `index.html` in a modern browser, or serve the folder with any static server and visit `/`. The home page explains the studio and links to everything else.
3. Open `dashboard.html` to see saved websites, or go straight to `studio.html` and start from a blank canvas or one of the 276 templates.
4. Edit the page, preview it at desktop, tablet and mobile widths, then export the files.

Each website and each page has a small number that stays the same. Open one directly with `studio.html#/project/2` or `studio.html#/project/2/page/3`. The editor shows the current address in the browser bar, so you can copy it and return later. The dashboard uses the same links. On a hosted copy the same links are clean, such as `studio#/project/2`, and the other pages use clean addresses like `store` and `guide`.

It works from a folder, a static host or a USB stick. Keep the files together: the store needs `js/studio-data.js`, `js/studio-content.js` and `js/studio-templates.js`, while the studio also loads the remaining `js/studio-*.js` files. Stylesheets live in `css/`, scripts in `js/`, and the fonts and app icons in `assets/`.

## Project structure

### Pages

| File | Purpose |
| --- | --- |
| `index.html` | Home page for new users: hero with a studio preview, three real studio views, code mode, browser support with a short FAQ, and clean links to every page |
| `dashboard.html` | Dashboard: saved websites with search, status filters, a card menu, Trash, the Continue card and a backup bar, plus My Templates and the shared asset library |
| `studio.html` | The editor only: canvas, pages with drag reorder and Deleted pages, tablet and mobile versions, site check, history and updates |
| `store.html` | Standalone template store with 276 complete websites, live previews and filters |
| `guide.html` | Builder documentation designed for desktop, with search, chapter sidebar, page contents and print styles |
| `code-guide.html` | Deep code guide for HTML, CSS and JavaScript: 19 chapters, code examples and a reference, sharing the guide layout and behaviour |
| `changelog.html` | Release notes page: every version with the latest release first, sharing the legal page layout |
| `sitemap.html` | HTML site map listing every public page, guide chapter and legal page |
| `privacy.html` | Privacy policy for the studio and this website |
| `terms.html` | Terms of service |
| `404.html` | Clean URL fallback router and designed not found page, styled with XPDevs tokens |

### Styles and scripts

| File | What it does |
| --- | --- |
| `css/xpdevs.css` | XPDevs design system: light and dark tokens, type stack, buttons, badges, cards, fields, callouts, top bar, skip link, shared header styles and the neutral label rules |
| `css/guide.css` | Guide layout styled with XPDevs tokens: sidebar, contents, legal pages, site map and print styles |
| `css/site-footer.css` | Shared four column footer used across the site, styled with XPDevs tokens |
| `js/guide.js` | Guide search, active section tracking, pager and keyboard shortcuts |
| `js/clean-urls.js` | Keeps addresses and links clean without `.html` on every page, cleans links added later, and points clean links at the real files when a folder is opened with `file://` |
| `js/studio-data.js` | Shared block registry (382 blocks), the 96 starter templates, theme tokens and the renderer used by the studio, store and exports |
| `js/studio-fonts.js` | Generated font data for single file exports and the shared fonts folder in ZIP exports, built by `npm run fonts` |
| `js/studio-content.js` | Extra blocks, templates and colour themes |
| `js/studio-templates.js` | 180 generated sector templates: 24 sectors by page format, each with its own palette, copy and 1 to 4 pages. The studio loads this file on demand |
| `js/studio-mytemplates.js` | My Templates: saves a website as a reusable template and shares it with the studio, dashboard and template store |
| `js/studio-media.js` | Media format check, in browser conversion and the format dialog for video and audio imports, including canvas capture conversion in Safari and other WebKit browsers |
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
| `js/site-i18n.js` | Public site language: follows the studio language setting, picks the browser language on a first visit and loads dictionaries from `js/i18n/` |
| `js/site-controls.js` | Language dropdown on every public page and the settings icon in the studio phone view |
| `css/fonts.css` | Local Inter, Bricolage Grotesque and JetBrains Mono font faces |
| `css/site-controls.css` | Styles for the public language dropdown and the phone view settings icon |

### Tests

Run `npm install` once, then `npm test` (or `npx playwright test`). The suite starts a local server and runs in Chromium, Firefox and WebKit. Add `--project=chromium`, `--project=firefox` or `--project=webkit` to run one engine. It covers clean addresses and links on every public page, the guide and code guide, the studio language and site language, the code builder and its export, the error console and formatter, responsive image sets, image weight warnings, the phone editing view, lean exports and host files, blocks, tables, responsive controls, imports, drag and drop, Trash and backups, ZIP progress, the two tab warning, view memory and the storage guard, Studio tools, Studio actions, the publishing studio, storage and backups, export options and regression tests for past bugs. Set `WF_TEST_PORT=3101` to run on another port. Every pull request runs the suite in Chromium, Firefox and WebKit through the workflow in `.github/workflows/pr-checks.yml`.

### Hosting and configuration

Host configuration files live in `export/`, not the project root. Copy the files a host needs to the site root when you deploy it.

| File | Purpose |
| --- | --- |
| `updates.json` | Latest published version, build and release notes |
| `sw.js` | Offline cache, clean path mapping, legal pages and skip waiting support |
| `export/_redirects` | Clean URL rules for Netlify and Cloudflare Pages, including changelog, privacy, terms and sitemap |
| `export/_headers` | Security and cache defaults for hosts that read it |
| `export/netlify.toml` | Netlify build, redirect and header configuration |
| `export/.nojekyll` | Tells GitHub Pages to serve the files as they are |
| `sitemap.xml` | Sitemap of the eight public pages, with clean addresses |
| `robots.txt` | Crawl rules and the sitemap address |
| `export/vercel.json` | Vercel clean URL and rewrite configuration |
| `manifest.webmanifest` | Installable app metadata |
| `404.html` | Resolves clean paths on hosts without rewrite support |

### Assets and helpers

| File | Purpose |
| --- | --- |
| `assets/favicon.svg` | Site favicon, logo mark and installable app icon: the blue rounded square with the white WebForge W |
| `assets/screenshots/` | Desktop captures of the landing page, library, editor, drag and drop, store, guide, publishing and responsive views, plus a taller editor capture |
| `assets/home-editor.png`, `assets/home-code.png` | Hero editor view and code builder view used on the landing page |
| `assets/og-image.png` | 1200 by 630 social share card, updated for version 3.13.0 |
| `assets/fonts/` | WOFF2 font files served from this site instead of a font service |
| `assets/apple-touch-icon.png`, `assets/icon-*.png` | Home screen icons for iOS and Android |
| `tools/host.html` | Standalone preview helper for HTML snippets |
| `tools/test-server.js` | Static test server that maps clean addresses to `.html` files for the Playwright tests |
| `tests/` | Playwright browser tests for the studio, the code builder, the guides, publishing, storage and past bug fixes |
| `package.json` | Test dependency and the `npm test` script |

## Building a site

### Editor

- **Canvas**: a positioned editing surface for each page. Select, drag, resize and layer blocks directly on the page.
- **Blocks**: 382 reusable elements, from headings and grids to dashboards, menus, booking forms, tables, charts, galleries, academic sections, product cards, site search, countdowns and carousels.
- **Layers**: reorder, lock and hide elements without hunting on the canvas. Drag the grip on a layer row to move it, or use Forward and Backward for keyboard and touch.
- **Inspector**: edit layout, typography, spacing, colour, borders, effects and overrides for each breakpoint.
- **Pages, theme and assets**: manage page addresses, menus, the brand palette, design tokens and imported images in one place. Drag a page row to reorder pages, or use Up and Down. Deleted pages stay in Deleted pages until you restore or remove them.
- **Command palette**: press `Ctrl K` (or `Cmd K`) to search every action instead of opening panels.
- **Studio settings**: one dialog for general settings, appearance, editor, site theme, language, export defaults and data. Choose light, dark or system, compact density, reduced motion, fonts, radius, width, the WebForge interface language and the site language. Settings, Data has a full factory reset with a confirmation dialog.

### Drag and drop

- **Layers**: drag a layer row by its six dot grip. The row dims while it moves and a blue line shows where it will land. Desktop drags change the stacking order; tablet and mobile drags change the flow order for that screen only. The list scrolls near its top and bottom edges, Escape cancels, and Forward and Backward stay for keyboard and touch.
- **Pages**: drag a page row in the Pages panel to change the page order. The page you have open stays open, and Up and Down stay for keyboard and touch.
- **Media files**: drop image, video or audio files from your computer onto the studio. Each file becomes a new block where it lands on the desktop canvas, rounded to the 8 pixel grid. Several files in one drop stagger by 28 pixels. A file dropped outside the canvas, or any drop on tablet or mobile, is added at the end of the page. A drop over 512 KB opens the Assets pane so progress and Cancel stay visible. Dropped video and audio files go through the same format check and conversion dialog as uploads. Project, ZIP and HTML files keep their own import paths.

### Sizing a block

Resizing is more than an outer box. Drag a side handle on a text block and its font size changes with the width. Drag a complex block and its content scales with the box, so cards, grids and images stay proportional instead of being cropped.

The **Element sizing** section in the Inspector offers four modes:

| Mode | Behaviour |
| --- | --- |
| **Stretch** | Keep the content at its own size and stretch the frame around it |
| **Scale** | Shrink or grow the content with the box (default) |
| **Reflow** | Keep type at its size and reflow the layout inside the box |
| **Crop** | Fix the frame and crop the content |

Content scale can be set from 35% to 300% by hand. The same zoom is written into exported pages, so the published site matches the canvas at desktop width and keeps the content readable when it stacks on a phone.

### Templates and blocks

Every template is data, not a screenshot. The store previews and the studio canvas both render it through the same block renderer, so what you see is the actual editable website.

- **276 templates** across **49 categories**. The 96 starter templates load at once and the 180 generated templates load on demand or after about three seconds idle, so the studio starts faster.
- **469 finished pages** and **3,334 blocks** in use.
- **382 blocks** in the registry.
- Templates are starting points: they become a new project and leave your existing websites alone.

### Responsive rules

Desktop stays the master layout. Switch to tablet or mobile, select a block, and edit it for that screen only. Drag a block on the canvas to reorder it, drag either side handle to resize its width, and use the Style tab to change typography, colour, background, spacing, borders, effects, layout or custom CSS. Text and media changes apply to every screen. Width, order, visibility, font weight, colour, background, padding and corner radius are also in the Responsive panel. Tablet rules apply from 641 to 1024 pixels and mobile rules apply at 640 pixels and below, so a tablet change never leaks into the phone layout. Rules are stored on the block and exported inside the page's media queries, so the canvas and the published site use the same values. Saved projects, imports and exports keep every style field.

### Studio actions

Press `Alt P`, use the Actions button in the stage bar, or search the command palette. The panel groups **191 actions** into Layout, Typography, Colour, Spacing, Pages, Content, SEO, Accessibility, Media, Export, Workflow and Site.

Examples include distribution, matching sizes, case transforms, palette contrast checks, page splitting and merging, sitemap and structured data generation, alt text audits, named snapshots, version diffs, CSS and JS export, a table of contents, a 404 page and a content inventory. Every action edits the project in this browser; nothing is sent anywhere.

### Publishing studio

Open **Publishing** from the top bar. It brings six workflows together:

- **Journal**: write posts, keep drafts, rebuild the blog index and article pages, and download an RSS feed.
- **Storefront**: edit products in a table or CSV, set currency and checkout links, and insert product cards.
- **Form endpoints**: point a form at your own service and add hidden fields.
- **Site search**: insert a search block that indexes the pages you built.
- **Audit**: check titles, descriptions, headings, alt text, links and page weight, then download the report as Markdown or JSON.
- **Handoff**: generate a plain project summary for a client or a future maintainer.

Everything is local. Checkout hands off to the payment link you configure; the studio does not collect card details or run a payment server.

### Importing work

#### Project files

Use *Import a project file* in the More menu, *Import file* in the Page tab, *Import a project file* on the start screen, or the command palette. You can also drag a `.json` or `.zip` file onto the studio. The importer accepts:

- a project saved by this studio, including older builds;
- a project wrapped in `{ "project": ... }` or `{ "site": ... }`;
- an exported template or a list of `[type, props]` pairs;
- a single page with an `els` array, or an array of projects (first wins);
- a `.zip` file with a project or a backup inside.

Every page and block is checked before it loads. Unknown block types become imported HTML instead of vanishing, pages keep their CSS and head tags, duplicate page addresses are made unique, and a short report says what was kept, changed or ignored. Import as a new website to leave the current one alone, or replace the current website and keep an undo point.

A `.zip` is read in the browser, stored and deflate archives alike, and the reading shows progress with Cancel and Escape. Encrypted, ZIP64 and damaged archives are refused with a clear message. The importer picks the first `.forge.json`, then `webforge-backup.json`, then another `.json`. A backup ZIP with one website opens as a preview; a backup with several websites asks you to use Settings, Data, Restore file, which adds them all. Restore file also accepts a `.zip`, shows progress and Cancel, and restores websites, assets, components and My Templates. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.

#### HTML websites

Use *Import an HTML website* in the More menu or the command palette, or drag `.html` files onto the studio. Each file becomes a page. With **One block per element** on (the default), every heading, paragraph, image link, button, list, quote, code block, address, form, table, figure and section becomes its own element on the canvas, in the order it appears.

Nested layout wrappers are walked so their children become separate blocks rather than one opaque lump. Internal links between the files of one import are rewritten to the matching page. Page styles are collected into the page CSS field, scoped to the canvas while you edit, then exported as normal CSS. Scripts and trackers stay off unless you explicitly tick **Keep scripts**, and event handlers are stripped in that mode too.

### Finding your work again

- **Continue card**: the dashboard shows Continue where you left off, with the last website and page you had open and a Continue button.
- **Backup reminder and one click backup**: the dashboard has a Backup bar. It reminds you when you have never backed up or your last backup is over 7 days old. Back up all websites downloads one ZIP named `webforge-backup-YYYY-MM-DD.zip` with `webforge-backup.json`, `README.txt` and one `websites/NN-name.forge.json` file for each website, plus components, shared assets and My Templates. The bar then shows when the last backup was made.
- **Website Trash**: Delete website moves a website to Trash instead of removing it. The Trash button shows the count. Restore puts a website back with its number and pages; Delete forever and Empty trash remove it for good.
- **View memory**: each website reopens with its zoom, screen, open panels, grid and snap toggles and scroll position. A new website starts with the normal defaults.
- **Named versions**: keep a restorable copy of a website and compare what changed.
- **Storage report**: see how much room the library uses.
- **Changelog**: read what shipped in the current build at `changelog`.

### Forms and checkout

Form blocks validate names, email addresses and required fields before they send. Without an endpoint they show a clear local only message. With an endpoint they submit in the normal browser way, so any form service that accepts a POST works. No form data is stored in the studio.

## Publishing and exporting

### Export formats

| Format | Best for |
| --- | --- |
| **ZIP package** | A complete multi page static site with robots, sitemap and project backup |
| **Website file** | One self contained routed HTML file |
| **Project file** | Reopening and editing the work later |
| **Separate files** | Individual HTML pages with shared `styles.css` and `script.js` |

### Before you publish

The export dialog has a size report and a preview of the files it will write. Keep **Clean, minimal code** on to strip comments and extra whitespace from exported pages. Exported pages carry only the HTML, CSS rules and script features their blocks use, and only the fonts the page shows. The weight panel measures each page as it will download. A ZIP over 2 MB or one that contains chunked media shows a Building ZIP dialog with a percent and a Cancel button; Escape also cancels, stops the export and leaves no download. Smaller ZIPs download at once. Host configuration files such as `vercel.json`, `netlify.toml`, `_redirects`, `_headers` and `.nojekyll` are optional: turn on **Include hosting files** in the export dialog to add them at the root of the ZIP, or use the Deployment assistant, which adds the files for the host you pick. The guide's Export and publish chapter has the exact steps.

### What the ZIP contains

- One HTML file per page, with only the styles, script features and fonts that page uses.
- Only the font files the pages need, stored once in `fonts/`. A page with no text has no font files and no font request.
- Optional `vercel.json`, `netlify.toml`, `_redirects`, `_headers` and `.nojekyll` when **Include hosting files** is on. The Deployment assistant can add the files for one host, including `CNAME` for a custom domain.
- No runtime script when the site has no interactive blocks.
- Tablet rules from 641 to 1024 pixels, and mobile rules at 640 pixels and below.
- Page CSS and any imported head tags or scripts you chose to keep.
- `robots.txt`, `sitemap.xml` and a README with the site settings.
- Your editable project file, so the work can be reopened later.

## Clean URLs and hosting

App navigation uses clean addresses, not file extensions:

| Clean address | File on disk |
| --- | --- |
| `/index` | `index.html` |
| `/dashboard` | `dashboard.html` |
| `/studio` | `studio.html` |
| `/store` | `store.html` |
| `/guide` | `guide.html` |
| `/code-guide` | `code-guide.html` |
| `/changelog` | `changelog.html` |
| `/privacy` | `privacy.html` |
| `/terms` | `terms.html` |
| `/sitemap` | `sitemap.html` |

How it works:

1. On a static host, the files in `export/` (`_redirects`, `netlify.toml` or `vercel.json`) serve the matching file. Copy the file you need to the site root. `_redirects` and `netlify.toml` cover `index`, `dashboard`, `studio`, `store`, `guide`, `code-guide`, `changelog`, `privacy`, `terms` and `sitemap`.
2. On a host without rewrite support, `404.html` contains a small router that loads the requested page file, keeps the clean address and refuses unknown or path traversal requests.
3. `js/clean-urls.js` strips `.html` from the address bar, rewrites same origin links and cleans the canonical and social share address. It also cleans links that the studio and the dashboard add after the page loads. The studio keeps clean links with a hash, such as `studio#/project/2`.
4. Opening the folder with `file://` still works: `js/clean-urls.js` points clean links back at the `.html` files, and the studio uses `studio.html` in that mode.

The same model is written into exported websites: when a site uses its fallback router, `/about` loads `about.html`, while the files remain readable and uploadable anywhere.

## Storage, privacy and limits

| Question | Answer |
| --- | --- |
| **Where are projects saved?** | IndexedDB in this browser. The studio falls back to local storage if the database is blocked. |
| **Is anything uploaded?** | No. There is no WebForge application server, database or account. |
| **Do I need an account?** | No. |
| **Is there analytics or tracking?** | No analytics, advertising, session recording or tracking pixels. |
| **What leaves the browser?** | Links you follow, and content or form endpoints you add yourself. The fonts are served from this site. |
| **What happens to form data?** | It posts only to the endpoint you configure. The studio does not store it. |
| **What happens to checkout?** | It hands off to the payment link you provide. The studio does not process payments. |
| **What happens to deleted work?** | Deleting a website moves it to Trash. Deleting a page moves it to Deleted pages in the Pages panel, where up to 30 deleted pages are kept for each website. Restore brings work back. Delete forever removes a website or page permanently, and Empty trash removes every website in Trash. |
| **What if storage is full?** | The studio and the dashboard warn at 80% of the browser quota or under 25 MB free, and show a stronger warning at 95% or under 5 MB free. A save that does not finish shows a banner. Imports over 512 KB check free space first and stop with a clear message when there is not enough. |
| **What if the same website is open in two tabs?** | Both tabs show a warning to close one tab, so older work does not overwrite newer work. |

Trash and Deleted pages are stored in this browser only. Export a project file, a backup ZIP or a project ZIP regularly if the work matters.

See [Privacy Policy](privacy.html) and [Terms of Service](terms.html) for the full details.

### Honest limits

- This is a manual builder, not a hosted platform.
- There is no server side rendering, built in payment processing or user accounts. Responsive image sets apply to uploaded photos in folder and ZIP exports. The single website file keeps one inline copy, and images at a web address stay as they are.
- Store checkout hands off to a payment link you provide.
- A page whose content is drawn by JavaScript at runtime cannot be imported as editable blocks until it is exported as rendered HTML.
- Clean URLs need a host that rewrites requests, or the included fallback router. A plain `file://` folder keeps `.html` links.
- Static hosting cannot provide real form inboxes, live inventory or real time booking availability without a third party service.
- Trash and Deleted pages are stored in this browser. A backup ZIP or a project file is the only copy that survives clearing browser data.

### Browser support

| Browser | Editor and dashboard | Folder backup | Install |
| --- | --- | --- | --- |
| Chrome and Edge | Tested in Chromium | Yes, the File System Access API | Install prompt |
| Firefox | Tested in Firefox | Download a backup file | Browser menu |
| Safari | Tested in WebKit | Download a backup file | Add to Home Screen |

Every automated test runs in Chromium, Firefox and WebKit. Chromium is the engine inside Chrome and Edge. WebKit is the engine inside Safari. The studio checks for the folder picker and shows the download path when it is missing. Project storage falls back to local storage when IndexedDB is blocked. The interface also keeps `-webkit-` prefixes for backdrop blur and guards the install prompt, so an older browser loses polish, not data. Video conversion uses the browser's own recorder. Safari and other WebKit browsers without media element capture convert video by drawing frames to a canvas and recording the sound through Web Audio, with MP4 first; if the browser blocks autoplay, the picture still converts without sound.

## Updates and releases

The running version is in `<meta name="wf-version">` in `studio.html`. The latest published version is in `updates.json`.

On load, when the tab becomes visible after six hours, every six hours, when the connection returns, and from the **Check for updates** button, the studio fetches `updates.json` with no cache and compares the two versions. If a newer version exists it shows an **Update available** chip with a changelog, current and latest build, a diagnostics copy and a **Reload and update** button. A newly installed service worker is detected separately; applying it posts `SKIP_WAITING`, waits for `controllerchange` and reloads.

### Publishing a release

1. Change `<meta name="wf-version" content="3.13.0">` in `studio.html`. Update the same value in `index.html` and `dashboard.html` if you want the pages to agree.
2. Change `version`, `build`, `released` and `notes` in `updates.json`.
3. Change `CACHE` in `sw.js` and the cache note in `updates.json`, so returning visitors get the new files.

Keep the files static; no server code is involved. Opening from `file://` reports local mode instead of trying to fetch.

## Licence

WebForge Studio is free software, licensed under the [GNU General Public License, version 3](LICENSE.md).

You may run the studio for any purpose, study how it works, change it, share copies and share your changed versions. If you pass it on, keep the same licence and the copyright notices, and give the people who receive it the source code. You may charge a price for a copy, but you may not add terms that remove these rights.

The licence covers copyright only. It does not give you the right to use the WebForge or XPDevs names or logos in a way that suggests XPDevs made, approved or supports your version. That is a separate matter from copyright.

The websites you build and the files you export stay yours.

## Credits

WebForge Studio is built by [XPDevs](https://xpdevs.github.io/) and is free software under the GNU GPL v3. The app, guide, template store and exported sites all run without an account, a server or a build step.

- [XPDevs](https://xpdevs.github.io/)
- [GitHub](https://github.com/XPDevs)
- [Support](mailto:xpdevs.github.io.com@gmail.com)
- [Site map](sitemap.html)

The builder guide is the best place to start once the studio is open: it covers the first website, blocks, responsive rules, publishing, imports, accessibility and troubleshooting. The code guide teaches HTML, CSS and JavaScript and shows how to use the code builder.

## Features

Everything the studio and this website can do, grouped by area. Every step runs in your browser unless it says otherwise.

### Getting started

- Landing page with a hero and studio preview, three close up views of the real studio, a code builder section, browser support beside a short FAQ, and a closing call to action.
- Start a blank website, open one of 276 templates, load the four page college project, or import a project file or ZIP.
- Install the site as an app and use it offline.
- Website library with search, status filters (All, Draft, In review, Ready), website numbers, page chips, page and block counts, saved time and status. Cards are ordered by the last change.
- Card menu: Rename, Duplicate, Mark as ready, Move to review, Move to draft and Delete website. Deleting moves the website to Trash.
- Trash: a Trash button with a count, a list of deleted websites with the deletion time, Restore, Delete forever and Empty trash. Deleted websites keep their numbers and pages.
- Continue where you left off: a card with the last website and page opened in the studio and a Continue button. It hides when that website or page is gone.
- Backup bar with a reminder when there is no backup or the last one is over 7 days old, and Back up all websites downloads one ZIP with every website, the shared asset library, components and My Templates, then shows the last backup time.
- My Templates section with Use, Rename and Delete, plus the shared asset library with each file, its media type and the number of websites that use it.
- Welcome screen, About dialog and a confirm dialog that asks for a name when a step needs one.

### Editor and canvas

- Desktop 1280, tablet 834 and mobile 390 canvases. The screen buttons and the responsive panel always agree, even after a new, opened or imported website.
- Zoom out, zoom in, actual size and fit to screen.
- Drag, resize from eight handles, hold Shift to resize proportionally, and edit text in place.
- Smart guides, layout grid, marquee selection, Shift click multi select, lock, hide and layer order.
- Drag a layer row in the Layers panel or a page row in the Pages panel to reorder. A grip sits on each row, the dragged row dims, a blue drop line shows where it will land, the list scrolls near its edges and Escape cancels. Desktop layer drags change stacking order; tablet and mobile drags change that screen's flow order. Forward and Backward and Up and Down stay for keyboard and touch.
- Drop image, video or audio files from your computer onto the studio: each becomes a new block where it lands on the desktop canvas, several files stagger by 28 pixels, and drops outside the canvas or on tablet and mobile are added at the end of the page. Drops over 512 KB open the Assets pane with upload progress and Cancel.
- Six alignment tools: left edges, centre horizontally, right edges, top edges, centre vertically and bottom edges. A seventh button adds a spacer between the selected blocks so every gap is the same height.
- Blocks always stay inside the page frame when you drag, resize or align them. Changing the content width fits wide blocks to the new page, and a template lays out at the full desktop width of its own theme.
- Undo and redo, 80 steps of history, autosave in this browser and a status bar with the selection and history count. Undo history survives a reload for seven days.
- Save icon in the top bar and Ctrl S save the website at once, without a download. A short note under the icon confirms the save and says autosave is on, then fades away after a few seconds.
- Review mode shows the built site full screen with page controls, so a finished site can be checked on a phone or tablet.
- Compact phone view at 700 pixels wide and below: add headings, text, buttons, images and quotes, edit text, links and image descriptions, replace pictures, remove blocks, switch or add pages, save, open the read only preview and open publishing and export. The canvas, drag and drop and styling stay on a wider screen.
- Command palette (Ctrl K) that searches project, edit, view, site, file, theme and Studio actions, and every block.
- Preview overlay at 1440, 1280, 834 and 390 pixels, with a page picker, refresh, open in a tab and print.
- 21 keyboard shortcuts: Undo (Ctrl Z), Redo (Ctrl Y), command palette (Ctrl K), duplicate (Ctrl D), copy (Ctrl C), cut (Ctrl X), paste (Ctrl V), delete (Del), deselect (Esc), nudge one pixel (arrow keys), nudge ten pixels (Shift and arrow keys), bring forward (Ctrl ]), send backward (Ctrl [), preview (Ctrl Enter), save the website (Ctrl S), download ZIP (Ctrl Shift S), close any panel (Esc), open template store (palette), run site check (palette), find and replace (Ctrl Shift F) and studio settings (Ctrl ,).

### Code builder and code guide

- Visual / Code switch in the top bar, the top bar menu and the command palette. `studio?mode=code` opens the code builder directly. The switch remembers your choice.
- Virtual files stored with the project: a new project starts with `index.html`, `styles.css` and `script.js`. On a visual project the code tab opens the visual builder's own output: one HTML file per page plus `styles.css` and `script.js`. Edits to page text return to the visual blocks, and CSS and script edits apply to visual previews and exports. Add, rename, copy and delete files, including files in folders such as `pages/about.html`. Allowed types are HTML, CSS, JS, JSON, SVG, XML, text and Markdown.
- Code editor with syntax colour for HTML, CSS, JS, JSON and SVG, line numbers, current line and column, Tab and Shift Tab indentation, smart Enter indentation, Ctrl Enter to run the preview immediately and Ctrl S to save.
- Error console under the editor lists JavaScript errors, unhandled promise rejections, console errors and failed requests such as a missing stylesheet or image. Each entry shows the file and line when known, and a click opens that file at the line. The console clears on each preview run.
- Format button tidies the active file: two space indentation for HTML, SVG and XML, one declaration per line for CSS, reindented lines for JS and two space JSON for valid JSON. Formatting the same file twice gives the same result.
- Live preview that inlines local CSS links and `@import`, local scripts (keeping `defer` and module type), local SVG images and CSS `url()` SVG files. Internal links between your own HTML files navigate the preview and update the page selector.
- Layouts: Split (files, code and preview), Code only, Preview only and Full screen. Preview widths: Desktop, Tablet at 834 pixels and Mobile at 390 pixels. Open tab renders the inlined page in a new browser tab.
- Export HTML writes the preview page as one file with CSS and JS inlined. Export ZIP writes every virtual file with its folder structure kept.
- Virtual files are saved in the project, the website registry, project backups and project files, and load back with the project.
- Code guide at `code-guide`: 19 chapters and 121 sections covering how the web works, HTML, forms, patterns, CSS, the box model, typography, flexbox, grid, responsive design, design tokens, accessibility, JavaScript core, the DOM, events, storage, fetch, modules, common widgets, debugging, safety, publishing and a reference. Search, chapter navigation, page outline, reading time and previous/next links work like the studio guide.

### Blocks, templates and components

- 382 blocks in 17 insert categories: Layout, Text, Lists, Media, Shapes, Interactive, Forms, Tables, Components, Sections, Data, Commerce, Editorial, Blog, Academic, Trust and Semantic.
- Search blocks by name, with live thumbnails and a category filter.
- Insert option **Keep formatting, replace media**: new elements keep their layout, text and styles, and their sample pictures are replaced with images from your Assets tab, newest first.
- 276 templates in 49 categories, each a real editable site rather than a picture.
- Components library: save any selection as a reusable component. Components show preview cards in the Insert panel with rename, duplicate, delete and search, can be dragged to the canvas, edit one master and every copy on every page follows, and detach a copy to break the link. Export and import the library as one file.
- Editable tables: all 8 table blocks build from text in the Content panel, one row per line with a vertical bar between cells. The header row and the style of each table (badges, avatars, buttons and totals) stay.
- Table builder: open it from Build table beside the Tables group in Insert, the button under a table text box, or the right click menu. Type in a grid of cells, set rows and columns, and paste from a spreadsheet with Ctrl V or the Paste from spreadsheet button. Tabs, comma separated rows and copied web tables fill rows and columns at once and grow the grid when needed. Editing an existing table keeps its style and header rule.
- Right click menu on blocks and layers: cut, copy, paste, duplicate and delete; bring to front, bring forward, send backward and send to back; lock, unlock and hide; centre on canvas; open tables in the table builder; save block pictures to Assets; save as a component or detach from one; copy, paste and reset style; select all. Right click the empty canvas for paste, select all, undo, redo, layout grid and smart guide switches, zoom to fit, table builder, add a block, find and replace, preview and save. Arrow keys move through the menu and Escape closes it.
- Block type switcher and a per block custom CSS field.
- Code editor for site CSS, head tags, page CSS and a body script. Upload a .js file or add a ready function for a block: scroll to, show, hide, toggle, change text, copy text, current year, smooth links and reveal on scroll.

### Style inspector

- Position and size, and element sizing with Stretch, Scale, Reflow and Crop, with content scale from 35 to 300 percent.
- Layer name, visibility and lock.
- Content: text, media address, alt text, link target, link to a page and placeholder text.
- Typography: 12 fonts, size, weight, alignment, line height, letter spacing, case, wrapping, text shadow, italic, underline and strikethrough.
- Colour and surface, spacing, border, corners and shadow.
- Layout and flow: display, gap, flex, alignment, grid, aspect ratio, image fit and position, minimum and maximum size, overflow, position and offsets.
- Effects: transform, filter, transition, backdrop blur, clip path, blend mode, entrance animation and cursor.
- Copy style, paste style, reset style, centre on canvas, duplicate and delete.
- Multi select: a full style panel for the whole group, copy, cut and paste with the layout kept, align left, centre and right, align top, lock, unlock, duplicate all and delete all. A copied group pastes on any page of any website in the studio.
- Full tablet and mobile editing for every block: drag to reorder, side handles to resize, and every style field from the Inspector for that screen only. Hide, order, width, space above, alignment and custom CSS stay in the device section and the Responsive panel, with reset. Text and media edits apply to every screen.

### My Templates and history

- **Save as template** in the Page tab saves the current website as a template with every page, block, picture and theme colour. It stays on this device.
- My Templates appears in the dashboard and in the template store. The dashboard offers Use, Rename and Delete; the store adds Preview and a My Templates category next to the standard designs.
- **New template** in the dashboard or the store opens a blank studio with a hint to build the website as normal and then save it as a template.
- **History tab** in the right panel lists each restore point from this session with a short action name, Undo and Redo buttons, and a note that later restore points stay until you make a new edit. The Page tab keeps its shorter History list.
- Backup ZIPs include My Templates. Restore file in Settings, Data accepts JSON or ZIP and shows progress with Cancel. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.
- Video and audio files up to 1 GB import in 8 MB chunks. Files up to 2 MB stay inline as before. ZIP exports include a `media/` folder with the real files; single file exports inline media up to 24 MB.
- Every imported video and audio file is tested with a hidden player first. Files the browser cannot play, such as AVI and WMA, are not stored. A playable file outside the recommended list (MP4, WebM and M4V for video; MP3, WAV, OGG, M4A, FLAC and WebM for audio) offers an in browser conversion. The dialog lists the supported formats and lets you choose another file. Where the browser has no recorder for that kind of file, the dialog says so and offers another file or Import anyway. Safari and other WebKit browsers without media element capture convert video by drawing frames to a canvas and recording the canvas stream, with sound mixed in and MP4 first; if autoplay is blocked, the picture still converts without sound. Short audio clips can fall back to WAV when the browser has no recorder. A running conversion can be cancelled with Cancel or Escape. The recommended formats play without a `type` attribute on the source, so a strict format hint cannot block a file the browser can read. Video and audio play on the canvas when the block is selected, and chunked media plays in Preview and Review.

### Pages and navigation

- New page, duplicate, rename, reorder by dragging a page row or with Up and Down, and a page list.
- Delete moves a page to Deleted pages in the Pages panel, with Restore and Delete forever. Up to 30 deleted pages are kept for each website, links to a deleted page address are reset to `#/`, and the last remaining page cannot be deleted.
- Page name, address slug, title and description, with a search result preview and a social card preview.
- Per page language, theme colour, social image, favicon, author, organisation, version, date and notes.
- Find and replace across text, links, alt text, titles, descriptions and custom code, with match case and replace every result.
- Load the college project, print every page and print the page list.
- Clean addresses such as `/about` that work from a folder or any static host.
- Custom head tags, site CSS and page CSS.

### Language

- **Studio language setting**: choose the language of the WebForge Studio interface in Settings, Language or on the welcome screen. Labels, dialogs, menus, buttons, placeholders, tooltips, banners and dashboard controls switch at once, including panels opened later. Block names are translated too; a few names that match English words, such as Section, Image and Avatar, stay the same. The dashboard uses the same language setting.
- **27 interface languages**: British English is the default, American English is the second English option, and 25 other major languages are included: French, Spanish, German, Italian, Portuguese, Dutch, Swedish, Norwegian Bokmål, Danish, Finnish, Polish, Russian, Ukrainian, Turkish, Arabic, Hebrew, Hindi, Indonesian, Vietnamese, Thai, Chinese Simplified, Chinese Traditional, Japanese, Korean (South Korea) and Korean (North Korea).
- **Direction and language tags**: Arabic and Hebrew switch the interface to right to left. The studio sets the html lang and dir attributes to match.
- **New strings in every language**: the Trash, backup, ZIP progress, view memory, tab warning and storage guard strings, and the new dashboard controls, are translated in all 27 languages. The block count wording in French, Spanish and Vietnamese is fixed.
- **Site language follows the studio language by default**: a new website starts in the language chosen for WebForge. A different site language can still be set for a website or a page, and changing the studio language later leaves a site language chosen by hand alone.
- **Canvas and code stay unchanged**: interface translation never changes the text written on the canvas, in the code builder or in previews.
- **No toast notifications**: messages that used to appear at the bottom middle of the screen after actions such as adding an image are removed. The save note under the save icon and the status bar still show the current state.

### Theme and design tokens

- Accent colour with eight palettes, a colour picker and a hex field.
- Type pairing presets.
- Page background colour and background image.
- Corner radius and content width sliders.
- Brand palette: ink, muted, line and tint.
- Design tokens: spacing unit, shadow, button radius and custom tokens, exported as CSS variables.
- Style presets, saved from the current theme and applied again.

### Assets and media

- Upload images, SVG, video, audio and web fonts (WOFF, WOFF2, TTF, OTF), held in the browser database. Uploads over 512 KB check free browser space first, and long imports show progress with Cancel in the Assets pane.
- Drop image, video or audio files from your computer onto the studio. Each becomes a new block where it lands on the desktop canvas; drops over 512 KB open the Assets pane. Project, ZIP and HTML files use their own importers.
- The asset library shows the media type for each file. Video and audio files can be inserted into a new matching block or used to replace the source on a selected video or audio block. Images, SVG and fonts can be up to 25 MB each; video and audio files can be up to 1 GB each. Video and audio files above 2 MB are split into 8 MB chunks in the browser database, so large files do not slow the studio or crash the browser. Smaller video and audio files stay inline as before. Each video and audio import is checked for real playback first; unsupported files show a dialog with the supported formats and an offer to convert playable files. Conversion runs in the browser, shows progress and streams small blobs so the studio stays light. In Safari and other WebKit browsers, video conversion records frames through a canvas and mixes the sound through Web Audio, with MP4 first; if autoplay is blocked, the picture still converts without sound. Short audio clips can fall back to WAV when the browser has no recorder.
- Large photos are resized to 1600 pixels and converted to WebP before they enter the library. Each uploaded PNG, JPEG or WebP photo keeps two or three smaller copies for responsive use. Paste an image from the clipboard to add it to the canvas.
- Shared asset library used by every website in this browser: file size, media type, use count across all websites and components, unused filter and delete.
- **Save to Assets** on any picture or media block copies its pictures into the library, including template pictures and pasted images.
- The dashboard lists the shared asset library, with a preview, the media type and the number of websites that use each file. Every card has Rename and Delete actions. Renaming or deleting a library file does not change copies already placed on a website.
- Media list for the current page with alt text editing and image replacement.
- Folder, separate file and ZIP exports write uploaded photos into an `images/` folder at up to four widths and add `srcset` and `sizes` to those images, so a phone picks a smaller copy. The single website file export keeps one inline copy, so it stays one file. Images at a web address stay at that address.

### Site check

- Audit score ring that updates as you edit.
- Run checks, fix titles in one action and a list of results.
- Checks for missing titles and descriptions, heading order, alt text, links, forms and page weight.
- Image weight warnings in the Weight tab and the Site audit: choose a size limit in KB, see every image above it with its size, and click Resize to compress the image again and scale it below the limit.

### Studio actions (191 in 12 groups)

Open the panel with Alt P, the Actions button in the stage bar or the command palette. Search all 191 actions and read the report each one returns.

- **Layout (25):** Align left edge, Centre horizontally, Align right edge, Align to the top, Centre vertically, Align to the bottom, Distribute horizontally, Distribute vertically, Tidy the whole page, Arrange as a row, Arrange as a column, Swap with the next block, Snap everything to the 8px grid, Make full width, Match the widest block, Rewrite the layer order, Centre every block, Equal block heights, Equal space with spacers, Add space above, Close the gap above, Reset every position, Fit the 1200 pixel frame, Lock or unlock this block, Show or hide this block.
- **Typography (28):** Increase the text size, Decrease the text size, Use the default size, Bold on or off, Italic on or off, Underline on or off, Strikethrough on or off, Uppercase, Lowercase, Title case, Sentence case, Tighten letter spacing, Loosen letter spacing, Tighten line height, Loosen line height, Normalise heading sizes, Strip formatting, Reading time report, Word count for this page, Set a reading measure, Use curly quotation marks, Fix double spaces, Use the heading font, Use the body font, Cycle the font weight, Cycle the text alignment, Highlight this text, Serif and sans toggle.
- **Colour (17):** Colour the text with the accent, Fill with the accent, Tint the background, Shade the background, Use the muted text colour, Switch to a dark theme, Return to a light theme, Soften to a pastel theme, Use a single ink palette, Complement the accent, Try the next palette, Copy the colour value, Check text contrast, List every colour in the site, Swap text and background, Deepen a weak accent, Accent underline. Eight palettes: Forge blue, Forest, Clay, Plum, Ocean, Rose, Graphite and Citrus.
- **Spacing (23):** Remove the padding, Small padding, Medium padding, Large padding, Square corners, Fully rounded corners, Add a one pixel border, Add a raised shadow, Set fifty percent opacity, Restore full opacity, Full width, Three quarter width, Half width, One third width, Wide 16 by 9 shape, Square 1 by 1 shape, Reset width and height, Grow by five percent, Shrink by five percent, Make a tall section, Frosted glass surface, Make it circular, Clear transforms and filters.
- **Pages (17):** Page map, Duplicate this page, Move this page earlier, Move this page later, Rename this page, Remove empty pages, Merge the next page into this one, Split the page at this block, New page from this block, Repair internal links, Add a back to top link, Add a breadcrumb, Add a site footer, Create a 404 page, Add a contents list, Add a full page menu, Print the page list.
- **Content (15):** Find and replace text, Find placeholder copy, Replace placeholder wording, Fill missing image descriptions, Replace empty links, Turn an email into a mail link, Turn a number into a call link, Remove empty blocks, Copy this block to every page, Content inventory, Export all the writing, Clear the selected text, Write today's date, Copy this block to the next page, Fill with neutral copy.
- **SEO (12):** Fill every page title, Write missing descriptions, Use a real social image, Set the canonical address, Download the sitemap, Download a robots file, Add structured data, Heading outline, Search metadata audit, Set the page language, Word frequency report, Add social card tags.
- **Accessibility (12):** Image description audit, Text contrast audit, Heading order audit, Link name audit, Form label audit, Check the page language, Add a skip link, Add visible focus styles, Landmark report, Table header audit, Reduce motion, Reading order report.
- **Media (10):** List the images on this page, Replace the image source, Crop to fill the frame, Fit the whole image, Match the image proportions, Find unused uploaded assets, Make a favicon from the accent, Measure the image weight, Set a page background image, Export the image list.
- **Export (14):** Download the site as one HTML file, Download a ZIP package, Download the project file, Download the writing as Markdown, Download the theme CSS variables, Download a small site script, Download the README, Download a web app manifest, Print the whole site, Copy the site HTML, Copy this page address, Download a diagnostics report, Download the theme file, Export the page list.
- **Workflow (10):** Save now, Save a named version, Named versions, Compare with the first restore point, Pause or resume autosave, Project statistics, Session activity, Storage report, Duplicate this website, Keyboard shortcuts.
- **Site (8):** Try the next font pairing, Try the next corner radius, Try the next content width, Try the next shadow depth, Desktop canvas, Tablet canvas, Mobile canvas, Preview the real site.

### Studio tools

Ten local tools in one dialog. Nothing is uploaded.

- **Content packs:** 14 packs inserted as ordinary blocks: Homepage starter, Product launch, About page, Pricing page, FAQ page, Contact page, Blog index, Event page, Restaurant menu, Portfolio grid, Case study, Help centre, Team page and Newsletter landing.
- **Content collections:** create a collection, add fields, add items in a table, delete entries and insert a list block.
- **Code editor:** Site CSS, Head tags, Body script and Page CSS, with a brace check and apply.
- **Motion timeline:** nine presets (Fade in, Slide up, Slide from the left, Slide from the right, Zoom in, Blur in, Pulse, Float and Slow spin), per block delay, duration and easing, a draggable track, play on the canvas and clear the page.
- **SVG studio:** eight shapes (rect, circle, triangle, star, arrow, wave, blob and cross), size, fill, stroke, stroke width and corner controls, editable source, save to assets and place on the page.
- **Image studio:** source from the library, a file or a web address; output width, crop shape, focus point, brightness, contrast, saturation and grey, a quarter turn rotation, reset, live preview, save to assets and place on the page.
- **Languages:** a default language and extra languages with their own text, exported as one folder per language with shared layout and images.
- **Form endpoints:** endpoint, method, subject line and return address for every form, with named fields and a hidden bot trap.
- **Layout presets:** five presets (Full width stack, Narrow reading column, Wide margin, Two column grid and Editorial rhythm), save the current layout, apply and delete, up to 20 saved layouts.
- **Deployment assistant:** GitHub Pages, Netlify, Cloudflare Pages, Vercel and any static host, with a domain field, a readiness checklist, numbered steps, the right config files in the ZIP, copy checklist and download deployment ZIP.

### Publishing studio

- **Overview:** page, block, post and form counts, recent writing and a list of what needs attention.
- **Blog:** posts with title, address, date, author, tags, excerpt, cover image and body, reading time, live preview, live and draft states, publish and unpublish, delete, a journal title and intro, a blog rebuild that makes the index and article pages, and an RSS feed.
- **Store:** currency (GBP, USD, EUR, CAD, AUD), checkout address, shipping and returns notes, product schema, a product table, CSV import and export, a product grid and a JSON download.
- **Forms:** endpoint, method, submit label, success message, required fields and a hidden bot trap for every form, with a state badge.
- **Search:** a local search block, a search index download and the list of indexed pages, with no service and no tracking.
- **Audit:** SEO, accessibility, link, form and performance checks, a content inventory table, and a Markdown or JSON download.
- **Handoff:** a publishing kit ZIP, a read only site file, handoff notes, a 1200 by 630 social card, starter Privacy, Terms and Accessibility pages, and rss.xml, sitemap.xml, _redirects and _headers.

### Import

- Project JSON and ZIP importer from the More menu, the Page tab Import file, the start screen, the command palette and drag and drop.
- Accepts this studio's projects, older builds, a project wrapped in a `project` or `site` key, a template, `[type, props]` pairs, a single page or a list of projects, and a `.zip` with a project or backup inside.
- Checks every page and block before it loads, keeps unknown block types as imported HTML, keeps page CSS and head tags, makes duplicate addresses unique and reports what changed.
- ZIP reading shows progress with Cancel and Escape, reads stored and deflate archives, and refuses encrypted, ZIP64 and damaged archives with a clear message. A one website backup ZIP opens as a preview; a backup ZIP with several websites points to Settings, Data, Restore file, which adds them all.
- Restore file accepts a backup as JSON or ZIP with progress and Cancel. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.
- HTML importer for one file or a whole site: each file becomes a page, one block per element by default, nested wrappers walked, internal links rewritten, and page styles collected and scoped.
- Import options: one block per element, keep the page styles, link files as pages, keep scripts, add as a new website or replace this website. A replaced website keeps an undo point.
- Drop routing: JSON and ZIP files go to the project importer, HTML files go to the HTML importer, and image, video and audio files become blocks on the canvas.

### Export

- Four formats: ZIP package, website file, project file and separate files (HTML pages with `styles.css` and `script.js` beside them).
- Large ZIP exports show a Building ZIP dialog with a percent and Cancel, and Escape also cancels. The dialog appears when the ZIP contains chunked media or totals more than 2 MB; smaller ZIPs download at once and a cancelled export leaves no download.
- Options: include the project file, include a README, single file site, fill the browser window, separate CSS and JS files, and clean, minimal code (on by default).
- Clean, minimal code removes comments, empty attributes and extra spaces from exported pages and styles, and each block carries only one id attribute. Fonts are stored once in a `fonts/` folder and shared by every page in a ZIP or separate files export; the single website file keeps its fonts inside the file. Turn it off for the older, unminified output.
- Per format preview and copy, with the page count, element count and total size.
- The ZIP includes one HTML file per page, tablet rules from 641 to 1024 pixels, mobile rules at 640 pixels and below, page CSS, robots.txt, sitemap.xml, a README and the used font files once in `fonts/`.
- The routed website file switches pages with hash addresses and works from a folder or a static host.

### Versions, history and recovery

- Every edit is a restore point in the session history.
- Website Trash keeps deleted websites with their numbers and pages until you restore them, delete them forever or empty the trash. Deleted pages stay in Deleted pages in the Pages panel, up to 30 for each website, with Restore and Delete forever.
- The dashboard Continue card reopens the last website and page. The dashboard Backup bar reminds you when there is no backup or the last backup is over 7 days old, and Back up all websites downloads one ZIP with every website, the shared asset library, components and My Templates.
- Restore file in Settings, Data accepts a backup as JSON or ZIP, reads ZIP files with progress and Cancel, and restores websites, assets, components and My Templates. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.
- The studio and the dashboard warn when browser storage reaches 80% or under 25 MB free, and warn more strongly at 95% or under 5 MB free. A save that does not finish shows a clear banner in the studio. Uploads and drops over 512 KB check free space first.
- When the same website is open in two studio tabs, both tabs show a warning to close one tab.
- Each website reopens with its own zoom, screen, open panels, grid and snap toggles and scroll position.
- Named versions with a name, save, list, compare, restore and delete, and 12 versions kept.
- Version comparison shows added and removed pages, block counts, titles, descriptions, theme values and metadata.
- Project statistics, session activity, storage report and an autosave pause.
- Project file backup, import and reset this page.
- Factory reset in Settings, Data: a centered confirmation dialog explains that it clears every saved website, all saved media such as images, video and audio, components, recent elements, settings and offline caches. Confirm with Yes, I am sure to clear everything and return to the home page as a new user.
- A save writes only the website that changed, and the browser database reconnects by itself after another tab closes it. A direct save flushes a pending save first, so deep links and dashboard counts read the latest draft.
- The local draft copy is optional: a project too large for local storage saves straight to the browser database, and a database error retries on the next save instead of falling back for the rest of the session.
- Component and asset writes retry three times. If the database still fails, the studio stops retrying and shows one warning that asks you to export the project.
- Storage in IndexedDB with a local storage fallback, a saved size meter and storage warnings.
- Folder backups: choose a folder once and the studio writes a full library copy there while work changes. Restore a backup file to merge its websites and assets back.
- A storage protection request, so the browser keeps the library when disk space gets low.

### Updates and offline use

- Update check on load, every six hours, when the tab returns after six hours, when the connection returns and from Check for updates.
- Update available chip with the latest version, build, changelog, diagnostics, and reload and update.
- Service worker that caches the studio, maps clean addresses, serves a custom offline page and supports skip waiting updates.
- Install as an app from the top bar when the browser offers it.
- A local file mode message when the studio runs from a folder.

### Template store

- 276 templates in 49 categories with live previews.
- Search by name, use, style or block, with a `/` shortcut.
- Sort by curated order, name, most pages, richest layout or newest first.
- Category chips with counts.
- Preview dialog with the template facts, Use this template and Keep browsing.
- Counters for templates, categories, finished pages, blocks in use and editable content.
- New blank website from the store.

### Guide

- 12 chapters: Start here, Your first site, The interface, Blocks and layout, Responsive design, Pages and navigation, Content and publishing, Design and media, SEO and quality, Export and publish, Importing work and Reference.
- Search with a matching sections panel and a result count.
- Chapter sidebar, in page contents, reading time, previous and next pager.
- Scroll tracking, clean chapter addresses and print styles.

### This website

- Landing page, template store, guide, code guide, changelog, dashboard, site map, privacy policy, terms of service and a designed 404 page.
- Clean addresses without `.html` on every public page. Links, the address bar, the canonical address and the social share address stay clean. `js/clean-urls.js` also cleans links that the studio and dashboard add later.
- Redirect rules for Netlify, Cloudflare Pages and Vercel, a fallback router in `404.html`, and service worker mappings for every clean path, including `changelog`, `privacy`, `terms` and `sitemap`.
- Shared four column footer and a site map of every public page, guide chapter and legal page.
- Installable app manifest, theme colour and security headers.
- Home screen icons for iOS and Android, including a maskable icon.
- Fonts are served from this site. No request goes to a Google font service, in the studio, in Review mode or on the public pages.
- Exported pages carry the font files as data, so a downloaded or published site also loads no remote font.
- Neutral labels: sentence case headings, one muted text colour and no coloured dots or coloured status text.
- Privacy and terms pages updated on 29 December 2026 to match 3.13.0: Trash and Deleted pages limits, browser storage, the optional user backend, sample media hosts, support email handling, UK data protection rights, GPL v3 primacy and user built shops. The 404 page uses the current navigation, footer, skip link and metadata, and still shows its links when JavaScript is off.

### Licence and source

- GNU General Public License, version 3, in `LICENSE.md`.
- You may run, study, change and share the studio, and share your changed versions.
- The WebForge and XPDevs names and logos stay with XPDevs.
