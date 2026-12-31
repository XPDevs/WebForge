# WebForge Studio features

This is the full feature reference for WebForge Studio 3.13.0. Every step runs in your browser unless it says otherwise. For task steps, see [USAGE.md](USAGE.md). For export formats, hosting and clean URLs, see [PUBLISHING.md](PUBLISHING.md). For storage, limits and browser support, see [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md).

## Getting started

- **Landing page** with a hero and studio preview, three close up views of the real studio, a code builder section, browser support beside a short FAQ, and a closing call to action.
- **Starting points:** start a blank website, open one of 276 templates, load the four page college project, or import a project file or ZIP.
- **Install and offline use:** install the site as an app and use it offline.
- **Website library** in the dashboard with search, status filters (All, Draft, In review, Ready), website numbers, page chips, page and block counts, saved time and status. Cards are ordered by the last change.
- **Card menu:** Rename, Duplicate, Mark as ready, Move to review, Move to draft and Delete website. Deleting moves the website to Trash (see [Storage, history and recovery](#storage-history-and-recovery)).
- **Continue card:** the dashboard shows Continue where you left off, with the last website and page you opened in the studio and a Continue button. It hides when that website or page is gone.
- **Backup bar:** the dashboard reminds you when you have never backed up or your last backup is over 7 days old, and Back up all websites downloads one ZIP (see [Storage, history and recovery](#storage-history-and-recovery)).
- **Dashboard extras:** Trash, My Templates with Use, Rename and Delete, and the shared asset library with each file, its media type and the number of websites that use it.
- **Dialogs:** a welcome screen, an About dialog and a confirm dialog that asks for a name when a step needs one.
- **Studio settings:** one dialog for general settings, appearance, editor, site theme, language, export defaults and data. Choose light, dark or system, compact density, reduced motion, fonts, radius, width, the WebForge interface language and the site language. Settings, Data has a full factory reset (see [Storage, history and recovery](#storage-history-and-recovery)).

## Editor and canvas

- **Canvases:** desktop at 1280, tablet at 834 and mobile at 390. The screen buttons and the responsive panel always agree, even after a new, opened or imported website.
- **Zoom:** zoom out, zoom in, actual size and fit to screen.
- **Direct editing:** select, drag and resize a block from eight handles, hold Shift to resize proportionally, and edit text in place.
- **Canvas helpers:** smart guides, layout grid, marquee selection, Shift click multi select, lock, hide and layer order.
- **Layers:** reorder, lock and hide elements without hunting on the canvas. Drag the grip on a layer row to move it, or use Forward and Backward for keyboard and touch.
- **Drag and drop:** reorder layers and pages by dragging their grip, and drop image, video or audio files onto the desktop canvas to create blocks where they land. The full steps and rules are in [USAGE.md](USAGE.md#drag-and-drop).
- **Alignment:** six alignment tools for left edges, centre horizontally, right edges, top edges, centre vertically and bottom edges. A seventh button adds a spacer between the selected blocks so every gap is the same height.
- **Page frame:** blocks always stay inside the page frame when you drag, resize or align them. Changing the content width fits wide blocks to the new page, and a template lays out at the full desktop width of its own theme.
- **History and autosave:** undo and redo, 80 steps of history, autosave in this browser and a status bar with the selection and history count.
- **Save:** the save icon in the top bar and Ctrl S save the website at once, without a download. A short note under the icon confirms the save and says autosave is on, then fades away after a few seconds.
- **Review mode:** shows the built site full screen with page controls, so a finished site can be checked on a phone or tablet.
- **Compact phone view** at 700 pixels wide and below: add headings, text, buttons, images and quotes, edit text, links and image descriptions, replace pictures, remove blocks, switch or add pages, save, open the read only preview and open publishing and export. The canvas, drag and drop and styling stay on a wider screen.
- **Command palette:** press Ctrl K (or Cmd K) to search project, edit, view, site, file, theme and Studio actions, and every block, instead of opening panels.
- **Preview overlay:** preview at 1440, 1280, 834 and 390 pixels, with a page picker, refresh, open in a tab and print.
- **Keyboard shortcuts:** 21 shortcuts for undo, redo, copy, paste, nudge, layer order, preview, save, ZIP download, panels, site check, find and replace and settings. The list is in [USAGE.md](USAGE.md#keyboard-shortcuts).
- **Right click menu:** on blocks and layers it offers cut, copy, paste, duplicate and delete; bring to front, bring forward, send backward and send to back; lock, unlock and hide; centre on canvas; open tables in the table builder; save block pictures to Assets; save as a component or detach from one; copy, paste and reset style; and select all. On the empty canvas it offers paste, select all, undo, redo, layout grid and smart guide switches, zoom to fit, table builder, add a block, find and replace, preview and save. Arrow keys move through the menu and Escape closes it.
- **Block type switcher** and a per block custom CSS field.
- **Code fields for the site:** a code editor for site CSS, head tags, page CSS and a body script. Upload a `.js` file or add a ready function for a block: scroll to, show, hide, toggle, change text, copy text, current year, smooth links and reveal on scroll.

### Style inspector

- **Position and size:** element sizing with Stretch, Scale, Reflow and Crop, with content scale from 35 to 300 percent.
- **Layer fields:** layer name, visibility and lock.
- **Content:** text, media address, alt text, link target, link to a page and placeholder text.
- **Typography:** 18 fonts, including 9 bundled web fonts (Inter, Bricolage Grotesque, Plus Jakarta Sans, DM Sans, Space Grotesk, Playfair Display, Lora, Oswald and JetBrains Mono), plus size, weight, alignment, line height, letter spacing, case, wrapping, text shadow, italic, underline and strikethrough.
- **Colour and surface:** colour, surface, spacing, border, corners and shadow.
- **Layout and flow:** display, gap, flex, alignment, grid, aspect ratio, image fit and position, minimum and maximum size, overflow, position and offsets.
- **Effects:** transform, filter, transition, backdrop blur, clip path, blend mode, entrance animation and cursor.
- **Style actions:** copy style, paste style, reset style, centre on canvas, duplicate and delete.
- **Multi select:** a full style panel for the whole group, copy, cut and paste with the layout kept, align left, centre and right, align top, lock, unlock, duplicate all and delete all. A copied group pastes on any page of any website in the studio.
- **Per screen editing:** every style field can be set for tablet or mobile only (see [Responsive editing](#responsive-editing)).

### Theme and design tokens

- **Accent colour** with eight palettes, a colour picker and a hex field.
- **Type pairing presets** and **style presets** saved from the current theme and applied again.
- **Page background** colour and background image.
- **Shape and width:** corner radius and content width sliders.
- **Brand palette:** ink, muted, line and tint.
- **Design tokens:** spacing unit, shadow, button radius and custom tokens, exported as CSS variables.

## Blocks, templates and components

- **Blocks:** 382 blocks in 17 insert categories: Layout, Text, Lists, Media, Shapes, Interactive, Forms, Tables, Components, Sections, Data, Commerce, Editorial, Blog, Academic, Trust and Semantic. They range from headings and grids to dashboards, menus, booking forms, tables, charts, galleries, academic sections, product cards, site search, countdowns and carousels.
- **Block search:** search blocks by name, with live thumbnails and a category filter.
- **Insert option Keep formatting, replace media:** new elements keep their layout, text and styles, and their sample pictures are replaced with images from your Assets tab, newest first.
- **Templates:** 276 templates across 49 categories. The 96 starter templates load at once and the 180 generated templates load on demand or after about three seconds idle, so the studio starts faster. The library adds up to 469 finished pages and 3,334 blocks in use.
- **Templates are data:** every template renders through the same block renderer as the canvas, so the store preview is the actual editable website, not a screenshot. Templates are starting points: they become a new project and leave your existing websites alone.
- **Components library:** save any selection as a reusable component. Components show preview cards in the Insert panel with rename, duplicate, delete and search, can be dragged to the canvas, share one master so a change reaches every copy on every page, and can be detached to break the link. Export and import the library as one file.
- **Editable tables:** all 8 table blocks build from text in the Content panel, one row per line with a vertical bar between cells. The header row and the style of each table (badges, avatars, buttons and totals) stay.
- **Table builder:** open it from Build table beside the Tables group in Insert, the button under a table text box, or the right click menu. Type in a grid of cells, set rows and columns, and paste from a spreadsheet with Ctrl V or the Paste from spreadsheet button. Tabs, comma separated rows and copied web tables fill rows and columns at once and grow the grid when needed. Editing an existing table keeps its style and header rule.
- **My Templates:** **Save as template** in the Page tab saves the current website as a template with every page, block, picture and theme colour. It stays on this device. My Templates appears in the dashboard and in the template store; the dashboard offers Use, Rename and Delete, and the store adds Preview and a My Templates category next to the standard designs. **New template** in the dashboard or the store opens a blank studio with a hint to build the website as normal and then save it as a template.

### Template store

- 276 templates in 49 categories with live previews, plus My Templates.
- Search by name, use, style or block, with a `/` shortcut.
- Sort by curated order, name, most pages, richest layout or newest first.
- Category chips with counts.
- Preview dialog with the template facts, Use this template and Keep browsing.
- Counters for templates, categories, finished pages, blocks in use and editable content.
- New blank website from the store.

## Code builder and guides

- **Visual and Code switch:** in the top bar, the top bar menu and the command palette. `studio?mode=code` opens the code builder directly. The switch remembers your choice.
- **Virtual files** are stored with the project. A new project starts with `index.html`, `styles.css` and `script.js`. On a visual project the code tab opens the visual builder's own output: one HTML file per page plus `styles.css` and `script.js`. Edits to page text return to the visual blocks, and CSS and script edits apply to visual previews and exports. Add, rename, copy and delete files, including files in folders such as `pages/about.html`. Allowed types are HTML, CSS, JS, JSON, SVG, XML, text and Markdown.
- **Code editor:** syntax colour for HTML, CSS, JS, JSON and SVG, line numbers, current line and column, Tab and Shift Tab indentation, smart Enter indentation, Ctrl Enter to run the preview immediately and Ctrl S to save.
- **Error console:** under the editor, it lists JavaScript errors, unhandled promise rejections, console errors and failed requests such as a missing stylesheet or image. Each entry shows the file and line when known, and a click opens that file at the line. The console clears on each preview run.
- **Format button:** tidies the active file with two space indentation for HTML, SVG and XML, one declaration per line for CSS, reindented lines for JS and two space JSON for valid JSON. Formatting the same file twice gives the same result.
- **Live preview:** inlines local CSS links and `@import`, local scripts (keeping `defer` and module type), local SVG images and CSS `url()` SVG files. Internal links between your own HTML files navigate the preview and update the page selector.
- **Layouts and widths:** Split (files, code and preview), Code only, Preview only and Full screen. Preview widths are Desktop, Tablet at 834 pixels and Mobile at 390 pixels. Open tab renders the inlined page in a new browser tab.
- **Export from the code builder:** Export HTML writes the preview page as one file with CSS and JS inlined. Export ZIP writes every virtual file with its folder structure kept.
- **Persistence:** virtual files are saved in the project, the website registry, project backups and project files, and load back with the project.
- **Code guide:** at `code-guide`, with 19 chapters and 121 sections. It covers how the web works, HTML, forms, patterns, CSS, the box model, typography, flexbox, grid, responsive design, design tokens, accessibility, JavaScript core, the DOM, events, storage, fetch, modules, common widgets, debugging, safety, publishing and a reference. Search, chapter navigation, page outline, reading time and previous and next links work like the builder guide.
- **Builder guide:** at `guide`, with 12 chapters: Start here, Your first site, The interface, Blocks and layout, Responsive design, Pages and navigation, Content and publishing, Design and media, SEO and quality, Export and publish, Importing work and Reference. It has search with a matching sections panel and a result count, a chapter sidebar, in page contents, reading time, previous and next pager, scroll tracking, clean chapter addresses and print styles.

## Responsive editing

- **Desktop is the master layout.** Switch to tablet or mobile, select a block, and edit it for that screen only. Tablet rules apply from 641 to 1024 pixels and mobile rules apply at 640 pixels and below, so a tablet change never leaks into the phone layout.
- **On the tablet and mobile canvas:** drag a block to reorder that screen, drag its side handles to resize its width, and use the Style tab to change typography, colour, background, spacing, borders, effects, layout or custom CSS for that screen only. The Left and Right arrow keys resize by one percent, or ten percent with Shift, and Up and Down move the block in the order.
- **Responsive panel:** edits width, order, visibility, font size, top margin, padding, text alignment, font weight, text colour, background and corner radius for the chosen screen. It also lists page overrides, filters to blocks with overrides, copies the desktop layout, stacks on mobile and resets one overridden block or every override on the page.
- **What applies to every screen:** text and media changes apply to every screen. Width, order, visibility, font weight, colour, background, padding and corner radius can also be set in the Responsive panel.
- **Exports and storage:** rules are stored on the block and exported inside the page's media queries, so the canvas and the published site use the same values. Saved projects, imports and exports keep every style field, including switching a style off for one screen.

## Pages and navigation

- **Page actions:** new page, duplicate, rename, reorder by dragging a page row or with Up and Down, and a page list.
- **Delete a page:** Delete moves a page to Deleted pages in the Pages panel, with Restore and Delete forever. For the limit and link rules, see [Trash and deleted pages](STORAGE_AND_PRIVACY.md#trash-and-deleted-pages).
- **Page metadata:** page name, address slug, title and description, with a search result preview and a social card preview.
- **Per page settings:** language, theme colour, social image, favicon, author, organisation, version, date and notes.
- **Find and replace:** across text, links, alt text, titles, descriptions and custom code, with match case and replace every result.
- **Page output:** custom head tags, site CSS and page CSS. The code fields are in [Editor and canvas](#editor-and-canvas).
- **More page tools:** load the college project, print every page and print the page list.
- **Clean addresses:** pages use clean addresses such as `/about` that work from a folder or any static host (see [PUBLISHING.md](PUBLISHING.md#clean-urls-and-hosting)).

## Assets and media

- **Upload types:** images, SVG, video, audio and web fonts (WOFF, WOFF2, TTF, OTF), held in the browser database. Long imports show progress with Cancel in the Assets pane.
- **Custom fonts:** upload a WOFF2, WOFF, TTF or OTF font from Settings, Site theme, the Theme panel or the Assets pane. The font joins the Heading font, Body font and font family lists, is shown on the canvas and in previews, stays in the browser database and is included in exports when a website uses it.
- **Asset library:** shows the media type for each file. Video and audio files can be inserted into a new matching block or used to replace the source on a selected video or audio block.
- **Size limits:** images, SVG and fonts can be up to 25 MB each. Video and audio files can be up to 1 GB each. Video and audio files above 2 MB are split into 8 MB chunks in the browser database, so large files do not slow the studio or crash the browser. Smaller video and audio files stay inline as before.
- **Format check on import:** each video and audio import is tested with a hidden player first. Files the browser cannot play, such as AVI and WMA, are not stored. A playable file outside the recommended list (MP4, WebM and M4V for video; MP3, WAV, OGG, M4A, FLAC and WebM for audio) offers a conversion in the browser. The dialog lists the supported formats and lets you choose another file. The recommended formats play without a `type` attribute on the source, so a strict format hint cannot block a file the browser can read.
- **Conversion:** video converts to WebM or MP4 and audio converts to WebM, OGG, M4A or WAV, whichever the browser supports. Conversion runs in the browser, shows progress and streams small blobs. A running conversion can be cancelled with Cancel or Escape. Where the browser has no recorder for that kind of file, the dialog says so and offers another file or Import anyway. Short audio clips can fall back to WAV when the browser has no recorder.
- **Safari and WebKit video conversion:** without media element capture, the browser converts video by drawing frames to a canvas and recording the canvas stream, with sound mixed through Web Audio and MP4 first. If autoplay is blocked, the picture still converts without sound.
- **Media playback:** video and audio play on the canvas when the block is selected, and chunked media plays in Preview and Review.
- **Photos:** large photos are resized to 1600 pixels and converted to WebP before they enter the library. Each uploaded PNG, JPEG or WebP photo keeps two or three smaller copies for responsive use. Paste an image from the clipboard to add it to the canvas.
- **Shared asset library:** used by every website in this browser. It shows file size, media type, use count across all websites and components, an unused filter and delete. **Save to Assets** on any picture or media block copies its pictures into the library, including template pictures and pasted images. The dashboard lists the shared asset library with a preview, the media type and the number of websites that use each file, and every card has Rename and Delete. Renaming or deleting a library file does not change copies already placed on a website.
- **Page media list:** a media list for the current page with alt text editing and image replacement.
- **Responsive image sets:** folder, separate file and ZIP exports write uploaded photos into an `images/` folder at up to four widths and add `srcset` and `sizes`, so a phone picks a smaller copy. The single website file export keeps one inline copy. Images at a web address stay at that address.

## Imports and exports

- **Project import:** import project JSON, older and wrapped project files, templates, lists of blocks, whole HTML websites and `.zip` backups from the menu, the Page tab, the start screen, the command palette or a drop. Every page and block is checked, unknown block types become imported HTML, and a report says what was kept, changed or ignored. For accepted shapes, options and steps, see [USAGE.md](USAGE.md#importing-work).
- **HTML import:** each file becomes a page, with one editable block per element by default, internal links rewritten, page styles collected and scoped, and scripts off unless you tick Keep scripts.
- **Exports:** four formats (ZIP package, website file, project file and separate files), with a size report and a preview of the files to write. For options, ZIP contents, progress and Cancel, and hosting, see [PUBLISHING.md](PUBLISHING.md#export-formats).
- **Code builder exports:** one HTML file with CSS and JS inlined, or a ZIP of every virtual file.

## Publishing studio

Open **Publishing** from the top bar. It brings six workflows together:

- **Overview:** page, block, post and form counts, recent writing and a list of what needs attention.
- **Journal:** write posts with title, address, date, author, tags, excerpt, cover image and body, reading time, live preview, live and draft states, publish and unpublish, delete, a journal title and intro, a blog rebuild that makes the index and article pages, and an RSS feed.
- **Storefront:** currency (GBP, USD, EUR, CAD, AUD), checkout address, shipping and returns notes, product schema, a product table, CSV import and export, a product grid and a JSON download.
- **Form endpoints:** endpoint, method, submit label, success message, subject line, return address, required fields and a hidden bot trap for every form, with named fields and a state badge.
- **Site search:** a local search block, a search index download and the list of indexed pages, with no service and no tracking.
- **Audit:** SEO, accessibility, link, form and performance checks, a content inventory table, and a Markdown or JSON download.
- **Handoff:** a publishing kit ZIP, a read only site file, handoff notes, a 1200 by 630 social card, starter Privacy, Terms and Accessibility pages, and `rss.xml`, `sitemap.xml`, `_redirects` and `_headers`.

Everything is local. Checkout hands off to the payment link you configure, and the studio does not collect card details or run a payment server. If you turn on your own backend in Studio settings, checkout sends the cart items, quantities, prices and total to `POST /checkout` at the backend address you enter, and the address is written only into pages with purchase elements. WebForge and XPDevs never receive those cart details or payments.

### Forms and checkout

Form blocks validate names, email addresses and required fields before they send. Without an endpoint they show a clear local only message. With an endpoint they submit in the normal browser way, so any form service that accepts a POST works. No form data is stored in the studio.

## Studio tools and actions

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
- **Deployment assistant:** GitHub Pages, Netlify, Cloudflare Pages, Vercel and any static host, with a domain field, a readiness checklist, numbered steps, the right config files in the ZIP, copy checklist and download deployment ZIP (see [PUBLISHING.md](PUBLISHING.md#deployment-assistant)).

### Studio actions

Press Alt P, use the Actions button in the stage bar or search the command palette. The panel groups **191 actions** into 12 categories. Search all 191 actions and read the report each one returns. Every action edits the project in this browser; nothing is sent anywhere.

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

## Storage, history and recovery

For storage limits, save behaviour, warnings, backups and browser support, see [STORAGE_AND_PRIVACY.md](STORAGE_AND_PRIVACY.md). This section lists the features themselves.

- **Browser storage:** websites, pages, blocks, components, shared assets, My Templates and named versions are saved in IndexedDB in this browser, with a local storage fallback if the database is blocked.
- **Website Trash:** Delete website moves a website to Trash. The Trash button shows a count, with the deletion time, Restore, Delete forever and Empty trash.
- **Deleted pages:** deleting a page moves it to Deleted pages in the Pages panel, with Restore and Delete forever.
- **Backups and restore:** the dashboard Backup bar reminds you when a backup is due, and Back up all websites downloads one ZIP with every website, the shared asset library, components and My Templates. Restore file in Settings, Data accepts JSON or ZIP with progress and Cancel. Folder backups write a full library copy to a folder you choose while work changes.
- **Named versions:** keep a restorable copy of a website with a name, save, list, compare, restore and delete, with up to 12 versions kept. Version comparison shows added and removed pages, block counts, titles, descriptions, theme values and metadata.
- **History:** every edit is a restore point in the session history. The History tab in the right panel lists each restore point from this session with a short action name, Undo and Redo buttons, and a note that later restore points stay until you make a new edit. The Page tab keeps its shorter History list.
- **View memory:** each website reopens with its own zoom, screen, open panels, grid and snap toggles and scroll position. A new website starts with the normal defaults.
- **Storage guard:** storage warnings, a free space check before large imports, a save failure banner and a two tab warning when the same website is open in another studio tab.
- **Reports and checks:** project statistics, session activity, storage report and an autosave pause.
- **Project file, import and reset:** project file backup, import and reset this page.
- **Factory reset:** Settings, Data has a Factory reset button. A centred confirmation dialog explains that it clears every saved website, all saved media such as images, video and audio, components, recent elements, settings and offline caches. Confirm with Yes, I am sure to clear everything and return to the home page as a new user.

## Language and accessibility

### Interface language

- **Studio language setting:** choose the language of the WebForge Studio interface in Settings, Language or on the welcome screen. Labels, dialogs, menus, buttons, placeholders, tooltips, banners and dashboard controls switch at once, including panels opened later. Block names are translated too; a few names that match English words, such as Section, Image and Avatar, stay the same. The dashboard uses the same language setting.
- **27 interface languages:** British English is the default, American English is the second English option, and 25 other major languages are included: French, Spanish, German, Italian, Portuguese, Dutch, Swedish, Norwegian Bokmål, Danish, Finnish, Polish, Russian, Ukrainian, Turkish, Arabic, Hebrew, Hindi, Indonesian, Vietnamese, Thai, Chinese Simplified, Chinese Traditional, Japanese, Korean (South Korea) and Korean (North Korea).
- **Direction and language tags:** Arabic and Hebrew switch the interface to right to left. The studio sets the `html lang` and `dir` attributes to match.
- **Complete translation:** the Trash, backup, ZIP progress, view memory, tab warning and storage guard strings, and the dashboard controls, are translated in all 27 languages. The block count wording in French, Spanish and Vietnamese is fixed.
- **Site language follows the studio language by default:** a new website starts in the language chosen for WebForge. A different site language can still be set for a website or a page, and changing the studio language later leaves a site language chosen by hand alone.
- **Canvas and code stay unchanged:** interface translation never changes the text written on the canvas, in the code builder, in page names or in previews.
- **Public site language:** the studio language choice applies to the home page, dashboard, template store, guide, code guide, changelog, legal pages, site map and 404 page. Each page has a small language dropdown on desktop and mobile and shows the current code such as EN-GB. With no saved choice, the browser language picks the default, and English browsers get EN-GB.
- **No toast notifications:** the messages that used to appear at the bottom middle of the screen after actions such as adding an image are removed. The save note under the save icon and the status bar still show the current state.

### Site check and accessibility

- **Site check:** an audit score ring that updates as you edit, Run checks, fix titles in one action and a list of results.
- **What it checks:** missing titles and descriptions, heading order, alt text, links, forms and page weight.
- **Image weight warnings:** in the Weight tab and the Site audit, choose a size limit in KB, see every image above it with its size, and click Resize to compress the image again and scale it below the limit.
- **Accessibility tools:** Studio actions include an image description audit, text contrast audit, heading order audit, link name audit, form label audit, page language check, skip link, visible focus styles, landmark report, table header audit, reduced motion and reading order report. Alt text can be edited in the Content panel and in the page media list.

## Updates and offline use

- **Update check:** on load, every six hours, when the tab returns after six hours, when the connection returns and from the Check for updates button.
- **Update available chip:** shows the latest version, build, changelog, a diagnostics copy and Reload and update.
- **Service worker:** caches the studio, maps clean addresses, serves a custom offline page and supports skip waiting updates. For the update check, the update chip and the service worker update flow, see [RELEASING.md](RELEASING.md).
- **Install as an app:** from the top bar when the browser offers it, with an installable app manifest, theme colour, security headers and home screen icons for iOS and Android, including a maskable icon.
- **Local file mode:** a local file mode message when the studio runs from a folder.
- **Changelog:** read what shipped in the current build at `changelog`.

For release steps, see [RELEASING.md](RELEASING.md).
