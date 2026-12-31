# Changelog

Release history for WebForge Studio, newest first. The public [changelog page](changelog.html) carries the same releases, and the studio reads the latest entry from `updates.json` when it checks for an update.

## 3.13.0, 29 December 2026

Drag and drop for layers, pages and media files, plus ten quality of life features across the studio and the dashboard.

### Added

- **Drag and drop.** Drag a layer row by its six dot grip to change the stacking order on desktop, or the flow order for one screen on tablet and mobile. Drag a page row in the Pages panel to change the page order. The dragged row dims, a blue drop line shows where it will land, the list scrolls near its edges and Escape cancels. Forward and Backward, and Up and Down for pages, stay for keyboard and touch.
- **Drop media files on the studio.** Image, video or audio files dropped on the desktop canvas each become a new block where they land, rounded to the 8 pixel grid. Several files in one drop stagger by 28 pixels. A drop outside the canvas, or any drop on tablet or mobile, is added at the end of the page. A drop over 512 KB opens the Assets pane so progress and Cancel stay visible. Dropped video and audio files go through the same format check and conversion dialog as uploads. Project, ZIP and HTML files keep their own import paths.
- **Trash for websites and pages.** Delete website moves a website to Trash instead of removing it at once. The Trash button shows a count, and Restore returns a website with its number and pages. Delete forever and Empty trash remove websites for good. Deleting a page moves it to Deleted pages in the Pages panel, where up to 30 deleted pages are kept for each website, with Restore and Delete forever. Links to a deleted page address reset to the home address, and the last remaining page cannot be deleted.
- **Backup reminder and one click backup.** The dashboard Backup bar reminds you when you have never backed up or your last backup is over 7 days old. Back up all websites downloads one ZIP named `webforge-backup-YYYY-MM-DD.zip` with every website, the shared asset library, components and My Templates, then shows the last backup time.
- **Restore from JSON or ZIP.** Restore file in Settings, Data accepts a `.zip` as well as JSON, shows progress with Cancel, and restores websites, assets, components and My Templates. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.
- **Continue card.** The dashboard shows Continue where you left off, with the last website and page you had open and a Continue button. The card hides when that website or page is gone.
- **View memory for each website.** Each website reopens with its own zoom, screen, open panels, grid and snap toggles and scroll position. A new website starts with the normal defaults.
- **Two tab warning.** When the same website is open in two studio tabs, both tabs warn you to close one tab, so older work does not overwrite newer work.
- **Storage guard and save failure banner.** The studio and the dashboard warn at 80% of the browser quota or under 25 MB free, and warn more strongly at 95% or under 5 MB free. Uploads and drops over 512 KB check free space first and stop with a clear message when there is not enough. A save that does not finish shows a banner in the studio.
- **Progress, Cancel and ZIP project import.** A ZIP export over 2 MB or with chunked media shows a Building ZIP dialog with a percent and Cancel, and Escape also cancels without leaving a download. ZIP reading shows progress with Cancel and Escape, and refuses encrypted, ZIP64 and damaged archives with a clear message. Project import accepts a `.zip` with a project or backup inside from the More menu, the Page tab, the start screen, the command palette or a drop on the studio, and a one website backup ZIP opens as a preview.
- **Safari video conversion.** Safari and other WebKit browsers without media element capture convert video by drawing frames to a canvas and recording the canvas stream, with sound mixed through Web Audio and MP4 first. If autoplay is blocked, the picture still converts without sound. Short audio clips can fall back to WAV when the browser has no recorder.

### Changed

- **Faster start and complete translations.** The 180 generated templates load on demand or after about three seconds idle, so the studio starts faster, and saved templates in the template store appear at once. New strings for Trash, backups, ZIP progress, view memory, the tab warning and the storage guard are translated in all 27 languages, including text for dialogs and banners that open later. The block count wording in French, Spanish and Vietnamese is fixed.
- **Offline cache.** The offline cache moves to version 47 for this release.

### Limits

- Trash and Deleted pages are stored in this browser only. Export a project file or a backup ZIP regularly if the work matters.

## 3.12.4, 25 December 2026

A stability and speed release that fixes video and audio playback, checks media formats on import, adds conversion in the browser and tidies a few visual details.

### Added

