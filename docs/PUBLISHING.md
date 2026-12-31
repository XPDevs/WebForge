# Publishing and hosting

How to export a WebForge Studio website, what each export contains, and how clean URLs and hosting work for exported sites and for this public site. For editing steps, see [USAGE.md](USAGE.md). For the full feature list, see [FEATURES.md](FEATURES.md).

## Before you publish

The export dialog has a size report and a preview of the files it will write. Keep **Clean, minimal code** on to strip comments and extra whitespace from exported pages. Exported pages carry only the HTML, CSS rules and script features their blocks use, and only the fonts the page shows, whether bundled or uploaded. The weight panel measures each page as it will download.

Host configuration files such as `vercel.json`, `netlify.toml`, `_redirects`, `_headers` and `.nojekyll` are optional: turn on **Include hosting files** in the export dialog to add them at the root of the ZIP, or use the Deployment assistant, which adds the files for the host you pick. The guide's Export and publish chapter has the exact steps: [guide, Export and publish](https://xpdevs.github.io/WebForge/guide#publish).

## Publishing and exporting

1. Open the export dialog in the studio. For a single page or a quick check, you can also use the code builder export described in [FEATURES.md](FEATURES.md#code-builder-and-guides).
2. Pick a format: ZIP package, website file, project file or separate files.
3. Check the per format preview and copy, with the page count, element count and total size. Choose the options you need, such as Include hosting files or the project file.
4. Download the export. A ZIP over 2 MB or one that contains chunked media shows a Building ZIP dialog with a percent and a Cancel button. Escape also cancels, stops the export and leaves no download. Smaller ZIPs download at once.
5. Upload the files to your host, or use the Deployment assistant. See [Hosting and configuration](#hosting-and-configuration) and [Deployment assistant](#deployment-assistant).

## Export formats

| Format | Best for |
| --- | --- |
| **ZIP package** | A complete multi page static site with robots, sitemap and project backup |
| **Website file** | One self contained routed HTML file |
| **Project file** | Reopening and editing the work later |
| **Separate files** | Individual HTML pages with shared `styles.css` and `script.js` |

## Export options

- Include the project file.
- Include a README.
- Single file site.
- Fill the browser window.
- Separate CSS and JS files.
- Clean, minimal code (on by default).

Clean, minimal code removes comments, empty attributes and extra spaces from exported pages and styles, and each block carries only one `id` attribute. Fonts are stored once in a `fonts/` folder and shared by every page in a ZIP or separate files export; the single website file keeps its fonts inside the file. Turn it off for the older, unminified output.

Large ZIP exports show a Building ZIP dialog with a percent and Cancel when the archive contains chunked media or totals more than 2 MB. A cancelled export leaves no download.

The code builder has its own export: Export HTML writes the preview page as one file with CSS and JS inlined, and Export ZIP writes every virtual file with its folder structure kept.

## What the ZIP contains

- One HTML file per page, with only the styles, script features and fonts that page uses.
- Only the font files the pages need, stored once in `fonts/`. This includes bundled fonts and uploaded custom fonts that a page uses. A page with no text has no font files and no font request.
- Optional `vercel.json`, `netlify.toml`, `_redirects`, `_headers` and `.nojekyll` when **Include hosting files** is on. The Deployment assistant can add the files for one host, including `CNAME` for a custom domain.
- A `media/` folder with the real video and audio files when a site uses chunked media.
- No runtime script when the site has no interactive blocks.
- Tablet rules from 641 to 1024 pixels, and mobile rules at 640 pixels and below.
- Page CSS and any imported head tags or scripts you chose to keep.
- `robots.txt`, `sitemap.xml` and a README with the site settings.
- Your editable project file, so the work can be reopened later.

## Single website file and separate files

- **Website file:** the routed website file switches pages with hash addresses and works from a folder or a static host. It keeps its fonts inside the file and keeps one inline copy of each image, so it stays one file. Inline media is kept up to 24 MB.
- **Separate files:** individual HTML pages with shared `styles.css` and `script.js` beside them. Uploaded photos are written into an `images/` folder at up to four widths with `srcset` and `sizes`. Fonts are stored once in `fonts/`.
- **Responsive image sets:** folder, separate file and ZIP exports write uploaded photos at up to four widths so a phone picks a smaller copy. The single website file keeps one inline copy, and images at a web address stay at that address.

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

How it works for this site:

1. On a static host, the files in `export/` (`_redirects`, `netlify.toml` or `vercel.json`) serve the matching file. Copy the file you need to the site root. `_redirects` and `netlify.toml` cover `index`, `dashboard`, `studio`, `store`, `guide`, `code-guide`, `changelog`, `privacy`, `terms` and `sitemap`.
2. On a host without rewrite support, `404.html` contains a small router that loads the requested page file, keeps the clean address and refuses unknown or path traversal requests.
3. `js/clean-urls.js` strips `.html` from the address bar, rewrites same origin links and cleans the canonical and social share address. It also cleans links that the studio and the dashboard add after the page loads. The studio keeps clean links with a hash, such as `studio#/project/2`.
4. Opening the folder with `file://` still works: `js/clean-urls.js` points clean links back at the `.html` files, and the studio uses `studio.html` in that mode.

The same model is written into exported websites: when a site uses its fallback router, `/about` loads `about.html`, while the files remain readable and uploadable anywhere. Clean URLs need a host that rewrites requests, or the included fallback router. A plain `file://` folder keeps `.html` links.

## Hosting and configuration

For this site, the host configuration files are in `export/` rather than the project root; copy the ones your host needs to the site root when you deploy. For the role of every file in this repository, see [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md#hosting-and-configuration).

| Host | Use |
| --- | --- |
| Netlify | `export/netlify.toml`, or `export/_redirects` for clean URLs and `export/_headers` for security and cache defaults |
| Cloudflare Pages | `export/_redirects` for clean URLs, and `export/_headers` for security and cache defaults |
| Vercel | `export/vercel.json` for clean URLs and rewrites |
| GitHub Pages | `export/.nojekyll` so files are served as they are, plus `404.html` as the clean URL fallback |
| Any static host | `404.html` for clean URL fallback when the host has no rewrite rules |

## Deployment assistant

The Deployment assistant is in the studio tools. It supports GitHub Pages, Netlify, Cloudflare Pages, Vercel and any static host. It has a domain field, a readiness checklist, numbered steps, the right config files in the ZIP, a copy checklist and a download deployment ZIP.

To use it, open the studio tools, pick your host, enter your domain if you have one, and follow the checklist. When you export a ZIP with **Include hosting files** on, or use the assistant, the right hosting files are added at the root, including `CNAME` for a custom domain. The assistant does not deploy for you or create an account on the host.

## Update checking and the service worker

A hosted copy checks `updates.json` on the same site for a newer version and shows an **Update available** chip with a **Reload and update** button. Opening from `file://` reports local mode instead of trying to fetch.

`sw.js` caches the studio and public files, maps clean addresses and serves the offline page. For the full update behaviour, the cache name and the release steps, see [RELEASING.md](RELEASING.md). For the file roles, see [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md#hosting-and-configuration).
