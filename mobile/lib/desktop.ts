// lib/desktop.ts — features that only exist inside the Electron desktop app
// (wakai-one-desktop exposes window.wakaiDesktop through its preload script).
// Everywhere else these are harmless no-ops.
import { Platform } from 'react-native';

export type DesktopCommand = 'go:dashboard' | 'go:posts' | 'go:chat' | 'new:post' | 'search' | 'back';

type DesktopBridge = {
  isDesktop: true;
  platform: string;
  focus: () => void;
  flash: () => void;
  onCommand: (callback: (command: DesktopCommand) => void) => () => void;
};

export const desktop: DesktopBridge | null =
  Platform.OS === 'web' && typeof window !== 'undefined' && (window as any).wakaiDesktop?.isDesktop
    ? ((window as any).wakaiDesktop as DesktopBridge)
    : null;

// ---- Ctrl+K: focus whichever search box is on the visible screen.
// Screens register while focused; the most recent registration wins.
const searchFocusers: (() => void)[] = [];

export function registerSearchFocus(focus: () => void) {
  searchFocusers.push(focus);
  return () => {
    const i = searchFocusers.lastIndexOf(focus);
    if (i !== -1) searchFocusers.splice(i, 1);
  };
}

export function focusSearch() {
  searchFocusers[searchFocusers.length - 1]?.();
}

// ---- Desktop notifications (web Notification API inside Electron).
export function windowFocused() {
  return typeof document !== 'undefined' && document.hasFocus() && document.visibilityState === 'visible';
}

let permissionAsked = false;

export async function notify(title: string, body: string, onClick?: () => void) {
  if (!desktop || typeof Notification === 'undefined') return;
  if (Notification.permission === 'default' && !permissionAsked) {
    permissionAsked = true;
    await Notification.requestPermission().catch(() => 'denied');
  }
  if (Notification.permission !== 'granted') return;
  const n = new Notification(title, { body: body.length > 140 ? `${body.slice(0, 137)}…` : body, silent: false });
  n.onclick = () => {
    desktop?.focus();
    onClick?.();
    n.close();
  };
  desktop.flash();
}