- **Format check on import.** Every video and audio file is tested for real playback before it enters the library. Unsupported files such as AVI and WMA are not added. A dialog names the file, lists the supported video formats (MP4, WebM and M4V) or audio formats (MP3, WAV, OGG, M4A, FLAC and WebM), and offers Choose another file.
- **Convert in the browser.** Playable files outside the recommended list, such as MOV, MKV and Opus, offer a conversion. Video converts to WebM or MP4 and audio converts to WebM, OGG, M4A or WAV, whichever the browser supports. Progress is shown, the converted file is checked before import, and errors stay in the dialog without crashing the studio. A running conversion has a Cancel button, and Escape also stops it.

### Fixed

- **Video and audio playback.** Media blocks no longer carry a strict format attribute that could block a file the browser can play. Video and audio play in the Preview and Review panels, and the playback controls work once you select the block on the canvas. A clip pauses when you close the preview or switch to Code mode.
- **Visual touch ups.** The Preview and Review bar labels have a stronger contrast and a larger size, the home page shows the correct version, and the asset library explains which formats play.

### Changed

- **Lighter and faster.** Format checks read metadata only, conversion streams small Blobs and the studio pauses canvas media when Preview, Review or Code mode opens. Saved templates in the template store appear at once while links for large media load in the background. The Chromium test keeps the studio JavaScript heap under 20 MB.
- **Offline cache.** The offline cache moves to version 46 for this release.

### Limits

- Where the browser has no recorder for a kind of file, the dialog says so and offers another file or Import anyway. On WebKit, video conversion uses canvas capture with MP4 first; if autoplay is blocked, the picture still converts without sound.

## 3.12.3, 25 December 2026

My Templates, a History panel and chunked video and audio imports up to 1 GB.

### Added

- **My Templates.** Save any website as a template from the Page tab in the studio. Your templates appear in the My Templates section of the dashboard and the template store, ready to preview, use, rename or delete. Start a brand new template from either page, build it like a normal website, then save it.
- **History panel.** The History tab in the right panel lists every restore point from this session with a short action name such as Added a heading or Edited text. Select any restore point to open it, with Undo and Redo beside the list.
- **Video and audio up to 1 GB.** Video and audio files up to 1 GB are stored in 8 MB chunks in the browser database instead of one large text string. Import, place, undo, reload and export large video and audio without crashing the browser.

### Changed

- **Media in exports.** ZIP exports write the real media files into a `media/` folder, and single file exports inline media up to 24 MB.
- **Offline cache.** The offline cache moves to version 45 for this release.

## 3.12.0, 25 December 2026

Full editing at each screen size, with per screen styles, dragging to reorder and side handles to resize on the tablet and mobile canvases.

### Added

- **Full editing at each screen size.** Switch to Tablet or Mobile and select a block. The Style tab now edits that screen only: typography, colour, background, spacing, borders, corners, shadow, effects and layout. Desktop stays untouched. Text and media changes still apply to every screen.
- **Drag and resize on each screen.** Drag a block up or down on the tablet or mobile canvas to reorder it. Drag either side handle to set its width as a percentage. The Left and Right arrow keys resize by one percent, or ten percent with Shift. Up and Down move the block in the order.
- **Larger responsive panel.** The Responsive panel also edits font weight, text colour, background and corner radius, next to width, order, font size, spacing, padding, alignment, visibility and custom CSS.

### Fixed

- **Cleaner breakpoints and saving.** Tablet overrides apply from 641 to 1024 pixels, so they no longer leak into the phone layout. The canvas and the exported CSS use the same declarations. Device rules keep every style field in saved projects, imports and exports, including switching a style off for one screen.

### Changed

- **Offline cache.** The offline cache moves to version 44 for this release.

## 3.11.0, 22 December 2026

An interface language setting, site language defaults, public page language controls, a shared media library and a full factory reset.

### Added

