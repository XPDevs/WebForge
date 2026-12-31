# Using WebForge Studio

Task steps for building, editing and exporting a website in WebForge Studio. This guide tells you how to do each job. For the complete list of features, see [FEATURES.md](FEATURES.md). For exports and hosting, see [PUBLISHING.md](PUBLISHING.md). For storage and recovery limits, see [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md).

## Screenshots

These are the extra captures from the running studio. The same templates open as a normal local project.

**Your websites, saved in the browser**

![The local website library with the Continue card, the backup reminder, status tabs and Trash above three saved websites with page counts and block counts](../assets/screenshots/library.png)

**Drag and drop: reorder a layer**

![The Layers panel during a drag: Gallery of four is dimmed and a blue drop line sits above Team grid](../assets/screenshots/drag-and-drop.png)

**The guide**

![The guide with a chapter sidebar, page contents and search](../assets/screenshots/guide.png)

**Publishing studio**

![The publishing studio overview with recent writing, project stats and the audit checklist](../assets/screenshots/publishing.png)

The main README shows the landing page, the editor, the template store and the responsive view.

## Building a site

1. Open `index.html` or serve the folder, then open `studio.html`. Choose a blank website or open one of the templates.
2. Add blocks from the Insert panel. Select a block on the canvas to edit its text, media and style.
3. Add or rename pages in the Pages panel. Check the page at desktop, tablet and mobile widths.
4. Preview the site, run the site check, then export it. For export options and hosting, see [PUBLISHING.md](PUBLISHING.md).

Each website and each page has a small number that stays the same. Open one directly with `studio.html#/project/2` or `studio.html#/project/2/page/3`. The editor shows the current address in the browser bar, so you can copy it and return later. The dashboard uses the same links. On a hosted copy the same links are clean, such as `studio#/project/2`.

