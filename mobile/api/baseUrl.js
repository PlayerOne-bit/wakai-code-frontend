// api/baseUrl.js — kept separate so lib/session can use it without
// importing the axios instance (which itself depends on lib/session).
//
// Which backend the app talks to:
//   - EXPO_PUBLIC_API_URL if set — for local development put
//     EXPO_PUBLIC_API_URL=http://<your PC's Wi-Fi IP>:5000 in mobile/.env.local
//     (run `ipconfig` for the IP) and restart `npx expo start`.
//   - otherwise the deployed API at https://api.wakaione.com.
export const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://api.wakaione.com').replace(/\/$/, '');
