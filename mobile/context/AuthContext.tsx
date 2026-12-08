import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/config';
import {
  AuthResponse,
  Session,
  SessionUser,
  clearSession,
  fromAuthResponse,
  loadSession,
  saveSession,
  subscribe,
} from '../lib/session';

type User = SessionUser | null;

type AuthContextType = {
  user: User;
  token: string | null;
  /** null while unknown (logged out, or still asking the server) */
  isOwner: boolean | null;
  username: string | null;
  isLoading: boolean;
  login: (auth: AuthResponse) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isOwner: null,
  username: null,
  isLoading: true,
  login: async () => {},
  logout: async () => {},
});

type Role = { userId: string; isOwner: boolean; username: string | null };
const roleKey = (userId: string) => `role:${userId}`;

// React view of lib/session. Token refreshes made by the API client or the
// socket flow through here, so `token` always holds the current one.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [role, setRole] = useState<Role | null>(null);

  useEffect(() => {
    const unsubscribe = subscribe(setSession);
    loadSession().finally(() => setSessionLoaded(true));
    return unsubscribe;
  }, []);

  // Owner vs client decides which tabs and screens are shown. Cached per
  // user so the right UI still appears when the app opens offline.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const cached = await AsyncStorage.getItem(roleKey(userId)).catch(() => null);
      if (cached && !cancelled) setRole(JSON.parse(cached));
      try {
        const res = await api.get<{ isOwner: boolean; username: string | null }>('/api/auth/me');
        const next = { userId, isOwner: res.data.isOwner, username: res.data.username };
        if (cancelled) return;
        setRole(next);
        AsyncStorage.setItem(roleKey(userId), JSON.stringify(next)).catch(() => {});
      } catch {
        // Offline with nothing cached: fall back to the client view, which
        // only shows public content. It corrects itself on the next launch.
        if (!cached && !cancelled) setRole({ userId, isOwner: false, username: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function login(auth: AuthResponse) {
    await saveSession(fromAuthResponse(auth));
  }

  async function logout() {
    await clearSession();
  }

  // A role fetched for a previous user never applies to the current one.
  const activeRole = role && role.userId === userId ? role : null;
  const isLoading = !sessionLoaded || (!!session && activeRole === null);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        token: session?.accessToken ?? null,
        isOwner: activeRole?.isOwner ?? null,
        username: activeRole?.username ?? null,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
