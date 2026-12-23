/* WebForge Studio cloud backup: public configuration.
   The client IDs below are not secrets. A browser can never keep a secret,
   so this app never uses one. Each provider protects its client with its
   list of allowed website addresses.
   Google needs an OAuth client ID with the Google Drive API enabled.
   Microsoft needs an OAuth client ID with the redirect address
   https://<your site>/cloud-callback.html added as a single-page application.
   If you fork this repository, make your own client IDs and put them here.
   See CLOUD.md for the steps. */
window.WF_CLOUD = {
  googleClientId: '243159738325-feq9jnd1sulm3tdpq7nq1b2vtoltu6r3.apps.googleusercontent.com',
  scope: 'https://www.googleapis.com/auth/drive.file',
  microsoftClientId: '',
  microsoftTenant: 'common',
  microsoftScope: 'offline_access Files.ReadWrite',
  folder: 'WebForge'
};