- **Studio language setting.** Choose the language of the WebForge interface in Settings, Language or on the welcome screen. British English is the default, American English is the second English option, and 25 other major languages are included: French, Spanish, German, Italian, Portuguese, Dutch, Swedish, Norwegian Bokmål, Danish, Finnish, Polish, Russian, Ukrainian, Turkish, Arabic, Hebrew, Hindi, Indonesian, Vietnamese, Thai, Chinese Simplified, Chinese Traditional, Japanese, Korean (South Korea) and Korean (North Korea). Arabic and Hebrew switch the interface to right to left.
- **Site language follows the studio language by default.** A new website starts in the language you choose for WebForge. You can still give a website a different language, and changing the studio language later leaves a site language you set yourself alone. The site language sets the `html lang` value in every export.
- **Complete interface translation.** Block names, categories, menus, dialogs, labels, buttons, placeholders, tooltips, status text, audit checks and dashboard counts update when the studio language changes, including panels that open later. Choosing a supported site language in Settings, Language or in the Page tab also switches the WebForge interface and element names to that language. Canvas text, page names, code editors and previews stay exactly as written.
- **Language follows every public page.** The studio language choice applies to the home page, dashboard, template store, guide, code guide, changelog, legal pages, site map and 404 page. Each page has a small language dropdown in the top area on desktop and mobile, and shows the current code such as EN-GB. With no saved choice, the browser language picks the default, and English browsers get EN-GB.
- **Code tab edits the visual site.** Opening Code mode on a visual project shows the HTML files for your pages plus `styles.css` and `script.js`. Edits to page text return to the visual blocks, and CSS and script edits apply to visual previews and exports.
- **Shared media library.** Upload video and audio files next to images and fonts in the studio Assets tab, and insert or replace them on matching video and audio blocks. The dashboard library shows the media type and offers Rename and Delete on every file.
- **Factory reset.** Settings, Data has a Factory reset button. A centred dialog asks for confirmation and lists what it clears. On confirmation it removes saved websites, all saved media such as images, video and audio, components, recent elements, settings and offline caches, then returns to the home page as a new user.

### Changed

- **Toast notifications removed.** The small messages at the bottom middle of the screen after actions such as adding an image or saving are gone.
- **Stability and speed.** Interface language updates are batched into one animation frame and skip canvas content and previews, so edits stay smooth. The full automated suite passes on Chromium, Firefox and WebKit.

### Limits

- Images, SVG and fonts can be up to 25 MB each. Video and audio files can be up to 100 MB each in this release.

## 3.10.0, 15 December 2026

A full manual code builder and a code guide with 19 chapters. Everything from 3.9 stays.

### Added

- **Manual code builder.** Switch between Visual and Code from the top bar, or open the code builder at `studio?mode=code`. Write HTML, CSS and JavaScript in virtual files with syntax colour, line numbers, Tab indentation and a live preview that inlines your local files.
- **Virtual files, layouts and export.** Add, rename and delete files and folders. Choose Split, Code, Preview or Full screen, test Desktop, Tablet and Mobile widths, export one HTML file with the styles and scripts inline, or download a ZIP of every file.
- **Code guide.** A new guide with 19 chapters teaches HTML, CSS and JavaScript in depth, from how the web works to publishing, with examples, callouts, search and a full reference.
- **Editor additions.** The editor keeps responsive image sets, warns about heavy images, shows preview errors in the code builder and offers a compact editing view on a phone.

## 3.9.0, 15 December 2026

Tables get a full builder, right click reaches every action and exported code is smaller.

### Added

- **Table builder.** Build tables with spreadsheet paste, row and column controls, header options and clean export.
- **Full right click menu.** Block and canvas actions are in one menu on right click.

### Changed

- **Cleaner exports.** Less markup and fewer inline styles in exported pages.

### Fixed

- **Library stability.** Capped retry counts when a component or template library entry fails to load.

## 3.8.0, 15 December 2026

Tables become editable, the component and asset libraries get an upgrade and saving is more robust.

### Added

- **Editable tables.** Change cells, rows and columns directly in the studio.
- **Library upgrade.** More component and asset choices in the insert panel.

### Fixed

- **Saving.** Extra checks and recovery steps around local saves.

## 3.7.0, 15 December 2026

Template media becomes a choice and blocks stay inside the page.

### Added

- **Template media option.** Choose how a template brings in its pictures and media.
- **Blocks stay inside the page.** Placement and dragging keep blocks within the page bounds.
- **Equal space spacers.** Spacer blocks share the space between blocks evenly.

## Earlier builds

Earlier builds added the template store, the block editor, responsive controls, pages with numbered links and the local website dashboard. The full list of changes is in the commit history on [GitHub](https://github.com/XPDevs/WebForge/commits/main).
