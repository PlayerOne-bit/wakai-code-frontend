// components/Chat/ClientProjectsPanel.tsx — for clients: the projects the
// owner linked to them, under the chat header. Collapsed to a summary; tap
// to expand. Updates live when the owner changes one.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeOutUp, LinearTransition, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import api from '../../api/config';
import PressableScale from '../ui/PressableScale';
import { useSocket } from '../../context/SocketContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius, staggerDelay } from '../../constants/theme';

type ClientProject = { _id: string; title: string; amount: number; status: 'active' | 'completed'; completedAt: string | null };

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export default function ClientProjectsPanel() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { socket } = useSocket();
  const [projects, setProjects] = useState<ClientProject[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    api
      .get<ClientProject[]>('/api/projects/mine')
      .then(res => setProjects(res.data))
      .catch(() => setProjects(prev => prev ?? []));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (!socket) return;
    socket.on('projects_updated', load);
    return () => {
      socket.off('projects_updated', load);
    };
  }, [socket, load]);

  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: withSpring(open ? '180deg' : '0deg', { damping: 14 }) }],
  }));

  // Nothing linked yet: stay out of the way.
  if (!projects || projects.length === 0) return null;

  const active = projects.filter(p => p.status === 'active').length;

  return (
    <Animated.View entering={FadeInDown.duration(250)} layout={LinearTransition.springify().damping(18)} style={styles.panel}>
      <PressableScale onPress={() => setOpen(o => !o)} style={styles.head} scaleTo={0.98} accessibilityRole="button">
        <Ionicons name="cube-outline" size={15} color={colors.inkSoft} />
        <Text style={styles.headText}>
          Your projects · {projects.length}
          {active ? ` · ${active} in progress` : ''}
        </Text>
        <Animated.View style={chevron}>
          <Ionicons name="chevron-down" size={16} color={colors.muted} />
        </Animated.View>
      </PressableScale>

      {open && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutUp.duration(150)} style={styles.list}>
          {projects.map((p, i) => (
            <Animated.View key={p._id} entering={FadeInDown.delay(staggerDelay(i, 40)).duration(220)} style={styles.row}>
              <View style={[styles.status, p.status === 'completed' ? { backgroundColor: colors.success } : styles.statusActive]}>
                {p.status === 'completed' && <Ionicons name="checkmark" size={11} color="#fff" />}
              </View>
              <Text style={styles.title} numberOfLines={1}>{p.title}</Text>
              <Text style={styles.state}>{p.status === 'completed' ? 'Done' : 'In progress'}</Text>
              {p.amount > 0 && <Text style={styles.amount}>{money(p.amount)}</Text>}
            </Animated.View>
          ))}
        </Animated.View>
      )}
    </Animated.View>
  );
}

const useStyles = makeStyles(colors => ({
  panel: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9 },
  headText: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.inkSoft },
  list: { paddingBottom: 8, gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  status: { width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  statusActive: { borderWidth: 2, borderColor: colors.accent },
  title: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
  state: { fontSize: 12, color: colors.muted },
  amount: { fontSize: 13, fontWeight: '700', color: colors.ink },
}));
