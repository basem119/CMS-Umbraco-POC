// Production configuration (used by `ng build`).
// Placeholder values: replace with the public URL of the production Umbraco instance.
// Only public, non-secret values belong here: this file is shipped to the browser.
export const environment = {
  production: true,
  umbraco: {
    apiBaseUrl: 'https://cms.example.com/umbraco/delivery/api/v2',
    mediaBaseUrl: 'https://cms.example.com',
    /** Umbraco Backoffice (linked from the header for the demo). */
    backofficeUrl: 'https://cms.example.com/umbraco',
  },
};
