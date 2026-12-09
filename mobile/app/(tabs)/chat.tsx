// app/(tabs)/chat.tsx — owner inbox: pending requests + accepted conversations
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, LayoutChangeEvent, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutRight,
  LinearTransition,
  ZoomIn,
  ZoomOut,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import api from '../../api/config';
import ChatListItem from '../../components/Chat/ChatListItem';
import SwipeRow from '../../components/ui/SwipeRow';
import SearchField from '../../components/ui/SearchField';
import ConversationView from '../../components/Chat/ConversationView';
import { useResponsive } from '../../hooks/useResponsive';
import ClientChat from '../../components/Chat/ClientChat';
import PressableScale from '../../components/ui/PressableScale';
import Skeleton from '../../components/ui/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius, shadow, staggerDelay } from '../../constants/theme';
import { ChatMessage, InboxThread, ThreadStatus } from '../../types/chat';
import { ThreadAction, openThreadMenu, runThreadAction } from '../../lib/threadActions';

type Tab = 'requests' | 'messages' | 'archived';
const TABS: Tab[] = ['requests', 'messages', 'archived'];
const TAB_LABEL: Record<Tab, string> = { requests: 'Requests', messages: 'Messages', archived: 'Archived' };
const TAB_STATUSES: Record<Tab, ThreadStatus[]> = {
  requests: ['pending'],
  messages: ['accepted'],
  archived: ['declined', 'closed', 'blocked'],
};
const EMPTY: Record<Tab, { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; text: string }> = {
  requests: { icon: 'mail-open-outline', title: 'No pending requests', text: 'New client requests will show up here.' },
  messages: { icon: 'chatbubbles-outline', title: 'No conversations yet', text: 'Accept a request to start chatting.' },
  archived: { icon: 'archive-outline', title: 'Nothing archived', text: 'Declined, closed and blocked conversations land here. Long-press any of them for options.' },
};

const byRecent = (a: InboxThread, b: InboxThread) =>
  new Date(b.lastMessageAt ?? b.createdAt).getTime() -
  new Date(a.lastMessageAt ?? a.createdAt).getTime();

