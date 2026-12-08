// Development configuration (used by `ng serve`).
// Only public, non-secret values belong here: this file is shipped to the browser.
export const environment = {
  production: false,
  umbraco: {
    /** Umbraco Content Delivery API v2 base URL. */
    apiBaseUrl: 'http://localhost:5000/umbraco/delivery/api/v2',
    /** Origin that relative media URLs (e.g. "/media/abc/image.jpg") are resolved against. */
    mediaBaseUrl: 'http://localhost:5000',
    /** Umbraco Backoffice. HTTPS: Umbraco's backoffice login (OpenIddict) rejects plain HTTP. */
    backofficeUrl: 'https://localhost:5001/umbraco',
  },
};
