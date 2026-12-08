// components/PushManager.tsx
// Mounted while logged in: registers this device for push and routes
// notification taps to the right screen. Renders nothing.
import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { PushData, registerForPushAsync } from '../lib/push';

function openFromNotification(data: PushData | undefined) {
  if (!data) return;
  if (data.type === 'request') {
    router.push({
      pathname: '/conversation/[id]',
      params: { id: data.senderId, name: data.senderName, threadId: data.threadId, status: 'pending' },
    });
  } else if (data.type === 'accepted') {
    // Client side: their Chat tab now shows the open conversation.
    router.push('/chat');
  } else if (data.type === 'message') {
    router.push({
      pathname: '/conversation/[id]',
      params: {
        id: data.senderId,
        name: data.senderName,
        ...(data.threadId ? { threadId: data.threadId } : {}),
        status: data.status ?? 'accepted',
      },
    });
  }
}

export default function PushManager() {
  const handledId = useRef<string | null>(null);
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    registerForPushAsync().then(result => {
      if (!result.ok && result.reason !== 'simulator' && result.reason !== 'expo-go') {
        console.warn(
          result.reason === 'no-project-id'
            ? 'Push disabled: no EAS projectId. Run `eas init` in the mobile folder.'
            : `Push registration skipped (${result.reason})${result.message ? `: ${result.message}` : ''}`
        );
      }
    });
  }, []);

  // Covers both cold starts (app opened by tapping a notification) and
  // taps while running. Each response is handled once.
  useEffect(() => {
    if (!lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (handledId.current === id) return;
    handledId.current = id;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    openFromNotification(lastResponse.notification.request.content.data as PushData | undefined);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [lastResponse]);

  return null;
}
