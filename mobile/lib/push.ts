// lib/push.ts — Expo push registration and foreground display rules
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import api from '../api/config';

// The conversation currently on screen. Messages from that person are
// already visible, so their notifications are not shown as banners.
let activeConversationId: string | null = null;
export function setActiveConversation(id: string | null) {
  activeConversationId = id;
}

Notifications.setNotificationHandler({
  handleNotification: async notification => {
    const data = notification.request.content.data as PushData | undefined;
    const isOpenChat = data?.type === 'message' && data.senderId === activeConversationId;
    return {
      shouldShowBanner: !isOpenChat,
      shouldShowList: true,
      shouldPlaySound: !isOpenChat,
      shouldSetBadge: false,
    };
  },
});

// Payload the backend attaches to every push (see backend services/push.js)
export type PushData =
  | { type: 'request'; threadId: string; senderId: string; senderName: string }
  | { type: 'accepted'; threadId: string; senderId: string; senderName: string }
  | { type: 'message'; threadId?: string; senderId: string; senderName: string; status?: 'pending' | 'accepted' };

let registeredToken: string | null = null;

export type RegisterResult =
  | { ok: true; token: string }
  | { ok: false; reason: 'simulator' | 'expo-go' | 'denied' | 'no-project-id' | 'error'; message?: string };

// Never throws: push is optional, so any failure just means "no push".
export async function registerForPushAsync(): Promise<RegisterResult> {
  if (Platform.OS === 'web') return { ok: false, reason: 'error', message: 'Push is not supported on web' };
  if (!Device.isDevice) return { ok: false, reason: 'simulator' };

  // Expo Go can't receive remote push (Android, SDK 53+), and its native
  // notification module rejects channel setup — skip before touching it.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return { ok: false, reason: 'expo-go' };
  }

  // Without an EAS project id there's no push token to get, so don't ask
  // for permission or create channels for nothing. (Run `eas init`.)
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { ok: false, reason: 'no-project-id' };

  try {
    if (Platform.OS === 'android') {
      // A channel failure shouldn't block push entirely — notifications
      // then use the default channel.
      await Notifications.setNotificationChannelAsync('messages', {
        name: 'Messages',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#e0455f',
      }).catch(err => console.warn('Notification channel setup failed:', err?.message));
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return { ok: false, reason: 'denied' };

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/api/push/register', { token, platform: Platform.OS });
    registeredToken = token;
    return { ok: true, token };
  } catch (err: any) {
    return { ok: false, reason: 'error', message: err?.message };
  }
}

// Call before logging out so this device stops receiving the owner's pushes.
export async function unregisterPushAsync() {
  if (!registeredToken) return;
  try {
    await api.post('/api/push/unregister', { token: registeredToken });
  } catch {
    // Best effort — the server also prunes tokens Expo reports as dead.
  }
  registeredToken = null;
}
