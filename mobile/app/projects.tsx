// app/projects.tsx — owner's project tracker (feeds dashboard earnings)
import React, { useCallback, useState } from 'react';
import { View, Text, Alert, Platform, RefreshControl, LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutLeft,
  LinearTransition,
  ZoomIn,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import api from '../api/config';
import PressableScale from '../components/ui/PressableScale';
import Skeleton from '../components/ui/Skeleton';
import ProjectSheet from '../components/Projects/ProjectSheet';
import SwipeRow from '../components/ui/SwipeRow';
import { makeStyles, useTheme } from '../context/ThemeContext';
import { radius, shadow, staggerDelay } from '../constants/theme';
import { Project, ProjectInput, ProjectStatus } from '../types/project';
import { InboxThread } from '../types/chat';
import { relativeTime } from '../utils/time';

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function ProjectRow({
  project,
  onPress,
  onToggle,
  onLongPress,
}: {
  project: Project;
  onPress: () => void;
  onToggle: () => void;
  onLongPress: () => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const done = project.status === 'completed';

  return (
    <PressableScale style={[styles.row, { marginBottom: 0 }]} onPress={onPress} onLongPress={onLongPress} delayLongPress={350} scaleTo={0.98}>
      <PressableScale
        onPress={onToggle}
        style={[styles.check, done && styles.checkDone]}
        scaleTo={0.8}
        hitSlop={8}
        accessibilityLabel={done ? 'Mark as active' : 'Mark as completed'}
      >
        {done && (
          <Animated.View entering={ZoomIn.springify().damping(10)}>
            <Ionicons name="checkmark" size={16} color="#fff" />
          </Animated.View>
        )}
      </PressableScale>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, done && styles.rowTitleDone]} numberOfLines={1}>
          {project.title}
        </Text>
        <View style={styles.metaRow}>
          {project.clientId ? <Ionicons name="link" size={12} color={colors.muted} /> : null}
          <Text style={styles.rowMeta} numberOfLines={1}>
            {[project.clientName, done && project.completedAt ? `done ${relativeTime(project.completedAt)}` : null]
              .filter(Boolean)
              .join(' · ') || 'No client'}
          </Text>
        </View>
      </View>
      <Text style={[styles.rowAmount, done && { color: colors.success }]}>{money(project.amount)}</Text>
    </PressableScale>
  );
}

