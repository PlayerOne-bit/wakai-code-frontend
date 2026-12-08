// lib/session.ts — the logged-in session, outside React so the axios
// interceptors and the socket can refresh it too. AuthContext mirrors it.
//
// Supabase access tokens last about an hour. We keep the refresh token and
// trade it for a new pair shortly before expiry (or after a 401). Only a
// rejected refresh token logs the user out; being offline never does.
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../api/baseUrl';

export type SessionUser = { id: string; email: string };

export type Session = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // ms since epoch
  user: SessionUser;
};

// Shape returned by POST /api/auth/login and /api/auth/refresh
export type AuthResponse = {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix seconds
  user: SessionUser;
};

const STORAGE_KEY = 'session';
const LEGACY_KEYS = ['token', 'user', 'expiresAt'];
const REFRESH_MARGIN_MS = 60 * 1000;

let current: Session | null = null;
let inflight: Promise<Session | null> | null = null;
const listeners = new Set<(s: Session | null) => void>();

function emit() {
  listeners.forEach(fn => fn(current));
}

export function subscribe(fn: (s: Session | null) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getSession() {
  return current;
}

export function fromAuthResponse(r: AuthResponse): Session {
  return {
    accessToken: r.access_token,
    refreshToken: r.refresh_token,
    expiresAt: r.expires_at * 1000,
    user: { id: r.user.id, email: r.user.email },
  };
}

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    current = raw ? (JSON.parse(raw) as Session) : null;
    // Sessions saved by older builds had no refresh token and their access
    // token has long expired — drop them and ask for a fresh login.
    await AsyncStorage.multiRemove(LEGACY_KEYS);
  } catch {
    current = null;
  }
  emit();
  return current;
}

export async function saveSession(s: Session) {
  current = s;
  emit();
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s)).catch(() => {});
}

export async function clearSession() {
  current = null;
  emit();
  await AsyncStorage.multiRemove([STORAGE_KEY, ...LEGACY_KEYS]).catch(() => {});
}

// Single-flight: concurrent callers share one refresh request, which matters
// because Supabase rotates refresh tokens (reusing an old one can fail).
export function refreshSession(): Promise<Session | null> {
  if (inflight) return inflight;
  const refreshToken = current?.refreshToken;
  if (!refreshToken) return Promise.resolve(null);

  inflight = (async () => {
    try {
      const res = await axios.post<AuthResponse>(`${BASE_URL}/api/auth/refresh`, {
        refresh_token: refreshToken,
      });
      const next = fromAuthResponse(res.data);
      await saveSession(next);
      return next;
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 400 || status === 401) {
        // Refresh token revoked/expired — the session is really over.
        await clearSession();
        return null;
      }
      // Network trouble: keep the session and let the caller try later.
      throw err;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

// Access token that is valid for at least another minute, refreshing first
// if needed. Returns the current token if a refresh fails for network reasons.
export async function getValidAccessToken(): Promise<string | null> {
  if (!current) return null;
  if (current.expiresAt - Date.now() > REFRESH_MARGIN_MS) return current.accessToken;
  try {
    const s = await refreshSession();
    return s?.accessToken ?? null;
  } catch {
    return current?.accessToken ?? null;
  }
}
