// components/Chat/ChatListItem.tsx
import React from 'react';
import { View, Text, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import { radius, shadow } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { InboxThread } from '../../types/chat';
import { relativeTime } from '../../utils/time';
import { STATUS_LABEL } from '../../lib/threadActions';

type Props = {
  thread: InboxThread;
  onPress: () => void;
  onLongPress?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  /** Extra row style (SwipeRow supplies the spacing itself). */
  style?: StyleProp<ViewStyle>;
  /** Client has the app open right now. */
  online?: boolean;
  /** Replaces the preview text (e.g. a search match). */
  previewOverride?: string;
};

const AVATAR_COLORS = ['#7a1f1f', '#7a5af8', '#2f80ed', '#2fa36b', '#d97706', '#c92f4a'];

// Stable color per name so each client is recognizable at a glance.
export function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function initials(name: string) {
  return name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map(p => p.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function ChatListItem({ thread, onPress, onLongPress, onAccept, onDecline, style, online, previewOverride }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const pending = thread.status === 'pending';
  const archived = thread.status === 'declined' || thread.status === 'closed' || thread.status === 'blocked';
  const unread = thread.unreadCount ?? 0;

  return (
    <PressableScale
      style={[styles.row, archived && styles.rowArchived, style]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      scaleTo={0.98}
    >
      <View style={[styles.avatar, { backgroundColor: avatarColor(thread.clientName) }]}>
        <Text style={styles.avatarLetter}>{initials(thread.clientName)}</Text>
        {pending && <View style={styles.newDot} />}
        {online && !pending && (
          <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut} style={[styles.onlineDot, { backgroundColor: colors.success }]} />
        )}
      </View>

      <View style={styles.middle}>
        <Text style={[styles.name, unread > 0 && styles.nameUnread]} numberOfLines={1}>
          {thread.clientName}
        </Text>
        <Text
          style={[styles.preview, unread > 0 && styles.previewUnread]}
          numberOfLines={pending ? 2 : 1}
        >
          {previewOverride ?? (thread.lastMessage || 'No messages yet')}
        </Text>
      </View>

      {pending ? (
        <View style={styles.pendingActions}>
          {onDecline && (
            <PressableScale style={styles.declineButton} onPress={onDecline} haptic scaleTo={0.88} hitSlop={6}>
              <Ionicons name="close" size={16} color={colors.muted} />
            </PressableScale>
          )}
          <PressableScale style={styles.acceptButton} onPress={onAccept} haptic>
            <Ionicons name="checkmark" size={14} color="#fff" />
            <Text style={styles.acceptButtonText}>Accept</Text>
          </PressableScale>
        </View>
      ) : archived ? (
        <View style={styles.rightMeta}>
          <View style={[styles.statusPill, thread.status === 'blocked' && styles.statusPillBlocked]}>
            {thread.status === 'blocked' && <Ionicons name="ban" size={11} color={colors.danger} />}
            <Text style={[styles.statusPillText, thread.status === 'blocked' && { color: colors.danger }]}>
              {STATUS_LABEL[thread.status]}
            </Text>
          </View>
          <Text style={styles.timestamp}>{relativeTime(thread.lastMessageAt)}</Text>
        </View>
      ) : (
        <View style={styles.rightMeta}>
          <Text style={[styles.timestamp, unread > 0 && { color: colors.accent }]}>
            {relativeTime(thread.lastMessageAt)}
          </Text>
          {unread > 0 ? (
            <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut} style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{unread > 99 ? '99+' : unread}</Text>
            </Animated.View>
          ) : (
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          )}
        </View>
      )}
    </PressableScale>
  );
}

const useStyles = makeStyles(colors => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarLetter: { color: '#fff', fontWeight: '700', fontSize: 16 },
  newDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  middle: { flex: 1, marginRight: 8 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  nameUnread: { fontWeight: '800' },
  preview: { fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 },
  previewUnread: { color: colors.ink, fontWeight: '600' },
  rightMeta: { alignItems: 'flex-end', gap: 4 },
  timestamp: { fontSize: 11, color: colors.muted },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  rowArchived: { opacity: 0.85 },
  pendingActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  declineButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  statusPillBlocked: { backgroundColor: colors.accentSoft },
  statusPillText: { fontSize: 11, fontWeight: '700', color: colors.muted },
  acceptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  acceptButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
}));
