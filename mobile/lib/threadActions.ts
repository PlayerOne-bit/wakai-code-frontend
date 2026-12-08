// lib/threadActions.ts — owner actions on a chat thread (shared by the
// inbox long-press menu and the conversation screen).
import { Alert, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import api from '../api/config';
import { InboxThread, ThreadStatus } from '../types/chat';

export type ThreadAction = 'accept' | 'decline' | 'close' | 'reopen' | 'block' | 'unblock';

type MenuItem = { action: ThreadAction; label: string; destructive?: boolean };

// At most two per status: Android alerts show three buttons, one is Cancel.
// (Accept isn't in the pending menu — it already has its own button.)
const MENUS: Record<ThreadStatus, MenuItem[]> = {
  pending: [
    { action: 'decline', label: 'Decline request' },
    { action: 'block', label: 'Block', destructive: true },
  ],
  accepted: [
    { action: 'close', label: 'Close conversation' },
    { action: 'block', label: 'Block', destructive: true },
  ],
  declined: [
    { action: 'reopen', label: 'Reopen' },
    { action: 'block', label: 'Block', destructive: true },
  ],
  closed: [
    { action: 'reopen', label: 'Reopen' },
    { action: 'block', label: 'Block', destructive: true },
  ],
  blocked: [{ action: 'unblock', label: 'Unblock' }],
};

export const STATUS_LABEL: Record<ThreadStatus, string> = {
  pending: 'Request',
  accepted: 'Active',
  declined: 'Declined',
  closed: 'Closed',
  blocked: 'Blocked',
};

export async function runThreadAction(threadId: string, action: ThreadAction): Promise<InboxThread> {
  const res = await api.post<InboxThread>(`/api/threads/${threadId}/${action}`);
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(
      action === 'block' || action === 'decline'
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Success
    ).catch(() => {});
  }
  return res.data;
}

/**
 * Shows the action menu for a thread. Calls `onPick(action)` once the
 * owner has chosen (and, for Block, confirmed) an action.
 */
export function openThreadMenu(
  name: string,
  status: ThreadStatus,
  onPick: (action: ThreadAction) => void
) {
  const items = MENUS[status];
  Alert.alert(
    name,
    STATUS_LABEL[status],
    [
      ...items.map(item => ({
        text: item.label,
        style: item.destructive ? ('destructive' as const) : ('default' as const),
        onPress: () => (item.action === 'block' ? confirmBlock(name, () => onPick('block')) : onPick(item.action)),
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ],
    { cancelable: true }
  );
}

function confirmBlock(name: string, onConfirm: () => void) {
  Alert.alert(
    `Block ${name}?`,
    "They won't be able to message you or send new requests. You can unblock them later from Archived.",
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: onConfirm },
    ]
  );
}
