# Cloud backup (experimental)

WebForge Studio can save copies of your websites to a folder named `WebForge`
in your own OneDrive or Google Drive. You choose Microsoft or Google sign-in.
It is **off by default**. The studio stays local-first and keeps working with
no network. WebForge has no server and keeps no copy.

This is an early test. Keep an exported project file for work that matters.

## What it does

- One folder named `WebForge` in the user's own OneDrive or Google Drive.
- Dated JSON backup files (`webforge-backup-YYYY-MM-DD-HHMMSS-mmm.json`). Each
  file holds every website, saved media and component, in the same format as
  the local folder backup.
- Turning cloud backup on signs the user in with Microsoft or Google, creates
  or finds the `WebForge` folder, and writes a first backup.
- While cloud backup is on, saves trigger a backup after a short pause. The
  studio waits at least 5 minutes between automatic backups. **Back up now**
  writes one at once.
- **Restore latest** reads the newest backup in the folder, asks first, then
  adds its websites and media. Existing work stays unless the backup is newer.
  The page reloads after the restore.
- **Turn off** stops backups, forgets the sign-in token and revokes a Google
  token. The files already in the drive stay there.

## What it does not do

- It does not encrypt the files. Microsoft or Google can read them, like the
  rest of the drive.
- It is not a WebForge account. There is no WebForge server and no database.
- It never sends anything before the user turns cloud backup on and signs in.
- The sign-in token, and a Microsoft refresh token, stay in session storage for
  this browser tab. They are cleared when cloud backup is turned off or the tab
  closes.
- Microsoft access tokens refresh silently with the refresh token. Google
  sign-in lasts about one hour; after that the user presses **Back up now** to
  sign in again.

## Browser support

Both sign-in flows load only after a click. Google uses the Google Identity
Services token flow with the `drive.file` scope; the app only sees files it
created. Microsoft uses the OAuth 2.0 authorisation code flow with PKCE and the
`offline_access Files.ReadWrite` scopes in a popup window. Microsoft sign-in
needs a secure page (`https` or `localhost`) because PKCE uses Web Crypto.

## Set up the clients

The app uses public OAuth **client IDs**. It never uses a client secret.

### Google

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and pick
   the project that owns the client ID.
2. **APIs and Services, Library**: enable **Google Drive API**.
3. **APIs and Services, OAuth consent screen**: add the scope
   `https://www.googleapis.com/auth/drive.file`.
   `drive.file` is a non-sensitive scope, so it does not need a security
   review.
4. **APIs and Services, Credentials**: open the OAuth client ID of type
   **Web application** and add every address the studio runs on to
   **Authorised JavaScript origins**, for example:
   - `https://xpdevs.github.io`
   - `http://localhost:3000` (for local testing)
5. Put the client ID in `googleClientId` in `js/wf-cloud-config.js`.

### Microsoft

1. Open the [Azure portal](https://portal.azure.com/) and go to **App
   registrations**, then **New registration**.
2. Add a **Single-page application** platform with the redirect address
   `https://<your site>/cloud-callback.html`. Add one for every address the
   studio runs on, for example `http://localhost:3000/cloud-callback.html`.
   The single-page application platform lets the browser exchange the code at
   the token endpoint. A web platform redirect does not allow it.
3. Under **API permissions**, add the delegated Microsoft Graph permissions
   `Files.ReadWrite` and `offline_access`. `Files.ReadWrite` lets the app read
   and write the user's OneDrive; the app only creates and uses the `WebForge`
   folder. `offline_access` lets it refresh an expired access token.
4. Under **Authentication**, do not enable implicit grants. The app uses the
   authorisation code flow with PKCE.
5. Put the application (client) ID in `microsoftClientId` in
   `js/wf-cloud-config.js`. `microsoftTenant` defaults to `common`, which
   accepts personal and work accounts. Change it to a tenant ID to limit
   sign-in to one organisation.

The default Google value in this repository is the XPDevs public client. It
only works on the addresses that Google lists for that client. The Microsoft
client ID is empty until you add one.

## Where does the client secret go?

**Nowhere. It must not go in the repository.**

A secret in a static site is public. Anyone can open the file or the network
tab and read it. These flows do not need one:

- The Google Identity Services token flow sends only the client ID.
- Microsoft's single-page flow uses PKCE, which is a one-time proof, not a
  stored secret.

The client ID is not a secret. It is safe to commit. Each provider protects
its client with the list of allowed addresses. A fork on another domain
cannot use your client ID, because the provider checks the address.

## Files

| File | Purpose |
| --- | --- |
| `js/wf-cloud-config.js` | Public client IDs, scopes and folder name |
| `js/wf-cloud.js` | Sign-in, provider APIs, backup, restore and the settings pane |
| `cloud-callback.html` | Popup callback page for Microsoft sign-in |
| `CLOUD.md` | This guide |

## Limits

- OneDrive and Google Drive storage count against the user's own quota.
- The whole library goes into one JSON file per backup. Large media makes a
  larger file. Both upload paths send large files in parts: Google Drive uses
  a resumable upload session and OneDrive uses an upload session over 4 MB.
- The folder listing reads the newest 100 backups on Google Drive and the
  newest 200 children on OneDrive. **Restore latest** restores the newest
  backup only. Older backups stay in the folder for manual use.
- Providers may change their API or consent rules. Keep the folder backup and
  the project file export as the no-cloud path.
