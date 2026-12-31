# Storage, privacy and limits

Where WebForge Studio keeps your work, what it never sends anywhere, the limits you should know about, and how recovery works. For the full legal text, see the [Privacy Policy](../privacy.html) and the [Terms of Service](../terms.html).

## Storage and privacy at a glance

| Question | Answer |
| --- | --- |
| **Where are projects saved?** | IndexedDB in this browser. The studio falls back to local storage if the database is blocked. |
| **Is anything uploaded?** | No. There is no WebForge application server, database or account. |
| **Do I need an account?** | No. |
| **Is there analytics or tracking?** | No analytics, advertising, session recording or tracking pixels. |
| **What leaves the browser?** | Links you follow, content or endpoints you add yourself, and your own backend if you turn it on. See [Privacy summary](#privacy-summary). |
| **What happens to form data?** | It posts only to the endpoint you configure. The studio does not store it. |
| **What happens to checkout?** | It hands off to the payment link you provide, or to your own backend if you turn it on. See [Privacy summary](#privacy-summary). |
| **What happens to deleted work?** | It goes to Trash or Deleted pages and can be restored. See [Trash and deleted pages](#trash-and-deleted-pages). |
| **What if storage is full?** | The studio warns before space runs out and shows a banner if a save fails. See [Storage warnings and saving](#storage-warnings-and-saving). |
| **What if the same website is open in two tabs?** | Both tabs show a warning to close one tab. See [Storage warnings and saving](#storage-warnings-and-saving). |

## Honest limits

- This is a manual builder, not a hosted platform.
- There is no server side rendering, built in payment processing or user accounts. Responsive image sets apply to uploaded photos in folder and ZIP exports. The single website file keeps one inline copy, and images at a web address stay as they are.
- Store checkout hands off to a payment link you provide, or to your own backend when you turn it on.
- A page whose content is drawn by JavaScript at runtime cannot be imported as editable blocks until it is exported as rendered HTML.
- Clean URLs need a host that rewrites requests, or the included fallback router. A plain `file://` folder keeps `.html` links.
- Static hosting cannot provide real form inboxes, live inventory or real time booking availability without a third party service.
- Trash and Deleted pages are stored in this browser. A backup ZIP or a project file is the only copy that survives clearing browser data.

## Browser support

| Browser | Editor and dashboard | Folder backup | Install |
| --- | --- | --- | --- |
| Chrome and Edge | Tested in Chromium | Yes, the File System Access API | Install prompt |
| Firefox | Tested in Firefox | Download a backup file | Browser menu |
| Safari | Tested in WebKit | Download a backup file | Add to Home Screen |

Every automated test runs in Chromium, Firefox and WebKit. Chromium is the engine inside Chrome and Edge. WebKit is the engine inside Safari.

- The studio checks for the folder picker and shows the download path when it is missing.
- Project storage falls back to local storage when IndexedDB is blocked.
- The interface keeps `-webkit-` prefixes for backdrop blur and guards the install prompt, so an older browser loses polish, not data.
- Video conversion uses the browser's own recorder. Safari and other WebKit browsers without media element capture convert video by drawing frames to a canvas and recording the sound through Web Audio, with MP4 first; if the browser blocks autoplay, the picture still converts without sound.

## Trash and deleted pages

- **Website Trash:** Delete website moves a website to Trash instead of removing it. The Trash button shows the count, with a list of deleted websites and the deletion time. Restore puts a website back with its number and pages. Delete forever and Empty trash remove websites for good.
- **Deleted pages:** Delete on a page moves it to Deleted pages in the Pages panel. Up to 30 deleted pages are kept for each website, with Restore and Delete forever. Links to a deleted page address reset to `#/`, and the last remaining page cannot be deleted.
- **Storage:** Trash and Deleted pages are stored in this browser only. Export a project file, a backup ZIP or a project ZIP regularly if the work matters.

## Storage warnings and saving

- **Usage estimate:** the storage guard reads the browser's storage estimate to drive its warnings, and the Storage report action shows project size, space used and space available.
- **Thresholds:** the studio and the dashboard warn when browser storage reaches 80% or under 25 MB free, and warn more strongly at 95% or under 5 MB free.
- **Save failures:** a save that does not finish shows a clear banner in the studio.
- **Space checks:** uploads, drops and imports over 512 KB check free space first and stop with a clear message when there is not enough. The browser is also asked to protect storage, so it keeps the library when disk space gets low.
- **Two tab warning:** when the same website is open in two studio tabs, both tabs show a warning to close one tab, so older work does not overwrite newer work.
- **What a save writes:** a save writes only the website that changed, and the browser database reconnects by itself after another tab closes it. A direct save flushes a pending save first, so deep links and dashboard counts read the latest draft.
- **Local draft copy:** the local draft copy is optional. A project too large for local storage saves straight to the browser database, and a database error retries on the next save instead of falling back for the rest of the session.
- **Retries:** component and asset writes retry three times. If the database still fails, the studio stops retrying and shows one warning that asks you to export the project.

## Backups and restore

- **Backup reminder:** the dashboard has a Backup bar. It reminds you when you have never backed up or your last backup is over 7 days old. Back up all websites downloads one ZIP named `webforge-backup-YYYY-MM-DD.zip` with `webforge-backup.json`, `README.txt` and one `websites/NN-name.forge.json` file for each website, plus components, shared assets and My Templates. The bar then shows when the last backup was made.
- **Restore file:** Restore file in Settings, Data accepts a backup as JSON or ZIP, reads ZIP files with progress and Cancel, and restores websites, assets, components and My Templates. Restored websites and My Templates keep the newer copy; restored assets and components replace matching local copies.
- **Folder backups:** choose a folder once and the studio writes a full library copy there while work changes. Restore a backup file to merge its websites and assets back. Folder backup needs the File System Access API, which Chromium browsers provide. Firefox and Safari download a backup file instead.

Undo history survives a reload for seven days. Trash, Deleted pages, named versions and undo history stay in this browser only.

## Privacy summary

- There is no WebForge account, sign in or user profile. There is no analytics, advertising, session recording or tracking pixel.
- Your websites stay in this browser unless you export them or send them to an address you choose.
- There is no WebForge application server that receives your projects. The only personal data XPDevs receives is what you choose to send, for example in a support email.
- **Support email:** the support mailbox is provided by Google (Gmail), so Google processes the message as the email provider under its own privacy policy. The current address is `xpdevs.github.io.com@gmail.com`.
- **What leaves the browser:** links you follow; content or endpoints you add yourself; forms that post to the endpoint you configure; and checkout, which either opens the payment link you provide or, when you turn on your own backend, sends cart items, quantities, prices and total to the backend address you enter. WebForge and XPDevs do not receive those submissions, cart details or payments.
- **Your own backend:** the optional backend address and switch are saved in this browser. Nothing is sent to it unless you turn it on and a feature calls it.
- **Sample media:** some templates and blocks carry sample pictures from picsum.photos and i.pravatar.cc, a sample video from w3schools.com, and the embed block starts with a YouTube example. Those services receive a request when the store, the canvas, a preview or an exported page shows the sample. Replace the sample with your own media before you publish.
- **Fonts:** bundled fonts are served from this site. Uploaded fonts stay in this browser database and are never sent anywhere. No request goes to a Google font service, in the studio, in Review mode or on the public pages. Exported pages carry the used font files as data or in the `fonts/` folder, so a downloaded or published site also loads no remote font.
- **Hosting logs:** the public copy at `xpdevs.github.io/WebForge` is hosted by GitHub Pages. GitHub may keep standard server logs such as IP address, browser details and the file requested for security and operation. GitHub Pages does not give XPDevs access to those logs, and XPDevs keeps no separate access log.
- **Updates:** the studio checks `updates.json` from the same site. Opening from `file://` reports local mode instead of trying to fetch.
- **Your rights:** UK data protection law gives you the right to ask for a copy of your data, to correct it, to delete it, to restrict how it is used, and to object to processing based on legitimate interests. You can complain to the Information Commissioner's Office (ICO) at [ico.org.uk/make-a-complaint](https://ico.org.uk/make-a-complaint/). The full details, including response times, are in the [Privacy Policy](../privacy.html).

The [Privacy Policy](../privacy.html) and [Terms of Service](../terms.html) were updated on 29 December 2026 for version 3.13.0. They cover Trash and Deleted pages limits, browser storage, the optional user backend, sample media hosts, support email handling, UK data protection rights, GPL v3 primacy and user built shops.
