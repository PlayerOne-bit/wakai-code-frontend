// components/DesktopShell.tsx — desktop-only glue, mounted while signed in
// inside the Electron app: menu/shortcut commands, Esc, and notifications.
// Renders nothing.
import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import api from '../api/config';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { desktop, focusSearch, notify, windowFocused, type DesktopCommand } from '../lib/desktop';
import type { ChatMessage, InboxThread, ThreadStatus } from '../types/chat';

export default function DesktopShell() {
  const { user, isOwner } = useAuth();
  const { socket } = useSocket();
  // Names for notification titles, and last-known statuses to spot changes.
  const names = useRef(new Map<string, string>());
  const statuses = useRef(new Map<string, ThreadStatus>());
  const owner = useRef<{ id: string; name: string } | null>(null);

  // ---- menu commands
  useEffect(() => {
    if (!desktop) return;
    return desktop.onCommand((command: DesktopCommand) => {
      switch (command) {
        case 'go:dashboard':
          router.navigate('/');
          break;
        case 'go:posts':
          router.navigate('/post');
          break;
        case 'go:chat':
          router.navigate('/chat');
          break;
        case 'new:post':
          if (isOwner) router.push('/upload');
          break;
        case 'search':
          focusSearch();
          break;
        case 'back':
          if (router.canGoBack()) router.back();
          break;
      }
    });
  }, [isOwner]);

  // ---- Esc: leave the text field, otherwise go back. Open dialogs close
  // themselves (they're aria-modal), so stay out of their way.
  useEffect(() => {
    if (!desktop || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
        el.blur();
        return;
      }
      if (router.canGoBack()) router.back();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // ---- who's who (for notification titles)
  useEffect(() => {
    if (!desktop || !user) return;
    if (isOwner) {
      api
        .get<InboxThread[]>('/api/threads')
        .then(res =>
          res.data.forEach(t => {
            names.current.set(t.clientId, t.clientName);
            statuses.current.set(t._id, t.status);
          })
        )
        .catch(() => {});
    } else {
      api
        .get<{ thread: InboxThread | null; owner: { id: string; name: string } | null }>('/api/threads/me')
        .then(res => {
          owner.current = res.data.owner;
          if (res.data.thread) statuses.current.set(res.data.thread._id, res.data.thread.status);
        })
        .catch(() => {});
    }
  }, [user, isOwner]);

  // ---- notifications while the window isn't focused
  useEffect(() => {
    if (!desktop || !socket || !user) return;

    const onMessage = (m: ChatMessage) => {
      if (m.senderId === user.id || windowFocused()) return;
      if (isOwner) {
        const name = names.current.get(m.senderId) ?? 'New message';
        notify(name, m.text, () =>
          router.push({ pathname: '/conversation/[id]', params: { id: m.senderId, name, status: 'accepted' } })
        );
      } else {
        notify(owner.current?.name ?? 'New message', m.text, () => router.navigate('/chat'));
      }
    };

    const onThread = (t: InboxThread) => {
      const before = statuses.current.get(t._id);
      statuses.current.set(t._id, t.status);
      if (t.clientName) names.current.set(t.clientId, t.clientName);
      if (windowFocused()) return;

      // A brand-new request carries unreadCount: 1 (message updates don't).
      if (isOwner && t.status === 'pending' && t.unreadCount === 1) {
        notify('New chat request', `${t.clientName}: ${t.lastMessage}`, () =>
          router.push({
            pathname: '/conversation/[id]',
            params: { id: t.clientId, name: t.clientName, threadId: t._id, status: 'pending' },
          })
        );
      }
      if (!isOwner && before === 'pending' && t.status === 'accepted') {
        notify(owner.current?.name ?? 'Wakai One', 'Accepted your chat request — say hello!', () => router.navigate('/chat'));
      }
    };

    socket.on('receive_message', onMessage);
    socket.on('thread_updated', onThread);
    return () => {
      socket.off('receive_message', onMessage);
      socket.off('thread_updated', onThread);
    };
  }, [socket, user, isOwner]);

  return null;
}
