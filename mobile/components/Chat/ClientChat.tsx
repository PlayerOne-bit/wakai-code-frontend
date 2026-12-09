// components/Chat/ClientChat.tsx — a client's Chat tab.
// No thread yet → compose a request. Thread exists → the conversation
// (read-only with a "waiting" bar until the owner accepts).
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import api from '../../api/config';
import PressableScale from '../ui/PressableScale';
import ConversationView from './ConversationView';
import { avatarColor, initials } from './ChatListItem';
import { useSocket } from '../../context/SocketContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { gradients, radius, shadow, staggerDelay } from '../../constants/theme';
import { InboxThread } from '../../types/chat';
import { centered, useResponsive } from '../../hooks/useResponsive';

type Owner = { id: string; name: string };
type MeResponse = { thread: InboxThread | null; owner: Owner | null };

const STARTERS = [
  "Hi! I'd like to commission a project.",
  'Could we set up a quick call this week?',
  'Love your work — are you taking new clients?',
];

const MAX = 4000;

export default function ClientChat() {
  const styles = useStyles();
  const { isWide } = useResponsive();
  const { colors } = useTheme();
  const { socket } = useSocket();

  const [data, setData] = useState<MeResponse | null>(null);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const load = useCallback(async () => {
    try {
      const res = await api.get<MeResponse>('/api/threads/me');
      setData(res.data);
      setLoadError('');
    } catch (err: any) {
      setLoadError(err.response?.data?.error || 'Could not reach the server.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // The owner accepting (or a new preview) arrives live.
  useEffect(() => {
    if (!socket) return;
    const onThread = (t: InboxThread) =>
      setData(prev => (prev?.thread && prev.thread._id === t._id ? { ...prev, thread: { ...prev.thread, ...t } } : prev));
    socket.on('thread_updated', onThread);
    return () => {
      socket.off('thread_updated', onThread);
    };
  }, [socket]);

  async function sendRequest() {
    const body = text.trim();
    if (!body) {
      shake.set(
        withSequence(
          withTiming(-8, { duration: 50 }),
          withTiming(8, { duration: 50 }),
          withTiming(-5, { duration: 50 }),
          withTiming(0, { duration: 50 })
        )
      );
      return;
    }
    setSending(true);
    setSendError('');
    try {
      const res = await api.post<{ thread: InboxThread }>('/api/threads', { text: body });
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setText('');
      setData(prev => (prev ? { ...prev, thread: res.data.thread } : prev));
    } catch (err: any) {
      if (err.response?.status === 409 || err.response?.status === 403) {
        await load(); // thread changed elsewhere (another device, or blocked)
      } else {
        setSendError(err.response?.data?.error || 'Could not send your request.');
      }
    } finally {
      setSending(false);
    }
  }

  // ---- loading / error
  if (!data) {
    return (
      <SafeAreaView style={[styles.container, styles.center]} edges={['top']}>
        {loadError ? (
          <Animated.View entering={FadeIn} style={styles.center}>
            <Ionicons name="cloud-offline-outline" size={34} color={colors.muted} />
            <Text style={styles.muted}>{loadError}</Text>
            <PressableScale onPress={load} style={styles.retry} haptic>
              <Text style={styles.retryText}>Try again</Text>
            </PressableScale>
          </Animated.View>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </SafeAreaView>
    );
  }

  if (!data.owner) {
    return (
      <SafeAreaView style={[styles.container, styles.center]} edges={['top']}>
        <Ionicons name="construct-outline" size={34} color={colors.muted} />
        <Text style={styles.muted}>Messaging isn&apos;t set up yet. Check back soon.</Text>
      </SafeAreaView>
    );
  }

  // ---- blocked: no way to message
  if (data.thread?.status === 'blocked') {
    return (
      <SafeAreaView style={[styles.container, styles.center]} edges={['top']}>
        <Animated.View entering={FadeIn} style={styles.center}>
          <Ionicons name="lock-closed-outline" size={34} color={colors.muted} />
          <Text style={styles.muted}>Messaging is unavailable.</Text>
        </Animated.View>
      </SafeAreaView>
    );
  }

  // ---- active or waiting thread → conversation
  if (data.thread && (data.thread.status === 'pending' || data.thread.status === 'accepted')) {
    return (
      <Animated.View key={data.thread._id} entering={FadeIn.duration(300)} style={[{ flex: 1 }, isWide && centered(860)]}>
        <ConversationView
          otherId={data.owner.id}
          name={data.owner.name}
          threadId={data.thread._id}
          status={data.thread.status}
          isOwner={false}
          showBack={false}
          edges={['top']}
        />
      </Animated.View>
    );
  }

  // ---- no thread yet → request composer
  const owner = data.owner;
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Animated.View exiting={FadeOut} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={[styles.content, isWide && centered(680)]} keyboardShouldPersistTaps="handled">
            <Animated.View entering={FadeInUp.duration(450)} style={styles.hero}>
              <View style={[styles.ownerAvatar, { backgroundColor: avatarColor(owner.name) }]}>
                <Text style={styles.ownerInitials}>{initials(owner.name)}</Text>
              </View>
              <Text style={styles.heading}>Message {owner.name}</Text>
              <Text style={styles.sub}>
                Introduce yourself and what you have in mind. You can keep chatting once your request is accepted.
              </Text>
            </Animated.View>

            {data.thread && (
              <Animated.View entering={FadeInDown.delay(60).springify().damping(16)} style={styles.banner}>
                <Ionicons
                  name={data.thread.status === 'declined' ? 'close-circle-outline' : 'lock-closed-outline'}
                  size={18}
                  color={colors.inkSoft}
                />
                <Text style={styles.bannerText}>
                  {data.thread.status === 'declined'
                    ? 'Your last request was declined. You can send a new one after a short wait.'
                    : 'Your last conversation was closed. Send a new request to start again.'}
                </Text>
              </Animated.View>
            )}

            <Animated.View entering={FadeInDown.delay(120).springify().damping(16)} style={styles.chips}>
              {STARTERS.map((s, i) => (
                <Animated.View key={s} entering={FadeInDown.delay(160 + staggerDelay(i, 60)).springify().damping(16)}>
                  <PressableScale onPress={() => setText(s)} style={styles.chip} haptic scaleTo={0.96}>
                    <Text style={styles.chipText}>{s}</Text>
                  </PressableScale>
                </Animated.View>
              ))}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(260).springify().damping(16)} style={shakeStyle}>
              <TextInput
                style={styles.input}
                placeholder="Write your message…"
                placeholderTextColor={colors.muted}
                value={text}
                onChangeText={t => {
                  setText(t.slice(0, MAX));
                  if (sendError) setSendError('');
                }}
                multiline
              />
              <Text style={styles.counter}>{text.length}/{MAX}</Text>
            </Animated.View>

            {sendError ? (
              <Animated.View entering={FadeInDown.duration(200)} style={styles.errorRow}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{sendError}</Text>
              </Animated.View>
            ) : null}

            <Animated.View entering={FadeInDown.delay(320).springify().damping(16)}>
              <PressableScale onPress={sendRequest} disabled={sending} haptic style={styles.sendShadow}>
                <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sendButton}>
                  {sending ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="paper-plane" size={17} color="#fff" />
                      <Text style={styles.sendText}>Send request</Text>
                    </>
                  )}
                </LinearGradient>
              </PressableScale>
            </Animated.View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 32 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  retry: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  retryText: { color: colors.accent, fontWeight: '700' },
  content: { padding: 20, paddingBottom: 40 },
  hero: { alignItems: 'center', marginTop: 8, marginBottom: 20 },
  ownerAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    ...shadow.float,
  },
  ownerInitials: { color: '#fff', fontSize: 26, fontWeight: '800' },
  heading: { fontSize: 24, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  sub: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  chips: { gap: 8, marginBottom: 14 },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    marginBottom: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  bannerText: { flex: 1, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipText: { color: colors.inkSoft, fontSize: 14 },
  input: {
    minHeight: 130,
    maxHeight: 260,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  counter: { alignSelf: 'flex-end', fontSize: 11, color: colors.muted, marginTop: 4 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  sendShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: radius.md, marginTop: 16 },
  sendButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: radius.md,
  },
  sendText: { color: '#fff', fontWeight: '700', fontSize: 16 },
}));
