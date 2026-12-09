// components/Chat/ConversationView.tsx — one-to-one chat between the owner
// and a client. Used by the /conversation/[id] route (owner, or a client
// opening a push) and inline in a client's Chat tab.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOutDown,
  LinearTransition,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import api from '../../api/config';
import PressableScale from '../ui/PressableScale';
import { avatarColor, initials } from './ChatListItem';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { gradients, radius, shadow } from '../../constants/theme';
import { ChatMessage, ThreadStatus } from '../../types/chat';
import { clockTime } from '../../utils/time';
import { setActiveConversation } from '../../lib/push';
import { ThreadAction, openThreadMenu, runThreadAction } from '../../lib/threadActions';
import ClientProjectsStrip from './ClientProjectsStrip';
import ClientProjectsPanel from './ClientProjectsPanel';
import TypingBubble from './TypingBubble';

// Opened from a notification on a cold start there is nothing to go back to.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/chat');
}

export type ConversationProps = {
  otherId: string;
  name: string;
  threadId?: string;
  status: ThreadStatus;
  /** Owner can accept a pending request; a client just waits. */
  isOwner: boolean;
  showBack?: boolean;
  edges?: Edge[];
};

// Placeholder shown immediately while the socket round-trip completes.
function makeOptimistic(senderId: string, receiverId: string, text: string, id?: string): ChatMessage {
  return {
    _id: id ?? `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    senderId,
    receiverId,
    text,
    read: false,
    createdAt: new Date().toISOString(),
    pending: true,
    live: true,
  };
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function Bubble({
  message,
  mine,
  firstInGroup,
  lastInGroup,
  showDay,
  onRetry,
  seen,
}: {
  message: ChatMessage;
  mine: boolean;
  firstInGroup: boolean;
  lastInGroup: boolean;
  showDay: boolean;
  onRetry: () => void;
  /** Shown under my newest message once the other person has read it. */
  seen?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();

  // History fades in quietly; messages sent/received live slide in from their side.
  const entering = message.live
    ? (mine ? FadeInRight : FadeInLeft).springify().damping(16).stiffness(180)
    : FadeIn.duration(250);

  const corner = {
    borderTopLeftRadius: !mine && !firstInGroup ? 6 : radius.lg,
    borderBottomLeftRadius: !mine && !lastInGroup ? 6 : radius.lg,
    borderTopRightRadius: mine && !firstInGroup ? 6 : radius.lg,
    borderBottomRightRadius: mine && !lastInGroup ? 6 : radius.lg,
  };

  const content = (
    <>
      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{message.text}</Text>
      <View style={styles.metaRow}>
        <Text style={[styles.time, mine && styles.timeMine]}>{clockTime(message.createdAt)}</Text>
        {mine && (
          <Ionicons
            name={message.failed ? 'alert-circle' : message.pending ? 'time-outline' : 'checkmark-done'}
            size={12}
            color={message.failed ? '#ffd2d9' : 'rgba(255,255,255,0.8)'}
            style={{ marginLeft: 4 }}
          />
        )}
      </View>
    </>
  );

  return (
    <View>
      {showDay && (
        <View style={styles.dayWrap}>
          <Text style={styles.dayText}>{dayLabel(message.createdAt)}</Text>
        </View>
      )}
      <Animated.View
        entering={entering}
        layout={LinearTransition.springify().damping(18)}
        style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs, { marginTop: firstInGroup ? 10 : 2 }]}
      >
        <PressableScale disabled={!message.failed} onPress={onRetry} scaleTo={0.97}>
          {mine ? (
            <LinearGradient
              colors={gradients.accent}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.bubble, corner, message.pending && { opacity: 0.75 }]}
            >
              {content}
            </LinearGradient>
          ) : (
            <View style={[styles.bubble, styles.bubbleTheirs, corner]}>{content}</View>
          )}
        </PressableScale>
        {message.failed && (
          <Text style={[styles.failedText, { color: colors.danger }]}>Not sent · tap to retry</Text>
        )}
        {seen && (
          <Animated.Text entering={FadeIn.duration(250)} style={styles.seenText}>
            Seen
          </Animated.Text>
        )}
      </Animated.View>
    </View>
  );
}

export default function ConversationView({
  otherId,
  name,
  threadId,
  status: initialStatus,
  isOwner,
  showBack = true,
  edges = ['top', 'bottom'],
}: ConversationProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const myId = user?.id ?? '';

  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [status, setStatus] = useState<ThreadStatus>(initialStatus);
  const [text, setText] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sendError, setSendError] = useState('');
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherOnline, setOtherOnline] = useState(false);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmit = useRef(0);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  // While this screen is focused, pushes from this person are not shown as banners.
  useFocusEffect(
    useCallback(() => {
      setActiveConversation(otherId);
      return () => setActiveConversation(null);
    }, [otherId])
  );

  // History + mark read
  useEffect(() => {
    let cancelled = false;
    api
      .get<ChatMessage[]>(`/api/messages/${otherId}`)
      .then(res => !cancelled && setMessages(res.data))
      .catch(err => {
        if (cancelled) return;
        setLoadError(err.response?.data?.error || 'Could not load messages.');
        setMessages([]);
      });
    api.post(`/api/messages/${otherId}/read`).catch(() => {});
    return () => {
      cancelled = true;
      // Anything that arrived while open counts as read too.
      api.post(`/api/messages/${otherId}/read`).catch(() => {});
    };
  }, [otherId]);

  // Live messages for this conversation
  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('join_chat', otherId);
    join();
    socket.on('connect', join); // rejoin after reconnects

    const onTyping = ({ from }: { from: string }) => {
      if (from !== otherId) return;
      setOtherTyping(true);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setOtherTyping(false), 3500);
    };
    socket.on('typing', onTyping);

    const onMessage = (m: ChatMessage) => {
      if (m.senderId === otherId) {
        setOtherTyping(false);
        // I'm looking at it: mark read right away so they see "Seen".
        if (readTimer.current) clearTimeout(readTimer.current);
        readTimer.current = setTimeout(() => {
          api.post(`/api/messages/${otherId}/read`).catch(() => {});
        }, 400);
      }
      const inThisChat =
        (m.senderId === otherId && m.receiverId === myId) ||
        (m.senderId === myId && m.receiverId === otherId);
      if (!inThisChat) return;

      setMessages(prev => {
        const list = prev ?? [];
        if (list.some(x => x._id === m._id)) return list;
        if (m.senderId === myId) {
          // Replace the matching optimistic message instead of duplicating it.
          const i = list.findIndex(x => x.pending && x.text === m.text);
          if (i !== -1) {
            const next = [...list];
            next[i] = { ...m, live: true };
            return next;
          }
        }
        return [...list, { ...m, live: true }];
      });
      if (m.senderId === otherId && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    };

    // The server echoes receiverId/text so only the matching message fails.
    const onError = ({ error, receiverId, text: failedText }: { error: string; receiverId?: string; text?: string }) => {
      if (receiverId && receiverId !== otherId) return;
      setMessages(prev => {
        if (!prev) return prev;
        const i = prev.findIndex(x => x.pending && (failedText === undefined || x.text === String(failedText).trim()));
        if (i === -1) return prev;
        const next = [...prev];
        next[i] = { ...next[i], pending: false, failed: true };
        return next;
      });
      setSendError(error);
    };

    const onThread = (t: { _id: string; status: ThreadStatus }) => {
      if (t._id === threadId) setStatus(t.status);
    };

    const onPresence = (p: { userId: string; online: boolean }) => {
      if (p.userId === otherId) setOtherOnline(p.online);
    };
    const askPresence = () =>
      socket.emit('presence_query', { userId: otherId }, (r: { online: boolean }) => setOtherOnline(!!r?.online));
    askPresence();
    socket.on('connect', askPresence);
    socket.on('presence', onPresence);

    // They read my messages → mark mine as read ("Seen").
    const onRead = ({ by }: { by: string }) => {
      if (by !== otherId) return;
      setMessages(prev => prev?.map(m => (m.senderId === myId && !m.read ? { ...m, read: true } : m)) ?? prev);
    };
    socket.on('messages_read', onRead);

    socket.on('receive_message', onMessage);
    socket.on('error_message', onError);
    socket.on('thread_updated', onThread);
    return () => {
      socket.off('connect', join);
      socket.off('receive_message', onMessage);
      socket.off('typing', onTyping);
      socket.off('presence', onPresence);
      socket.off('connect', askPresence);
      socket.off('messages_read', onRead);
      if (readTimer.current) clearTimeout(readTimer.current);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      socket.off('error_message', onError);
      socket.off('thread_updated', onThread);
    };
  }, [socket, otherId, myId, threadId]);

  function send(body: string, replaceId?: string) {
    const trimmed = body.trim();
    if (!trimmed) return;

    const temp = makeOptimistic(myId, otherId, trimmed, replaceId);
    setMessages(prev => {
      const list = (prev ?? []).filter(x => x._id !== replaceId);
      return [...list, temp];
    });

    if (!socket || !connected) {
      setMessages(prev => prev?.map(x => (x._id === temp._id ? { ...x, pending: false, failed: true } : x)) ?? prev);
      return;
    }
    socket.emit('send_message', { receiverId: otherId, text: trimmed });
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  // Tell the other side we're typing — at most every 2 seconds.
  function handleTextChange(value: string) {
    setText(value);
    const now = Date.now();
    if (value.trim() && socket && connected && status === 'accepted' && now - lastTypingEmit.current > 2000) {
      lastTypingEmit.current = now;
      socket.emit('typing', { to: otherId });
    }
  }

  function handleSend() {
    setSendError('');
    send(text);
    setText('');
  }

  async function handleAction(action: ThreadAction) {
    if (!threadId) return;
    setAccepting(true);
    setSendError('');
    try {
      const updated = await runThreadAction(threadId, action);
      setStatus(updated.status);
      if (action === 'block') goBack();
    } catch (err: any) {
      setSendError(err.response?.data?.error || `Could not ${action} this conversation.`);
    } finally {
      setAccepting(false);
    }
  }

  // Inverted list renders newest at the bottom; data must be newest-first.
  const reversed = useMemo(() => [...(messages ?? [])].reverse(), [messages]);
  const newestMineId = useMemo(() => reversed.find(m => m.senderId === myId)?._id, [reversed, myId]);

  const canSend = text.trim().length > 0;
  const sendStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(canSend ? 1 : 0.8, { damping: 12 }) }],
    opacity: withSpring(canSend ? 1 : 0.45),
  }));

  return (
    <SafeAreaView style={styles.container} edges={edges}>
      <Animated.View entering={FadeInDown.duration(300)} style={styles.header}>
        {showBack ? (
          <PressableScale onPress={goBack} style={styles.iconButton} scaleTo={0.85} hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </PressableScale>
        ) : (
          <View style={{ width: 8 }} />
        )}
        <View style={[styles.avatar, { backgroundColor: avatarColor(name) }]}>
          <Text style={styles.avatarText}>{initials(name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: status === 'accepted' && connected && otherOnline ? colors.success : colors.muted },
              ]}
            />
            <Text style={styles.statusText}>
              {status === 'pending'
                ? isOwner ? 'Chat request' : 'Awaiting approval'
                : status === 'accepted'
                ? !connected ? 'Reconnecting…' : otherOnline ? 'Online' : 'Offline'
                : STATUS_TEXT[status]}
            </Text>
          </View>
        </View>
        {isOwner && threadId && (
          <PressableScale
            onPress={() => openThreadMenu(name, status, handleAction)}
            style={styles.iconButton}
            scaleTo={0.85}
            hitSlop={8}
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.ink} />
          </PressableScale>
        )}
      </Animated.View>

      {isOwner && (status === 'accepted' || status === 'closed') && (
        <ClientProjectsStrip clientId={otherId} clientName={name} />
      )}
      {!isOwner && <ClientProjectsPanel />}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {messages === null ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={reversed}
            inverted
            keyExtractor={m => m._id}
            contentContainerStyle={styles.listContent}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            renderItem={({ item, index }) => {
              // reversed: index-1 is the newer neighbour, index+1 the older one
              const newer = reversed[index - 1];
              const older = reversed[index + 1];
              const mine = item.senderId === myId;
              const showDay =
                !older || new Date(older.createdAt).toDateString() !== new Date(item.createdAt).toDateString();
              return (
                <Bubble
                  message={item}
                  mine={mine}
                  firstInGroup={showDay || !older || older.senderId !== item.senderId}
                  lastInGroup={!newer || newer.senderId !== item.senderId}
                  showDay={showDay}
                  onRetry={() => send(item.text, item._id)}
                  seen={item._id === newestMineId && item.read && !item.pending}
                />
              );
            }}
            // Inverted list: the header sits at the bottom, under the newest message.
            ListHeaderComponent={otherTyping ? <TypingBubble /> : undefined}
            ListEmptyComponent={
              <Animated.View entering={FadeIn.delay(150)} style={[styles.empty, { transform: [{ scaleY: -1 }] }]}>
                <Ionicons name="chatbubbles-outline" size={34} color={colors.accent} />
                <Text style={styles.emptyText}>{loadError || `Say hi to ${name} 👋`}</Text>
              </Animated.View>
            }
          />
        )}

        {sendError ? (
          <Animated.View entering={FadeInUp.duration(200)} exiting={FadeOutDown.duration(150)} style={styles.sendErrorBar}>
            <Ionicons name="alert-circle" size={14} color={colors.danger} />
            <Text style={styles.sendErrorText}>{sendError}</Text>
          </Animated.View>
        ) : null}

        {status === 'pending' && !isOwner ? (
          <Animated.View entering={FadeInUp.springify().damping(16)} exiting={FadeOutDown} style={styles.acceptBar}>
            <Ionicons name="hourglass-outline" size={20} color={colors.accent} />
            <Text style={[styles.acceptHint, { marginTop: 6, marginBottom: 0, textAlign: 'center' }]}>
              Request sent. You can keep chatting once {name} accepts.
            </Text>
          </Animated.View>
        ) : status === 'pending' ? (
          <Animated.View entering={FadeInUp.springify().damping(16)} exiting={FadeOutDown} style={styles.acceptBar}>
            <Text style={styles.acceptHint}>{name} wants to chat with you.</Text>
            <PressableScale onPress={() => handleAction('accept')} disabled={accepting} haptic style={styles.acceptShadow}>
              <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.acceptButton}>
                {accepting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                    <Text style={styles.acceptText}>Accept request</Text>
                  </>
                )}
              </LinearGradient>
            </PressableScale>
            <PressableScale onPress={() => handleAction('decline')} disabled={accepting} style={styles.secondaryAction} hitSlop={6}>
              <Text style={styles.secondaryActionText}>Decline</Text>
            </PressableScale>
          </Animated.View>
        ) : status !== 'accepted' ? (
          <Animated.View entering={FadeInUp.springify().damping(16)} exiting={FadeOutDown} style={styles.acceptBar}>
            <Ionicons
              name={status === 'blocked' ? 'ban' : status === 'declined' ? 'close-circle-outline' : 'lock-closed-outline'}
              size={20}
              color={status === 'blocked' ? colors.danger : colors.muted}
            />
            <Text style={[styles.acceptHint, { marginTop: 6, textAlign: 'center' }]}>
              {isOwner ? OWNER_CLOSED_TEXT[status] : CLIENT_CLOSED_TEXT[status]}
            </Text>
            {isOwner && (
              <PressableScale
                onPress={() => handleAction(status === 'blocked' ? 'unblock' : 'reopen')}
                disabled={accepting}
                haptic
                style={styles.outlineAction}
              >
                {accepting ? (
                  <ActivityIndicator color={colors.accent} />
                ) : (
                  <Text style={styles.outlineActionText}>{status === 'blocked' ? 'Unblock' : 'Reopen conversation'}</Text>
                )}
              </PressableScale>
            )}
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInUp.springify().damping(16)} style={styles.inputBar}>
            <TextInput
              style={styles.input}
              placeholder="Message…"
              placeholderTextColor={colors.muted}
              value={text}
              onChangeText={handleTextChange}
              multiline
            />
            <PressableScale onPress={handleSend} disabled={!canSend} scaleTo={0.85}>
              <Animated.View style={[styles.sendButton, sendStyle]}>
                <Ionicons name="arrow-up" size={20} color="#fff" />
              </Animated.View>
            </PressableScale>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const STATUS_TEXT: Record<ThreadStatus, string> = {
  pending: 'Chat request',
  accepted: 'Connected',
  declined: 'Request declined',
  closed: 'Conversation closed',
  blocked: 'Blocked',
};

const OWNER_CLOSED_TEXT: Record<ThreadStatus, string> = {
  pending: '',
  accepted: '',
  declined: 'You declined this request.',
  closed: 'You closed this conversation.',
  blocked: "You blocked this person. They can't message you or send requests.",
};

const CLIENT_CLOSED_TEXT: Record<ThreadStatus, string> = {
  pending: '',
  accepted: '',
  declined: 'Your request was declined.',
  closed: 'This conversation was closed.',
  blocked: 'Messaging is unavailable.',
};

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  secondaryAction: { marginTop: 10, paddingVertical: 6, paddingHorizontal: 12 },
  secondaryActionText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  outlineAction: {
    marginTop: 4,
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  outlineActionText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconButton: { padding: 6 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  statusText: { fontSize: 12, color: colors.muted },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 12, paddingVertical: 12, flexGrow: 1 },
  dayWrap: { alignItems: 'center', marginTop: 16, marginBottom: 4 },
  dayText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  bubbleRow: { maxWidth: '80%' },
  rowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  rowTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { paddingHorizontal: 14, paddingVertical: 9 },
  bubbleTheirs: { backgroundColor: colors.bubbleTheirs, ...shadow.card },
  bubbleText: { fontSize: 15, lineHeight: 20, color: colors.ink },
  bubbleTextMine: { color: '#fff' },
  metaRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', marginTop: 3 },
  time: { fontSize: 10, color: colors.muted },
  timeMine: { color: 'rgba(255,255,255,0.8)' },
  seenText: { fontSize: 11, color: colors.muted, marginTop: 3, fontWeight: '600' },
  failedText: { fontSize: 11, marginTop: 3 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 60 },
  emptyText: { color: colors.muted, fontSize: 14 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    color: colors.ink,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendErrorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.accentSoft,
  },
  sendErrorText: { color: colors.danger, fontSize: 12, flex: 1 },
  acceptBar: {
    padding: 16,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  acceptHint: { color: colors.inkSoft, fontSize: 13, marginBottom: 10 },
  acceptShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: radius.md, alignSelf: 'stretch' },
  acceptButton: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.md,
  },
  acceptText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));
