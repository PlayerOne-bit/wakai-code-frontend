// hooks/useResponsive.ts — one place that decides "phone layout" vs
// "wide layout" (desktop app, tablets in landscape, big browser windows).
import { useWindowDimensions } from 'react-native';

/** Width at which layouts switch to sidebar / multi-column / two-pane. */
export const WIDE_BREAKPOINT = 900;
/** Most screens stop growing past this and center themselves. */
export const MAX_CONTENT = 1100;
/** Forms and edit screens read best narrower. */
export const MAX_FORM = 720;

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isWide = width >= WIDE_BREAKPOINT;
  return {
    width,
    height,
    isWide,
    /** Usable content width once centered at MAX_CONTENT. */
    contentWidth: Math.min(width, MAX_CONTENT),
    /** Grid columns for post cards. */
    columns: width >= 1400 ? 3 : isWide ? 2 : 1,
  };
}

/** Style that centers a block at a max width on wide screens. */
export const centered = (maxWidth: number) => ({ width: '100%' as const, maxWidth, alignSelf: 'center' as const });