export default function ProjectsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  // Opened from a chat: ?clientId=…&clientName=…[&new=1]
  const params = useLocalSearchParams<{ clientId?: string; clientName?: string; new?: string }>();
  const [clientFilter, setClientFilter] = useState<{ id: string; name: string } | null>(
    params.clientId ? { id: params.clientId, name: params.clientName ?? 'this client' } : null
  );
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [clients, setClients] = useState<string[]>([]);
  const [tab, setTab] = useState<ProjectStatus>('active');
  const [segment, setSegment] = useState(0);
  // "+ Project" from a chat opens the form straight away, client filled in.
  const [sheet, setSheet] = useState<{ open: boolean; project: Project | null }>({
    open: params.new === '1',
    project: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([
        api.get<Project[]>('/api/projects'),
        api.get<InboxThread[]>('/api/threads').catch(() => ({ data: [] as InboxThread[] })),
      ]);
      setProjects(p.data);
      // Clients you've talked to — quick picks in the form.
      setClients([...new Set(t.data.filter(x => x.status === 'accepted' || x.status === 'closed').map(x => x.clientName))]);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not load projects.');
      setProjects(prev => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const all = projects ?? [];
  const list = clientFilter ? all.filter(p => p.clientId === clientFilter.id) : all;
  const visible = list.filter(p => p.status === tab);
  const activeTotal = list.filter(p => p.status === 'active').reduce((n, p) => n + p.amount, 0);
  const earned = list.filter(p => p.status === 'completed').reduce((n, p) => n + p.amount, 0);
  const counts = { active: list.filter(p => p.status === 'active').length, completed: list.filter(p => p.status === 'completed').length };

  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(tab === 'active' ? 0 : segment, { damping: 18, stiffness: 220 }) }],
  }));

  function replace(updated: Project) {
    setProjects(prev => {
      const rest = (prev ?? []).filter(p => p._id !== updated._id);
      return [updated, ...rest];
    });
  }

  async function save(input: ProjectInput) {
    const editing = sheet.project;
    const res = editing
      ? await api.put<Project>(`/api/projects/${editing._id}`, input)
      : await api.post<Project>('/api/projects', input);
    replace(res.data);
    setTab(res.data.status);
    setSheet({ open: false, project: null });
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  async function toggle(project: Project) {
    const next: ProjectStatus = project.status === 'active' ? 'completed' : 'active';
    // Optimistic: the row slides out of this tab right away.
    replace({ ...project, status: next, completedAt: next === 'completed' ? new Date().toISOString() : null });
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      const res = await api.put<Project>(`/api/projects/${project._id}`, { status: next });
      replace(res.data);
    } catch (err: any) {
      replace(project);
      setError(err.response?.data?.error || 'Could not update the project.');
    }
  }

  function confirmDelete(project: Project) {
    Alert.alert(`Delete "${project.title}"?`, 'This removes it from your earnings too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSheet({ open: false, project: null });
          const before = projects;
          setProjects(prev => prev?.filter(p => p._id !== project._id) ?? prev);
          try {
            await api.delete(`/api/projects/${project._id}`);
          } catch (err: any) {
            setProjects(before);
            setError(err.response?.data?.error || 'Could not delete the project.');
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <PressableScale onPress={goBack} style={styles.iconButton} scaleTo={0.85} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </PressableScale>
        <Text style={styles.headerTitle}>Projects</Text>
        <PressableScale
          onPress={() => setSheet({ open: true, project: null })}
          style={styles.addButton}
          scaleTo={0.85}
          haptic
          accessibilityLabel="Add project"
        >
          <Ionicons name="add" size={22} color="#fff" />
        </PressableScale>
      </View>

      <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.summary}>
        <View style={styles.summaryBlock}>
          <Text style={styles.summaryValue}>{money(activeTotal)}</Text>
          <Text style={styles.summaryLabel}>In progress</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryBlock}>
          <Text style={[styles.summaryValue, { color: colors.success }]}>{money(earned)}</Text>
          <Text style={styles.summaryLabel}>Earned</Text>
        </View>
      </Animated.View>

      {clientFilter && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.filterRow}>
          <PressableScale onPress={() => setClientFilter(null)} style={styles.filterChip} haptic scaleTo={0.94}>
            <Ionicons name="person" size={13} color="#fff" />
            <Text style={styles.filterText}>{clientFilter.name}</Text>
            <Ionicons name="close" size={14} color="#fff" />
          </PressableScale>
          <Text style={styles.filterHint}>Showing only their projects</Text>
        </Animated.View>
      )}

      <View style={styles.segment} onLayout={(e: LayoutChangeEvent) => setSegment((e.nativeEvent.layout.width - 8) / 2)}>
        {segment > 0 && <Animated.View style={[styles.indicator, { width: segment }, indicator]} />}
        {(['active', 'completed'] as const).map(s => (
          <PressableScale key={s} style={styles.segmentButton} onPress={() => setTab(s)} scaleTo={0.97}>
            <Text style={[styles.segmentText, tab === s && styles.segmentTextActive]}>
              {s === 'active' ? 'Active' : 'Completed'} · {counts[s]}
            </Text>
          </PressableScale>
        ))}
      </View>

      {error ? (
        <Animated.View entering={FadeIn} style={styles.errorBar}>
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </Animated.View>
      ) : null}

      {projects === null ? (
        <View style={styles.listContent}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.row}>
              <Skeleton style={{ width: 26, height: 26, borderRadius: 13 }} />
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton style={{ width: '60%', height: 14 }} />
                <Skeleton style={{ width: '35%', height: 11 }} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Animated.FlatList
          key={tab}
          data={visible}
          keyExtractor={p => p._id}
          contentContainerStyle={styles.listContent}
          itemLayoutAnimation={LinearTransition.springify().damping(18)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
              tintColor={colors.accent}
            />
          }
          renderItem={({ item, index }) => (
            <Animated.View
              entering={FadeInDown.delay(staggerDelay(index, 50)).springify().damping(16)}
              exiting={FadeOutLeft.duration(220)}
            >
              <SwipeRow
                left={
                  item.status === 'active'
                    ? { label: 'Done', icon: 'checkmark-done', color: colors.success, onTrigger: () => toggle(item) }
                    : { label: 'Reopen', icon: 'refresh', color: '#7a5af8', onTrigger: () => toggle(item) }
                }
                right={{ label: 'Delete', icon: 'trash', color: colors.danger, onTrigger: () => confirmDelete(item) }}
              >
                <ProjectRow
                  project={item}
                  onPress={() => setSheet({ open: true, project: item })}
                  onToggle={() => toggle(item)}
                  onLongPress={() => confirmDelete(item)}
                />
              </SwipeRow>
            </Animated.View>
          )}
          ListEmptyComponent={
            <Animated.View entering={FadeIn.delay(150)} style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name={tab === 'active' ? 'cube-outline' : 'trophy-outline'} size={28} color={colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>{tab === 'active' ? 'No active projects' : 'Nothing completed yet'}</Text>
              <Text style={styles.emptyText}>
                {tab === 'active'
                  ? 'Tap + to track a commission or client job.'
                  : 'Tick the circle on a project when it’s done — it’ll count toward earnings.'}
              </Text>
            </Animated.View>
          }
          ListFooterComponent={
            visible.length > 0 ? <Text style={styles.footerHint}>Swipe right to complete · swipe left to delete · tap to edit</Text> : undefined
          }
        />
      )}

      <ProjectSheet
        visible={sheet.open}
        project={sheet.project}
        clientSuggestions={clients}
        presetClientName={clientFilter?.name}
        onClose={() => setSheet({ open: false, project: null })}
        onSave={save}
        onDelete={sheet.project ? () => confirmDelete(sheet.project!) : undefined}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  iconButton: { padding: 6 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    ...shadow.card,
  },
  summary: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 12,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  summaryBlock: { flex: 1, alignItems: 'center' },
  summaryDivider: { width: 1, backgroundColor: colors.border },
  summaryValue: { fontSize: 20, fontWeight: '800', color: colors.ink },
  summaryLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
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
  segmentButton: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  segmentText: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  segmentTextActive: { color: colors.ink },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 4,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 60 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginBottom: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkDone: { backgroundColor: colors.success, borderColor: colors.success },
  rowTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  rowTitleDone: { color: colors.inkSoft },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  rowMeta: { fontSize: 12, color: colors.muted, flexShrink: 1 },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 10 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  filterText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  filterHint: { color: colors.muted, fontSize: 12 },
  rowAmount: { fontSize: 15, fontWeight: '800', color: colors.ink },
  empty: { alignItems: 'center', marginTop: 50, paddingHorizontal: 32 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  emptyText: { fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center', lineHeight: 18 },
  footerHint: { textAlign: 'center', fontSize: 12, color: colors.muted, marginTop: 4 },
}));
