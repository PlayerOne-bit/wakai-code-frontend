// app.config.js — extends app.json with values that can't live in git.
//
// Android push needs Firebase's google-services.json. It's git-ignored, so:
//   - on EAS cloud builds it comes from the GOOGLE_SERVICES_JSON file
//     environment variable (`eas env:create --type file ...`, see PUSH_SETUP.md)
//   - locally it's picked up from ./google-services.json if present
//   - before Firebase is set up, it's simply left out (the app still builds)
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const localFile = path.join(__dirname, 'google-services.json');
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(localFile) ? './google-services.json' : undefined);

  return {
    ...config,
    // The desktop (Electron) build exports a single-page app; see
    // wakai-one-desktop/scripts/build-web.cjs. Normal builds keep app.json's value.
    web: {
      ...config.web,
      ...(process.env.EXPO_WEB_OUTPUT ? { output: process.env.EXPO_WEB_OUTPUT } : {}),
    },
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  };
};