Keep the files together when you move the folder: stylesheets live in `css/`, scripts in `js/`, and fonts and app icons in `assets/`. For which page loads which script, see [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md#styles-and-scripts).

## Editor details

- **Canvas:** select, drag and resize a block on the page. Drag a block from any of its eight handles; hold Shift to resize proportionally. Edit text in place by clicking into it.
- **Layers:** use the Layers panel to reorder, lock and hide elements. Use Forward and Backward for keyboard and touch.
- **Inspector:** edit layout, typography, spacing, colour, borders, effects, content and overrides for the chosen breakpoint. The full list of fields is in [FEATURES.md](FEATURES.md#style-inspector).
- **Pages, theme and assets:** manage page addresses, menus, the brand palette, design tokens and imported images in one place.
- **Command palette:** press Ctrl K (or Cmd K) and search every action instead of opening panels.
- **Studio settings:** open Studio settings for appearance, editor, site theme, language, export defaults and data. Choose the interface language and the site language, or use Settings, Data for factory reset. The full list of settings is in [FEATURES.md](FEATURES.md#getting-started).
- **Fonts:** choose the heading and body fonts in Settings, Site theme or pick a type pairing in the Theme panel. Use **Upload font** in Settings, Site theme or the Theme panel, or upload a font in the Assets pane, to add your own WOFF2, WOFF, TTF or OTF file up to 25 MB. Uploaded fonts stay in this browser and appear in the font lists.
- **Preview overlay:** preview the current page at 1440, 1280, 834 and 390 pixels, with a page picker, refresh, open in a tab and print.
- **Review mode:** open Review to see the built site full screen with page controls, so you can check it on a phone or tablet.
- **On a phone:** at 700 pixels wide and below, the compact phone view lets you add headings, text, buttons, images and quotes, edit text, links and image descriptions, replace pictures, remove blocks, switch or add pages, save, open the read only preview and open publishing and export.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl Z | Undo |
| Ctrl Y | Redo |
| Ctrl K | Command palette |
| Ctrl D | Duplicate |
| Ctrl C | Copy |
| Ctrl X | Cut |
| Ctrl V | Paste |
| Del | Delete selection |
| Esc | Deselect |
| Arrow keys | Nudge by one pixel |
| Shift and arrow keys | Nudge by ten pixels |
| Ctrl ] | Bring forward |
| Ctrl [ | Send backward |
| Ctrl Enter | Preview |
| Ctrl S | Save the website |
| Ctrl Shift S | Download ZIP |
| Esc | Close any panel |
| Palette | Open template store |
| Palette | Run site check |
| Ctrl Shift F | Find and replace |
| Ctrl , | Studio settings |

On macOS, use Cmd in place of Ctrl.

## Drag and drop

- **Layers:** drag a layer row by its six dot grip. The row dims while it moves and a blue line shows where it will land. On desktop the drag changes the stacking order; on tablet and mobile it changes the flow order for that screen only. The list scrolls near its top and bottom edges, and Escape cancels. Forward and Backward stay for keyboard and touch.
- **Pages:** drag a page row in the Pages panel to change the page order. The page you have open stays open, and Up and Down stay for keyboard and touch.
- **Media files:** drop image, video or audio files from your computer onto the studio. Each file becomes a new block where it lands on the desktop canvas, rounded to the 8 pixel grid. Several files in one drop stagger by 28 pixels. A file dropped outside the canvas, or any drop on tablet or mobile, is added at the end of the page. A drop over 512 KB opens the Assets pane so progress and Cancel stay visible. Dropped video and audio files go through the same format check and conversion dialog as uploads.
- **Project and HTML files:** drop a `.json` or `.zip` file to import a project, or drop `.html` files to import an HTML website. These keep their own import paths.

## Sizing a block

Resizing is more than an outer box. Drag a side handle on a text block and its font size changes with the width. Drag a complex block and its content scales with the box, so cards, grids and images stay proportional instead of being cropped.

The **Element sizing** section in the Inspector offers four modes:

| Mode | Behaviour |
| --- | --- |
| **Stretch** | Keep the content at its own size and stretch the frame around it |
| **Scale** | Shrink or grow the content with the box (default) |
| **Reflow** | Keep type at its size and reflow the layout inside the box |
| **Crop** | Fix the frame and crop the content |

Content scale can be set from 35% to 300% by hand. The same zoom is written into exported pages, so the published site matches the canvas at desktop width and keeps the content readable when it stacks on a phone.

## Templates and blocks

- **Use a template:** open the template store and pick one of the 276 templates, or choose a template on the studio start screen. A template becomes a new project and leaves your existing websites alone.
- **Find a template:** in the store, search by name, use, style or block with the `/` shortcut, filter by category chips, and sort by curated order, name, most pages, richest layout or newest first. Open a preview to check the template facts, then choose Use this template or Keep browsing.
- **Insert blocks:** open Insert, search by name or filter by category, and pick a block. Turn on **Keep formatting, replace media** to keep the block's layout, text and styles but fill its sample pictures from your Assets tab, newest first.
- **Insert media on a block:** use the Assets pane to insert a video or audio file into a new matching block, or replace the source on a selected video or audio block.
- **Save your own template:** in the Page tab, choose **Save as template**. The website, with every page, block, picture and theme colour, appears under My Templates in the dashboard and the template store, where you can preview, use, rename or delete it. **New template** in the dashboard or the store opens a blank studio; build the website as normal and save it as a template.
- **Build a component:** select one or more blocks and save them as a component. Components appear as preview cards in the Insert panel, can be dragged to the canvas, share one master so a change reaches every copy, and can be detached from the master. Export or import the components library as one file.
- **Build a table:** open the table builder from Build table beside the Tables group in Insert, the button under a table text box, or the right click menu. Type in the grid, set rows and columns, or paste from a spreadsheet with Ctrl V. You can also edit a table as text in the Content panel: one row per line, with a vertical bar between cells.
- **Edit a block with the right click menu:** right click a block or layer for cut, copy, paste, duplicate, delete, layer order, lock, hide, save pictures to Assets, components, style copy and paste, and more. Right click the empty canvas for paste, zoom to fit, table builder, add a block, find and replace, preview and save.

The full details for blocks, templates, components and tables are in [FEATURES.md](FEATURES.md#blocks-templates-and-components).

## Responsive rules

1. Switch the canvas to **Tablet** or **Mobile**. Desktop stays the master layout.
2. Select a block. Drag it on the canvas to reorder it on that screen, or drag either side handle to resize its width. Use the Left and Right arrow keys to resize by one percent, or ten percent with Shift, and Up and Down to move the block in the order.
3. Use the **Style** tab to change typography, colour, background, spacing, borders, effects, layout or custom CSS for that screen only. Text and media changes apply to every screen.
4. Use the **Responsive** panel for width, order, visibility, font size, top margin, padding, text alignment, font weight, text colour, background and corner radius. Copy the desktop layout, stack on mobile, or reset one block or the whole page for that screen.

Tablet rules apply from 641 to 1024 pixels and mobile rules apply at 640 pixels and below. Rules are stored on the block and exported inside the page's media queries, so the canvas and the published site use the same values.

## Studio actions

1. Press Alt P, choose the Actions button in the stage bar, or search the command palette.
2. Search the 191 actions across Layout, Typography, Colour, Spacing, Pages, Content, SEO, Accessibility, Media, Export, Workflow and Site.
3. Run an action and read the report it returns.

Examples include distribution, matching sizes, case transforms, palette contrast checks, page splitting and merging, sitemap and structured data generation, alt text audits, named snapshots, version diffs, CSS and JS export, a table of contents, a 404 page and a content inventory. The full list of actions is in [FEATURES.md](FEATURES.md#studio-actions).

## Publishing studio workflow

1. Open **Publishing** from the top bar.
2. Pick a workflow. **Journal** writes posts, drafts and an RSS feed and rebuilds the blog pages. **Storefront** edits products, currency and checkout links. **Form endpoints** sets where each form posts. **Site search** inserts a search block for the pages you built. **Audit** checks titles, descriptions, headings, alt text, links and page weight and downloads a Markdown or JSON report. **Handoff** makes a plain project summary for a client or maintainer.
3. Fill in the fields for that workflow. Everything is local. For forms, validation runs before a form sends, and no form data is stored in the studio.
4. For checkout, set the payment link on the product blocks. If you turn on your own backend in Studio settings, checkout sends the cart to `POST /checkout` at the address you enter and uses the checkout link it returns.
5. When the site is ready, see [PUBLISHING.md](PUBLISHING.md) for export and hosting.

The full list of Publishing studio features is in [FEATURES.md](FEATURES.md#publishing-studio).

## Importing work

### Project files

Use *Import a project file* in the More menu, *Import file* in the Page tab, *Import a project file* on the start screen, the command palette, or drag a `.json` or `.zip` file onto the studio.

- The importer accepts a project saved by this studio, including older builds; a project wrapped in `{ "project": ... }` or `{ "site": ... }`; an exported template or a list of `[type, props]` pairs; a single page with an `els` array, or an array of projects (first wins); and a `.zip` file with a project or a backup inside.
- Every page and block is checked before it loads. Unknown block types become imported HTML, pages keep their CSS and head tags, duplicate page addresses are made unique, and a report says what was kept, changed or ignored.
- Choose **Import as a new website** to leave the current one alone, or **Replace the current website** and keep an undo point.

### ZIP project files and backups

- A `.zip` is read in the browser, stored and deflate archives alike, and the reading shows progress with Cancel and Escape. Encrypted, ZIP64 and damaged archives are refused with a clear message.
- The importer picks the first `.forge.json`, then `webforge-backup.json`, then another `.json`.
- A backup ZIP with one website opens as a preview. A backup ZIP with several websites asks you to use Settings, Data, Restore file, which adds them all.
- Restore file also accepts a `.zip`, shows progress and Cancel, and restores websites, assets, components and My Templates. For the restore merge rules, see [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md#backups-and-restore).

### HTML websites

Use *Import an HTML website* in the More menu or the command palette, or drag `.html` files onto the studio. Each file becomes a page.

- With **One block per element** on (the default), every heading, paragraph, image link, button, list, quote, code block, address, form, table, figure and section becomes its own element on the canvas, in the order it appears. Nested layout wrappers are walked so their children become separate blocks rather than one opaque lump.
- Internal links between the files of one import are rewritten to the matching page.
- Page styles are collected into the page CSS field, scoped to the canvas while you edit, then exported as normal CSS.
- Scripts and trackers stay off unless you tick **Keep scripts**, and event handlers are stripped in that mode too.
- The import options are One block per element, keep the page styles, link files as pages, keep scripts, and add as a new website or replace this website. A replaced website keeps an undo point.

A page whose content is drawn by JavaScript at runtime cannot be imported as editable blocks until you export it as rendered HTML.

## Finding your work again

- **Continue card:** open the dashboard and choose Continue to reopen the last website and page you had open. The card hides when that website or page is gone.
- **Back up all websites:** use the dashboard Backup bar to download one ZIP with every website, the shared asset library, components and My Templates. The bar reminds you when a backup is due and shows the last backup time. Restore the ZIP from Settings, Data, Restore file.
- **Website Trash:** Delete website moves a website to Trash instead of removing it. Open Trash from the dashboard to Restore a website with its number and pages, use Delete forever, or use Empty trash. The Trash button shows the count.
- **Deleted pages:** Delete on a page moves it to Deleted pages in the Pages panel, where you can Restore it or use Delete forever. For the limit and link rules, see [Trash and deleted pages](STORAGE_AND_PRIVACY.md#trash-and-deleted-pages).
- **View memory:** reopen a website and it returns with its zoom, screen, open panels, grid and snap toggles and scroll position. A new website starts with the normal defaults.
- **Named versions:** open Named versions to keep a restorable copy of a website, compare what changed and restore or delete a version.
- **History tab:** open the History tab in the right panel to see each restore point from this session and use Undo or Redo.
- **Storage report:** open the storage report to see how much room the library uses.
- **Changelog:** read what shipped in the current build at `changelog`.

Trash and Deleted pages are stored in this browser only. Export a project file, a backup ZIP or a project ZIP regularly if the work matters. For limits, the 30 page cap, warnings and backup behaviour, see [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md).
