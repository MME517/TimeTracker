import * as SecureStore from 'expo-secure-store';
import type { User } from '../types';

const K = { token: 'tt_token', exp: 'tt_expires_at', user: 'tt_user' };
export interface Session { token: string; expiresAt: number; user: User }

export async function saveSession(s: Session) {
  await SecureStore.setItemAsync(K.token, s.token);
  await SecureStore.setItemAsync(K.exp, String(s.expiresAt));
  await SecureStore.setItemAsync(K.user, JSON.stringify(s.user));
}
export const saveUser = (u: User) => SecureStore.setItemAsync(K.user, JSON.stringify(u));

export async function loadSession(): Promise<Session | null> {
  const [token, exp, user] = await Promise.all([
    SecureStore.getItemAsync(K.token), SecureStore.getItemAsync(K.exp), SecureStore.getItemAsync(K.user),
  ]);
  if (!token || !exp || !user) return null;
  try { return { token, expiresAt: Number(exp), user: JSON.parse(user) as User }; }
  catch { return null; }
}

export async function clearSession() {
  await Promise.all(Object.values(K).map((k) => SecureStore.deleteItemAsync(k)));
}