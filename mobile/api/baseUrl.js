// api/baseUrl.js — kept separate so lib/session can use it without
// importing the axios instance (which itself depends on lib/session).
// Your PC's Wi-Fi IPv4 address (run `ipconfig`). It can change when the
// router restarts — if the app says "Login failed", check this first.
export const BASE_URL = 'http://192.168.1.207:5000';
