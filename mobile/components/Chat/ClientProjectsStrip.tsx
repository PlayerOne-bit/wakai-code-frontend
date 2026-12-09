// components/Chat/ClientProjectsStrip.tsx — owner-only bar under a chat
// header: this client's projects at a glance, plus a quick "+ Project".
import React, { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import api from '../../api/config';
import PressableScale from '../ui/PressableScale';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius } from '../../constants/theme';
import { Project } from '../../types/project';

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export default function ClientProjectsStrip({ clientId, clientName }: { clientId: string; clientName: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [projects, setProjects] = useState<Project[] | null>(null);

  // Refetch on focus so a project added via "+ Project" shows on return.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      api
        .get<Project[]>('/api/projects', { params: { clientId } })
        .then(res => !cancelled && setProjects(res.data))
        .catch(() => !cancelled && setProjects([]));
      return () => {
        cancelled = true;
      };
    }, [clientId])
  );

  if (projects === null) return null;

  const active = projects.filter(p => p.status === 'active').length;
  const earned = projects.filter(p => p.status === 'completed').reduce((n, p) => n + p.amount, 0);
  const open = (extra: Record<string, string> = {}) =>
    router.push({ pathname: '/projects', params: { clientId, clientName, ...extra } });

  return (
    <Animated.View entering={FadeInDown.duration(250)} style={styles.strip}>
      <PressableScale
        style={styles.summary}
        onPress={() => open()}
        disabled={projects.length === 0}
        scaleTo={0.98}
        accessibilityLabel={`${clientName}'s projects`}
      >
        <Ionicons name="cube-outline" size={15} color={colors.inkSoft} />
        <Text style={styles.summaryText} numberOfLines={1}>
          {projects.length === 0
            ? 'No projects yet'
            : `${projects.length} project${projects.length === 1 ? '' : 's'}${active ? ` · ${active} active` : ''}`}
        </Text>
        {earned > 0 && <Text style={[styles.earned, { color: colors.success }]}>{money(earned)} earned</Text>}
        {projects.length > 0 && <Ionicons name="chevron-forward" size={14} color={colors.muted} />}
      </PressableScale>
      <PressableScale style={styles.addButton} onPress={() => open({ new: '1' })} haptic scaleTo={0.92}>
        <Ionicons name="add" size={15} color={colors.accent} />
        <Text style={[styles.addText, { color: colors.accent }]}>Project</Text>
      </PressableScale>
    </Animated.View>
  );
}

const useStyles = makeStyles(colors => ({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  summary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryText: { fontSize: 13, color: colors.inkSoft, fontWeight: '600', flexShrink: 1 },
  earned: { fontSize: 13, fontWeight: '700' },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  addText: { fontSize: 13, fontWeight: '700' },
}));
