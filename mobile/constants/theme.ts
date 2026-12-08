// constants/theme.ts
// Palettes, radii and shadows shared by every screen. Components read the
// active palette through useTheme() / makeStyles() in context/ThemeContext.

export const lightColors = {
  bg: '#f7f3f3',
  surface: '#ffffff',
  surfaceMuted: '#f3eded',
  ink: '#1c1012',
  inkSoft: '#4a3d3f',
  muted: '#9a8e90',
  border: '#efe6e6',
  accent: '#e0455f',
  accentSoft: '#fdeef0',
  accentInk: '#2b0a0a',
  deep: '#2b0a0a',
  deepSoft: '#e5b8b8',
  success: '#2fa36b',
  danger: '#d93a3a',
  bubbleMine: '#e0455f',
  bubbleTheirs: '#ffffff',
};

export type Palette = typeof lightColors;

export const darkColors: Palette = {
  bg: '#0f0a0b',
  surface: '#1a1214',
  surfaceMuted: '#261b1d',
  ink: '#f5eced',
  inkSoft: '#cdbfc1',
  muted: '#8f8183',
  border: '#2e2224',
  accent: '#ef5a73',
  accentSoft: 'rgba(239,90,115,0.16)',
  accentInk: '#2b0a0a',
  deep: '#6b1f2b',
  deepSoft: '#e5b8b8',
  success: '#3cc283',
  danger: '#ff6b6b',
  bubbleMine: '#d63f59',
  bubbleTheirs: '#261b1d',
};

export const gradients = {
  hero: ['#0a0a0a', '#4a0f0f', '#8a1c1c'] as const,
  accent: ['#f0607a', '#c92f4a'] as const,
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

export const shadow = {
  card: {
    shadowColor: '#2b0a0a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  float: {
    shadowColor: '#2b0a0a',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
};

// Caps the stagger so long lists don't wait seconds for the last row.
export const staggerDelay = (index: number, step = 60, max = 8) =>
  Math.min(index, max) * step;
