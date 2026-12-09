// components/Account/AccountScreen.tsx — the "home" tab for clients
import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import AppearanceToggle from '../ui/AppearanceToggle';
import { useAuth } from '../../context/AuthContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { gradients, radius, shadow } from '../../constants/theme';
import { unregisterPushAsync } from '../../lib/push';
import { centered, useResponsive } from '../../hooks/useResponsive';

export default function AccountScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { user, username, logout } = useAuth();
  const { isWide } = useResponsive();
  const name = username ?? user?.email?.split('@')[0] ?? 'there';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, isWide && centered(640)]}>
        <Animated.View entering={FadeInUp.duration(500)} style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.heading}>Hi, {name} 👋</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).springify().damping(14)}>
          <PressableScale scaleTo={0.98} haptic onPress={() => router.push('/chat')} style={styles.heroShadow}>
            <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="chatbubbles" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroTitle}>Want to work together?</Text>
                <Text style={styles.heroText}>Send a message about a commission, project or call.</Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
              <View style={styles.heroCircle} />
            </LinearGradient>
          </PressableScale>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).springify().damping(14)}>
          <PressableScale scaleTo={0.98} onPress={() => router.push('/post')} style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="images" size={18} color={colors.accent} />
            </View>
            <Text style={styles.rowText}>Browse the portfolio</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </PressableScale>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(260).duration(400)}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <AppearanceToggle />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(340).duration(400)}>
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
            <Text style={styles.logoutText}>Log Out</Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 100 },
  header: { alignItems: 'center', marginTop: 12, marginBottom: 24 },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.deep,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarLetter: { color: '#fff', fontWeight: '800', fontSize: 30 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.ink },
  email: { fontSize: 13, color: colors.muted, marginTop: 4 },
  heroShadow: { ...shadow.float, borderRadius: radius.lg, marginBottom: 12 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  heroText: { color: colors.deepSoft, fontSize: 13, marginTop: 2, lineHeight: 18 },
  heroCircle: {
    position: 'absolute',
    right: -30,
    bottom: -50,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(224,69,95,0.25)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  rowIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  rowText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 12 },
  logoutButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.accentSoft,
  },
  logoutText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
}));
