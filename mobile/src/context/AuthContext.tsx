import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api, setToken, setUnauthorizedHandler } from '../lib/api';
import { clearSession, loadSession, saveSession, saveUser } from '../lib/session';
import { cancelAllReminders } from '../lib/notifications';
import type { AuthResponse, User } from '../types';

interface AuthState {
  user: User | null; loading: boolean; expired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null); // unix seconds
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  const endSession = useCallback(async (wasExpired: boolean) => {
    setToken(null);
    setExpiresAt(null);
    setUser(null);
    setExpired(wasExpired);
    await clearSession().catch(() => {});
    await cancelAllReminders().catch(() => {}); // don't leave one user's reminders on a shared phone
  }, []);

  const startSession = useCallback(async (r: AuthResponse) => {
    setToken(r.access_token);
    await saveSession({ token: r.access_token, expiresAt: r.expires_at, user: r.user });
    setExpiresAt(r.expires_at);
    setExpired(false);
    setUser(r.user);
  }, []);

  // 1) Restore a saved session at app start (dropping it if already expired)
  useEffect(() => {
    (async () => {
      const s = await loadSession();
      if (s && s.expiresAt * 1000 > Date.now()) {
        setToken(s.token); setExpiresAt(s.expiresAt); setUser(s.user);
      } else if (s) {
        await clearSession();
        setExpired(true);
      }
    })().catch(() => {}).finally(() => setLoading(false));
  }, []);

  // 2) Auto-logout: a timer for the exact expiry moment...
  useEffect(() => {
    if (!user || !expiresAt) return;
    const ms = expiresAt * 1000 - Date.now();
    if (ms <= 0) { void endSession(true); return; }
    const t = setTimeout(() => void endSession(true), Math.min(ms, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [user, expiresAt, endSession]);

  // ...plus a check when the app returns to the foreground (timers don't run while suspended)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && expiresAt && expiresAt * 1000 <= Date.now()) void endSession(true);
    });
    return () => sub.remove();
  }, [expiresAt, endSession]);

  // 3) ...plus any 401 from the API
  useEffect(() => {
    setUnauthorizedHandler(() => void endSession(true));
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  const value = useMemo<AuthState>(() => ({
    user, loading, expired,
    login: async (email, password) => startSession(await api.post<AuthResponse>('/auth/login', { email, password })),
    register: async (name, email, password) =>
      startSession(await api.post<AuthResponse>('/auth/register', { name, email, password })),
    logout: () => endSession(false),
    refreshUser: async () => {
      const me = await api.get<User>('/auth/me');
      setUser(me);
      await saveUser(me).catch(() => {});
    },
  }), [user, loading, expired, startSession, endSession]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}