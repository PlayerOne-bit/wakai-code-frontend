// context/ThemeContext.tsx
// Light/dark theming. Follows the system by default; the user can pin
// Light or Dark from the dashboard and the choice is persisted.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { darkColors, lightColors, Palette } from '../constants/theme';

export type ThemePreference = 'system' | 'light' | 'dark';

type ThemeContextType = {
  colors: Palette;
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const STORAGE_KEY = 'themePreference';

const ThemeContext = createContext<ThemeContextType>({
  colors: lightColors,
  isDark: false,
  preference: 'system',
  setPreference: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(v => {
        if (v === 'light' || v === 'dark' || v === 'system') setPreferenceState(v);
      })
      .catch(() => {});
  }, []);

  function setPreference(p: ThemePreference) {
    setPreferenceState(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {});
  }

  const isDark = preference === 'system' ? system === 'dark' : preference === 'dark';

  const value = useMemo(
    () => ({ colors: isDark ? darkColors : lightColors, isDark, preference, setPreference }),
    [isDark, preference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

// Whatever StyleSheet.create accepts. Derived rather than named because
// React Native's own type for it is internal and renamed between versions.
type StyleInput = Parameters<typeof StyleSheet.create>[0];

// Builds a StyleSheet from the active palette. Each palette's sheet is
// created once and cached, so switching themes doesn't rebuild per render.
// `S & StyleInput` mirrors StyleSheet.create's signature so style literals
// ('row', 'center', '700'…) keep their narrow types.
export function makeStyles<S extends StyleInput>(
  factory: (colors: Palette, isDark: boolean) => S & StyleInput
) {
  const cache = new Map<Palette, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const { colors, isDark } = useTheme();
    let sheet = cache.get(colors);
    if (!sheet) {
      sheet = StyleSheet.create(factory(colors, isDark));
      cache.set(colors, sheet);
    }
    return sheet;
  };
}