function OwnerInbox() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const [threads, setThreads] = useState<InboxThread[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('requests');
  const [segmentWidth, setSegmentWidth] = useState(0);
  // Wide windows: the open conversation shows beside the list.
  const { isWide } = useResponsive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  // Server matches for message text, tagged with the query they answer so a
  // stale response never shows under a newer search.
  const [hitsState, setHitsState] = useState<{ q: string; hits: Record<string, string> }>({ q: '', hits: {} });
  const [online, setOnline] = useState<Record<string, boolean>>({});

  // Message-text search runs on the server, debounced.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => {
      api
        .get<{ clientId: string; snippet: string }[]>('/api/threads/search', { params: { q } })
        .then(res => setHitsState({ q, hits: Object.fromEntries(res.data.map(h => [h.clientId, h.snippet])) }))
        .catch(() => setHitsState({ q, hits: {} }));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    try {
      const res = await api.get<InboxThread[]>('/api/threads');
      setThreads(res.data.sort(byRecent));
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not load your inbox.');
      setThreads(prev => prev ?? []);
    }
  }, []);

  // Refetch whenever the tab regains focus (e.g. back from a conversation,
  // which marks its messages read on the server).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // Live updates
  useEffect(() => {
    if (!socket) return;

    const onThread = (t: InboxThread) => {
      setThreads(prev => {
        const list = prev ?? [];
        const existing = list.find(x => x._id === t._id);
        const merged = { ...existing, ...t, unreadCount: t.unreadCount ?? existing?.unreadCount ?? 0 };
        return [merged, ...list.filter(x => x._id !== t._id)].sort(byRecent);
      });
    };

    const onMessage = (m: ChatMessage) => {
      if (m.senderId === user?.id) return;
      setThreads(prev =>
        prev?.map(t =>
          t.clientId === m.senderId ? { ...t, unreadCount: (t.unreadCount ?? 0) + 1 } : t
        ) ?? prev
      );
    };

    const onPresence = (p: { userId: string; online: boolean }) =>
      setOnline(prev => ({ ...prev, [p.userId]: p.online }));

    socket.on('thread_updated', onThread);
    socket.on('receive_message', onMessage);
    socket.on('presence', onPresence);
    return () => {
      socket.off('thread_updated', onThread);
      socket.off('receive_message', onMessage);
      socket.off('presence', onPresence);
    };
  }, [socket, user?.id]);

  // Who's online right now, for everyone in the inbox.
  const clientIdsKey = (threads ?? []).map(t => t.clientId).join(',');
  useEffect(() => {
    if (!socket || !connected || !clientIdsKey) return;
    socket.emit('presence_query', { userIds: clientIdsKey.split(',') }, (r: { online: Record<string, boolean> }) =>
      setOnline(r?.online ?? {})
    );
  }, [socket, connected, clientIdsKey]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  // Optimistically moves the row to its new tab; reverts if the server refuses.
  async function act(thread: InboxThread, action: ThreadAction) {
    const optimistic: Record<ThreadAction, ThreadStatus> = {
      accept: 'accepted',
      decline: 'declined',
      close: 'closed',
      reopen: 'accepted',
      block: 'blocked',
      unblock: 'closed',
    };
    const previous = thread.status;
    setThreads(prev => prev?.map(t => (t._id === thread._id ? { ...t, status: optimistic[action] } : t)) ?? prev);
    try {
      const updated = await runThreadAction(thread._id, action);
      setThreads(prev => prev?.map(t => (t._id === thread._id ? { ...t, ...updated } : t)) ?? prev);
    } catch (err: any) {
      setThreads(prev => prev?.map(t => (t._id === thread._id ? { ...t, status: previous } : t)) ?? prev);
      setError(err.response?.data?.error || `Could not ${action} this conversation.`);
    }
  }

  function openThread(thread: InboxThread) {
    if (isWide) {
      setSelectedId(thread._id);
      // Opening it marks it read on the server; reflect that right away.
      setThreads(prev => prev?.map(t => (t._id === thread._id ? { ...t, unreadCount: 0 } : t)) ?? prev);
      return;
    }
    router.push({
      pathname: '/conversation/[id]',
      params: {
        id: thread.clientId,
        name: thread.clientName,
        threadId: thread._id,
        status: thread.status,
      },
    });
  }

  const list = threads ?? [];
  const pendingCount = list.filter(t => t.status === 'pending').length;
  const unreadTotal = list
    .filter(t => t.status === 'accepted')
    .reduce((n, t) => n + (t.unreadCount ?? 0), 0);
  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const messageHits = hitsState.q === query.trim() ? hitsState.hits : {};
  // Searching looks across every tab: name, latest message, or any message text.
  const visibleThreads = searching
    ? list.filter(
        t => t.clientName.toLowerCase().includes(q) || t.lastMessage.toLowerCase().includes(q) || messageHits[t.clientId]
      )
    : list.filter(t => TAB_STATUSES[activeTab].includes(t.status));
  const tabIndex = TABS.indexOf(activeTab);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withSpring(tabIndex * segmentWidth, {
          damping: 18,
          stiffness: 220,
        }),
      },
    ],
  }));

  const listView = (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Inbox</Text>
          <View style={[styles.liveDot, { backgroundColor: connected ? colors.success : colors.muted }]} />
        </View>
        <Text style={styles.subheading}>
          {pendingCount > 0
            ? `${pendingCount} new request${pendingCount > 1 ? 's' : ''}`
            : unreadTotal > 0
            ? `${unreadTotal} unread message${unreadTotal > 1 ? 's' : ''}`
            : 'All caught up'}
        </Text>
      </Animated.View>

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Search names and messages"
        style={styles.search}
      />

      {!searching && (
      <View
        style={styles.segment}
        onLayout={(e: LayoutChangeEvent) => setSegmentWidth((e.nativeEvent.layout.width - 8) / TABS.length)}
      >
        {segmentWidth > 0 && (
          <Animated.View style={[styles.indicator, { width: segmentWidth }, indicatorStyle]} />
        )}
        {TABS.map(tab => {
          const active = activeTab === tab;
          const count = tab === 'requests' ? pendingCount : tab === 'messages' ? unreadTotal : 0;
          return (
            <PressableScale
              key={tab}
              style={styles.segmentButton}
              scaleTo={0.97}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {TAB_LABEL[tab]}
              </Text>
              {count > 0 && (
                <Animated.View entering={ZoomIn.springify()} exiting={ZoomOut} style={styles.badge}>
                  <Text style={styles.badgeText}>{count}</Text>
                </Animated.View>
              )}
            </PressableScale>
          );
        })}
      </View>
      )}

      {error ? (
        <Animated.View entering={FadeInDown} style={styles.errorBar}>
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </Animated.View>
      ) : null}

      {threads === null ? (
        <View style={styles.listContent}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.skeletonRow}>
              <Skeleton style={{ width: 48, height: 48, borderRadius: 24 }} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Skeleton style={{ width: '45%', height: 14 }} />
                <Skeleton style={{ width: '80%', height: 12, marginTop: 8 }} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Animated.FlatList
          key={searching ? 'search' : activeTab}
          data={visibleThreads}
          keyExtractor={item => item._id}
          contentContainerStyle={styles.listContent}
          itemLayoutAnimation={LinearTransition.springify().damping(18)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          renderItem={({ item, index }) => (
            <Animated.View
              entering={FadeInDown.delay(staggerDelay(index, 70)).springify().damping(16)}
              exiting={FadeOutRight.duration(260)}
            >
              {item.status === 'pending' ? (
                // Swipe right to accept, left to decline.
                <SwipeRow
                  left={{ label: 'Accept', icon: 'checkmark', color: colors.success, onTrigger: () => act(item, 'accept') }}
                  right={{ label: 'Decline', icon: 'close', color: colors.muted, onTrigger: () => act(item, 'decline') }}
                >
                  <ChatListItem
                    thread={item}
                    style={[{ marginBottom: 0 }, isWide && selectedId === item._id && styles.selectedRow]}
                    onPress={() => openThread(item)}
                    onLongPress={() => openThreadMenu(item.clientName, item.status, action => act(item, action))}
                    onAccept={() => act(item, 'accept')}
                    onDecline={() => act(item, 'decline')}
                  />
                </SwipeRow>
              ) : (
                <ChatListItem
                  thread={item}
                  style={isWide && selectedId === item._id ? styles.selectedRow : undefined}
                  online={online[item.clientId]}
                  previewOverride={searching && !item.lastMessage.toLowerCase().includes(q) ? messageHits[item.clientId] : undefined}
                  onPress={() => openThread(item)}
                  onLongPress={() => openThreadMenu(item.clientName, item.status, action => act(item, action))}
                />
              )}
            </Animated.View>
          )}
          ListEmptyComponent={
            <Animated.View entering={FadeIn.delay(200)} style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name={EMPTY[activeTab].icon} size={30} color={colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>{searching ? 'No matches' : EMPTY[activeTab].title}</Text>
              <Text style={styles.emptyText}>
                {searching ? `Nothing found for "${query.trim()}".` : EMPTY[activeTab].text}
              </Text>
            </Animated.View>
          }
        />
      )}
    </SafeAreaView>
  );

  if (!isWide) return listView;

  const selected = list.find(t => t._id === selectedId) ?? null;
  return (
    <View style={styles.split}>
      <View style={styles.listPane}>{listView}</View>
      <View style={styles.detailPane}>
        {selected ? (
          <ConversationView
            key={selected._id}
            otherId={selected.clientId}
            name={selected.clientName}
            threadId={selected._id}
            status={selected.status}
            isOwner
            showBack={false}
            edges={['top']}
          />
        ) : (
          <Animated.View entering={FadeIn.duration(300)} style={styles.placeholder}>
            <View style={styles.emptyIcon}>
              <Ionicons name="chatbubbles-outline" size={30} color={colors.accent} />
            </View>
            <Text style={styles.emptyTitle}>Select a conversation</Text>
            <Text style={styles.emptyText}>Pick a request or chat on the left to open it here.</Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

// Owner: inbox of requests and conversations. Client: their one chat with the owner.
export default function ChatTab() {
  const { isOwner } = useAuth();
  return isOwner ? <OwnerInbox /> : <ClientChat />;
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { fontSize: 26, fontWeight: '800', color: colors.ink },
  liveDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  subheading: { fontSize: 13, color: colors.muted, marginTop: 2 },
  search: { marginHorizontal: 16, marginBottom: 10 },
  split: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  listPane: { width: 400, borderRightWidth: 1, borderRightColor: colors.border },
  detailPane: { flex: 1 },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  selectedRow: { borderWidth: 2, borderColor: colors.accent },
  segment: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 4,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    ...shadow.card,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  segmentText: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  segmentTextActive: { color: colors.ink },
  badge: {
    marginLeft: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginTop: 4,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 100 },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  emptyText: { fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center' },
}));
