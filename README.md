# WebForge Studio

A manual visual website builder that runs entirely in your browser. Compose pages from real blocks, style every layer, and export plain HTML, CSS and JavaScript you can host anywhere.

**No account. No backend. No copy written by AI. Your files, hosted anywhere.**

WebForge Studio is a free, local first builder for people who want to own the files behind a website, from freelancers and students to small organisations. It is a solo indie project by [XPDevs](https://xpdevs.github.io/); the current stable release is 3.13.0.

See [CHANGELOG.md](CHANGELOG.md) for release history.

## Screenshots

These are captures of the running studio in a desktop browser, not mockups. The websites shown are the included templates, opened as a normal local project.

**Landing page**

![The WebForge Studio landing page at version 3.13.0 with the hero and editor preview, three real studio views, the code builder section and browser support](assets/screenshots/dashboard.png)

**The editor: canvas, layers and the style inspector**

![The editor with a Studio site template on the canvas, the style inspector on the left and layers with drag grips on the right](assets/screenshots/editor.png)

**Template store**

![The template store with category chips, search, sort options, My Templates and live template previews](assets/screenshots/store.png)

**Responsive rules on a tablet layout**

![The tablet layout with the responsive layout panel open beside the canvas](assets/screenshots/responsive.png)

More screenshots are in [docs/USAGE.md](docs/USAGE.md#screenshots).

## Quick start

1. Download or clone this repository.
2. Open `index.html` in a modern browser, or serve the folder with any static server and visit `/`.
3. Open `dashboard.html` to see saved websites, or go straight to `studio.html` and start from a blank canvas or one of the 276 templates.
4. Edit the page, preview it at desktop, tablet and mobile widths, then export the files.

It works from a folder, a static host or a USB stick; keep the files together. To run the browser tests, run `npm install` and then `npm test`; see [CONTRIBUTING.md](CONTRIBUTING.md). For a first walk through, read [docs/USAGE.md](docs/USAGE.md) or the [builder guide](https://xpdevs.github.io/WebForge/guide).

## At a glance

| Item | Detail |
| --- | --- |
| **Version** | 3.13.0 |
| **Type** | Static browser app, no backend |
| **Licence** | GNU General Public License, version 3 |
| **Templates** | 276 complete sites across 49 categories |
| **Blocks** | 382 in the registry |
| **Storage** | IndexedDB, with local storage fallback |
| **Account required** | No |
| **Export formats** | ZIP package, website file, project file and separate files |

## What makes it different

- **Local first and manual.** Every step runs in your browser, with no account, no WebForge server and no telemetry.
- **Real blocks, not screenshots.** One renderer drives 382 blocks, 276 templates and the export, so the canvas shows the editable website.
- **Responsive editing at each screen size.** Desktop, tablet and mobile each have their own layout, style overrides and exported media queries.
- **Drag and drop, with keyboard and touch controls kept.** Reorder layers and pages by dragging, or drop media files onto the canvas.
- **Code mode and a code guide.** Edit HTML, CSS and JavaScript in virtual files with a live preview, backed by a 19 chapter code guide.
- **Imports that become editable blocks.** Bring in project files, ZIP backups or HTML websites, with one block per HTML element.
- **Export you control.** Write a ZIP package, one self contained website file, a project file or separate HTML, CSS and JS files.
- **Recovery tools in the browser.** Trash, Deleted pages, restore points, named versions, one click backups and storage warnings reduce lost work.
- **27 interface languages**, including right to left Arabic and Hebrew, with the website language set separately.
- **Tested in Chromium, Firefox and WebKit** on every pull request.

The studio has no AI copy generator and does not generate website copy with AI. AI coding tools have helped build and maintain the project's own code and documentation.

## Honest limits

- This is a manual builder, not a hosted platform.
- There is no server side rendering, built in payment processing or user accounts. Responsive image sets apply to uploaded photos in folder and ZIP exports. The single website file keeps one inline copy, and images at a web address stay as they are.
- Store checkout hands off to a payment link you provide, or to your own backend when you turn it on.
- A page whose content is drawn by JavaScript at runtime cannot be imported as editable blocks until it is exported as rendered HTML.
- Clean URLs need a host that rewrites requests, or the included fallback router. A plain `file://` folder keeps `.html` links.
- Static hosting cannot provide real form inboxes, live inventory or real time booking availability without a third party service.
- Trash and Deleted pages are stored in this browser. A backup ZIP or a project file is the only copy that survives clearing browser data.

## Documentation

- [docs/USAGE.md](docs/USAGE.md): build a site, edit at each screen size, import work and find it again.
- [docs/FEATURES.md](docs/FEATURES.md): the full feature reference.
- [docs/PUBLISHING.md](docs/PUBLISHING.md): export formats, ZIP contents, clean URLs and hosting.
- [docs/STORAGE_AND_PRIVACY.md](docs/STORAGE_AND_PRIVACY.md): browser storage, Trash, backups, browser support, limits and privacy.
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md): pages, scripts, tests, host files and tools.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the renderer, exporters, importers and storage fit together.
- [docs/RELEASING.md](docs/RELEASING.md): how to cut a new version.
- [CONTRIBUTING.md](CONTRIBUTING.md): tests, pull request checks and translation rules.
- [CHANGELOG.md](CHANGELOG.md): release history.

On the live site: [builder guide](https://xpdevs.github.io/WebForge/guide), [code guide](https://xpdevs.github.io/WebForge/code-guide) and [changelog page](https://xpdevs.github.io/WebForge/changelog). The [privacy policy](privacy.html), [terms of service](terms.html) and [site map](sitemap.html) are in this repository.

## Licence

WebForge Studio is free software, licensed under the [GNU General Public License, version 3](LICENSE.md).

The bundled fonts in `assets/fonts/` are licensed under the SIL Open Font License, Version 1.1. See [assets/fonts/README.md](assets/fonts/README.md) for the copyright notices and the licence files.

You may run, study, change and share the studio, and share changed versions, under the same licence with the copyright notices and source code. You may charge for a copy, but you may not remove these rights. The licence covers copyright only; it does not grant rights to the WebForge or XPDevs names or logos. The websites you build and the files you export stay yours.

## Credits and contact

Built by [XPDevs](https://xpdevs.github.io/) in the United Kingdom. Free software under the GNU GPL v3, with no account, server or build step.

- [XPDevs](https://xpdevs.github.io/)
- [GitHub](https://github.com/XPDevs)
- [Support](mailto:xpdevs.github.io.com@gmail.com)
- [Site map](sitemap.html)
