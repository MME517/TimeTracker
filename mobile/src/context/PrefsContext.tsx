import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { palette, type Colors } from '../theme';

type Scheme = 'light' | 'dark';
interface Prefs {
  scheme: Scheme; colors: Colors; toggleTheme: () => void;
  reminders: boolean; setReminders: (v: boolean) => void;
}
const Ctx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [override, setOverride] = useState<Scheme | null>(null);
  const [reminders, setRemindersState] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await SecureStore.getItemAsync('pref_theme');
      if (t === 'light' || t === 'dark') setOverride(t);
      if ((await SecureStore.getItemAsync('pref_reminders')) === '0') setRemindersState(false);
    })().catch(() => {});
  }, []);

  const scheme: Scheme = override ?? (system === 'dark' ? 'dark' : 'light');

  const value = useMemo<Prefs>(() => ({
    scheme, colors: palette[scheme],
    toggleTheme: () => {
      const next: Scheme = scheme === 'dark' ? 'light' : 'dark';
      setOverride(next);
      void SecureStore.setItemAsync('pref_theme', next);
    },
    reminders,
    setReminders: (v) => { setRemindersState(v); void SecureStore.setItemAsync('pref_reminders', v ? '1' : '0'); },
  }), [scheme, reminders]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePrefs must be used inside PrefsProvider');
  return c;
}
export const useTheme = () => { const { colors, scheme } = usePrefs(); return { colors, scheme }; };