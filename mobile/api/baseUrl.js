// api/baseUrl.js — kept separate so lib/session can use it without
// importing the axios instance (which itself depends on lib/session).
//
// Which backend the app talks to:
//   - EXPO_PUBLIC_API_URL if set (e.g. https://api.wakaione.com for the
//     deployed API — put it in mobile/.env or the EAS build env)
//   - otherwise your PC on Wi-Fi for local development. That IP can change
//     when the router restarts (run `ipconfig`); if the app says
//     "Login failed", check it first.
export const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.207:5000').replace(/\/$/, '');
