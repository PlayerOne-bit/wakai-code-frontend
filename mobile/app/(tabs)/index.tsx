// app/(tabs)/index.tsx
import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import api from '../../api/config';
import { useAuth } from '../../context/AuthContext';
import PressableScale from '../../components/ui/PressableScale';
import AnimatedNumber from '../../components/ui/AnimatedNumber';
import Skeleton from '../../components/ui/Skeleton';
import AppearanceToggle from '../../components/ui/AppearanceToggle';
import AccountScreen from '../../components/Account/AccountScreen';
import { unregisterPushAsync } from '../../lib/push';
import EarningsChart, { MonthAmount } from '../../components/Dashboard/EarningsChart';
import { gradients, radius, shadow, staggerDelay } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { MAX_CONTENT, centered, useResponsive } from '../../hooks/useResponsive';

type Stats = {
  posts: number;
  likes: number;
  comments: number;
  projects: number;
  activeProjects: number;
  clients: number;
  contacts: number;
  openRequests: number;
  unreadMessages: number;
  earnings: number;
  earningsThisMonth: number;
  earningsByMonth: MonthAmount[];
};

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type NumericKey = 'posts' | 'likes' | 'comments' | 'projects' | 'clients' | 'openRequests' | 'unreadMessages';

// Icons are decorative; every tile is labelled in text.
const STAT_TILES: {
  key: NumericKey;
  label: string;
  icon: IconName;
  tint: string;
  href?: '/projects' | '/chat';
  sub?: (s: Stats) => string | null;
}[] = [
  { key: 'projects', label: 'Projects', icon: 'cube', tint: '#7a5af8', href: '/projects', sub: s => `${s.activeProjects} active` },
  { key: 'clients', label: 'Paying clients', icon: 'people', tint: '#2fa36b', href: '/chat', sub: s => `${s.contacts} contact${s.contacts === 1 ? '' : 's'}` },
  { key: 'openRequests', label: 'Open requests', icon: 'mail-unread', tint: '#d97706', href: '/chat' },
  { key: 'unreadMessages', label: 'Unread', icon: 'chatbubble-ellipses', tint: '#2f80ed', href: '/chat' },
  { key: 'posts', label: 'Posts', icon: 'images', tint: '#e0455f' },
  { key: 'likes', label: 'Likes', icon: 'heart', tint: '#f04a7a', sub: s => `${s.comments} comments` },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function StatCard({
  label,
  value,
  icon,
  tint,
  index,
  loading,
  full,
  sub,
  onPress,
  wide,
}: {
  label: string;
  value: number;
  icon: IconName;
  tint: string;
  index: number;
  loading: boolean;
  full?: boolean;
  sub?: string | null;
  onPress?: () => void;
  wide?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={FadeInDown.delay(200 + staggerDelay(index, 70)).springify().damping(15)}
      style={[styles.cardWrap, wide && styles.cardWrapWide, full && !wide && styles.cardWrapFull]}
    >
      <PressableScale style={styles.card} scaleTo={0.96} onPress={onPress} disabled={!onPress} haptic={!!onPress}>
        <View style={styles.cardTop}>
          <View style={[styles.iconBadge, { backgroundColor: tint + '1a' }]}>
            <Ionicons name={icon} size={18} color={tint} />
          </View>
          {onPress && <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
        </View>
        {loading ? (
          <Skeleton style={{ width: 48, height: 24, marginTop: 4 }} />
        ) : (
          <AnimatedNumber value={value} style={styles.cardValue} />
        )}
        <Text style={styles.cardLabel}>{label}</Text>
        {sub && !loading ? <Text style={styles.cardSub}>{sub}</Text> : null}
      </PressableScale>
    </Animated.View>
  );
}

function DashboardScreen() {
  const styles = useStyles();
  const { isWide } = useResponsive();
  const { colors } = useTheme();
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(() => {
    return api
      .get('/api/dashboard/stats', {
        params: { tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
      })
      .then(res => setStats(res.data))
      .catch(err => console.error(err));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const name = user?.email?.split('@')[0] ?? 'there';
  const loading = stats === null;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, isWide && centered(MAX_CONTENT)]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      >
        <Animated.View entering={FadeInUp.duration(500)} style={styles.header}>
          <View>
            <Text style={styles.greeting}>{greeting()},</Text>
            <Text style={styles.heading}>{name} 👋</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).springify().damping(14)}>
          <PressableScale scaleTo={0.98} style={styles.heroShadow} haptic onPress={() => router.push('/projects')}>
            <LinearGradient
              colors={gradients.hero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.heroTop}>
                <Text style={styles.heroLabel}>Total earnings</Text>
                <View style={styles.heroChip}>
                  <Ionicons name="trending-up" size={12} color="#fff" />
                  <Text style={styles.heroChipText}>
                    {stats && stats.earningsThisMonth > 0
                      ? `+$${stats.earningsThisMonth.toLocaleString()} this month`
                      : 'All time'}
                  </Text>
                </View>
              </View>
              {loading ? (
                <Skeleton style={{ width: 160, height: 38, marginTop: 8, opacity: 0.3 }} />
              ) : (
                <AnimatedNumber
                  value={stats.earnings ?? 0}
                  duration={1200}
                  format={n => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  style={styles.heroValue}
                />
              )}
              <Text style={styles.heroHint}>
                {stats ? `${stats.activeProjects} active project${stats.activeProjects === 1 ? '' : 's'} · tap to manage` : ' '}
              </Text>
              <View style={styles.heroCircle} />
              <View style={styles.heroCircleSmall} />
            </LinearGradient>
          </PressableScale>
        </Animated.View>

        <Text style={styles.sectionTitle}>Overview</Text>

        <View style={styles.grid}>
          {STAT_TILES.map((t, i) => (
            <StatCard
              key={t.key}
              index={i}
              label={t.label}
              icon={t.icon}
              tint={t.tint}
              value={stats?.[t.key] ?? 0}
              loading={loading}
              full={i === STAT_TILES.length - 1 && STAT_TILES.length % 2 === 1}
              sub={stats && t.sub ? t.sub(stats) : null}
              onPress={t.href ? () => router.push(t.href!) : undefined}
              wide={isWide}
            />
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(560).springify().damping(16)} style={{ marginTop: 4 }}>
          <EarningsChart data={stats?.earningsByMonth ?? null} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(600).duration(400)}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <AppearanceToggle />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(680).duration(400)}>
          <PressableScale
            style={styles.logoutButton}
            haptic
            onPress={async () => {
              await unregisterPushAsync();
              await logout();
              router.replace('/login');
            }}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.accent} />
            <Text style={styles.logoutButtonText}>Log Out</Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Owner sees their dashboard; clients get a simple account screen.
export default function HomeTab() {
  const { isOwner } = useAuth();
  return isOwner ? <DashboardScreen /> : <AccountScreen />;
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    marginTop: 4,
  },
  greeting: { fontSize: 14, color: colors.muted },
  heading: { fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: 2 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.deep,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: { color: '#fff', fontWeight: '700', fontSize: 18 },
  heroShadow: { ...shadow.float, borderRadius: radius.lg },
  hero: { borderRadius: radius.lg, padding: 20, overflow: 'hidden', minHeight: 130 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { color: colors.deepSoft, fontSize: 14, fontWeight: '600' },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  heroChipText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 38, fontWeight: '800', marginTop: 10, letterSpacing: -0.5 },
  heroCircle: {
    position: 'absolute',
    right: -40,
    bottom: -60,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(224,69,95,0.25)',
  },
  heroCircleSmall: {
    position: 'absolute',
    right: 60,
    bottom: -30,
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  cardWrap: { width: '48%', marginBottom: 12 },
  cardWrapWide: { width: '32%' },
  cardWrapFull: { width: '100%' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 16,
    ...shadow.card,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardSub: { fontSize: 11, color: colors.muted, marginTop: 2 },
  heroHint: { color: colors.deepSoft, fontSize: 12, marginTop: 6, opacity: 0.85 },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardValue: { fontSize: 24, fontWeight: '800', color: colors.ink },
  cardLabel: { fontSize: 13, color: colors.muted, marginTop: 2 },
  logoutButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  logoutButtonText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
}));
