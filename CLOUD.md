# Cloud copy (experimental)

WebForge Studio can keep a copy of your websites in your own Google Drive.
It is **off by default**. The studio stays local-first and keeps working with
no network.

This is an early test. Keep an exported project file for work that matters.

## What it does

- One folder named `WebForge` in the user's Google Drive.
- One JSON file per website, plus `webforge-manifest.json`.
- A save uploads only the website that changed, after a short pause.
- **Sync now** pulls newer copies from Drive, then sends local changes.
- A website deleted here is deleted in Drive.
- If two devices changed the same website, the newer copy wins and the local
  copy is kept as `Name (this device)`.
- **Turn off** stops the sync and revokes the Google token. The files stay in
  Drive.

## What it does not do

- It does not encrypt the files. Google can read them, like the rest of Drive.
- It is not a WebForge account. There is no WebForge server and no database.
- Google sign-in lasts about one hour. After that the user presses
  **Reconnect**. A static site cannot keep a refresh token.
- One website over 5 MB is skipped. Export that website as a file instead.

## Browser support

The Google sign-in and the Drive API work in every modern browser.
The optional folder backup is separate and still needs Chrome or Edge.

## Set up the Google client

The app uses a public OAuth **client ID**. It never uses a client secret.

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and pick
   the project that owns the client ID.
2. **APIs and Services, Library**: enable **Google Drive API**.
3. **APIs and Services, OAuth consent screen**: add the scope
   `https://www.googleapis.com/auth/drive.file`.
   `drive.file` is a non-sensitive scope, so it does not need a security
   review. The app only sees files it created.
4. **APIs and Services, Credentials**: open the OAuth client ID of type
   **Web application** and add every address the studio runs on to
   **Authorised JavaScript origins**, for example:
   - `https://xpdevs.github.io`
   - `http://localhost:3000` (for local testing)
5. Put the client ID in `js/wf-cloud-config.js`.

The default value in this repository is the XPDevs client from Genesis-AI.
It only works on the addresses that Google lists for that client.

## Where does the client secret go?

**Nowhere. It must not go in the repository.**

A secret in a static site is public. Anyone can open the file or the network
tab and read it. This flow does not need one:

- The Google Identity Services token flow sends only the client ID.
- Microsoft's single-page flow uses PKCE, which is a one-time proof, not a
  stored secret.

The client ID is not a secret. It is safe to commit. The protection is the
list of authorised addresses in the Google Cloud project. A fork on another
domain cannot use your client ID, because Google checks the address.

If a provider ever forces a secret, do not ship it. Put a small server in
front and keep the secret there.

## Forks

The GPL covers the code. The client ID is configuration, not copyright.

1. Make your own Google Cloud project and client ID.
2. Replace the value in `js/wf-cloud-config.js`.
3. Add your own address to the authorised origins.

Do not use the WebForge or XPDevs name and logo in a way that suggests XPDevs
made your build. That rule is already in the README.

## Files

| File | Purpose |
| --- | --- |
| `js/wf-cloud-config.js` | Public client ID, scope and folder name |
| `js/studio-cloud.js` | Sign-in, Drive API, merge, sync and the popup |
| `CLOUD.md` | This guide |

## Limits

- Google Drive storage counts against the user's own quota (15 GB free for
  most accounts).
- A project file is limited to about 5 MB by the simple upload path.
- Google may change its API or its consent rules. Keep the folder backup and
  the project file export as the no-cloud path.
