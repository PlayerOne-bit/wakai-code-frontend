// app/edit-profile.tsx — owner edits name, bio, roles and highlight stats
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutLeft,
  LinearTransition,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';
import api from '../api/config';
import PressableScale from '../components/ui/PressableScale';
import { makeStyles, useTheme } from '../context/ThemeContext';
import { gradients, radius, shadow } from '../constants/theme';
import { PublicProfile } from '../types/profile';

const MAX_ROLES = 4;
const MAX_STATS = 4;
const BIO_MAX = 600;

// Stats are edited as strings so a half-typed number doesn't jump around.
type StatDraft = { key: string; label: string; value: string };
type Draft = { displayName: string; bio: string; roles: string[]; stats: StatDraft[]; donateUrl: string };

// Accept "ko-fi.com/you" as well as the full address; the server re-checks.
function normalizeDonateUrl(raw: string) {
  const s = raw.trim();
  if (!s) return '';
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
}
const DONATE_RE = /^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;
const donateUrlValid = (raw: string) => {
  const s = normalizeDonateUrl(raw);
  return s === '' || (DONATE_RE.test(s) && s.length <= 300);
};

let keySeq = 0;
const newKey = () => `s${++keySeq}`;

function toDraft(p: PublicProfile): Draft {
  return {
    displayName: p.displayName === p.username ? '' : p.displayName,
    bio: p.bio,
    roles: [...p.roles],
    stats: p.stats.map(s => ({ key: newKey(), label: s.label, value: String(s.value) })),
    donateUrl: p.donateUrl ?? '',
  };
}

function toPayload(d: Draft) {
  return {
    displayName: d.displayName.trim(),
    bio: d.bio.trim(),
    roles: d.roles,
    stats: d.stats
      .filter(s => s.label.trim() && s.value.trim() !== '')
      .map(s => ({ label: s.label.trim(), value: Number(s.value) || 0 })),
    donateUrl: normalizeDonateUrl(d.donateUrl),
  };
}

export default function EditProfileScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [original, setOriginal] = useState<PublicProfile | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [roleInput, setRoleInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<PublicProfile>('/api/profiles/owner')
      .then(res => {
        setOriginal(res.data);
        setDraft(toDraft(res.data));
      })
      .catch(err => setError(err.response?.data?.error || 'Could not load your profile.'));
  }, []);

  const dirty = useMemo(() => {
    if (!original || !draft) return false;
    return JSON.stringify(toPayload(draft)) !== JSON.stringify(toPayload(toDraft(original)));
  }, [original, draft]);

  function update(patch: Partial<Draft>) {
    setDraft(d => (d ? { ...d, ...patch } : d));
  }

  function addRole() {
    const role = roleInput.trim().slice(0, 30);
    if (!draft || !role || draft.roles.length >= MAX_ROLES || draft.roles.includes(role)) return;
    update({ roles: [...draft.roles, role] });
    setRoleInput('');
  }

  function close() {
    if (!dirty) return router.back();
    Alert.alert('Discard changes?', 'Your edits haven’t been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError('');
    try {
      await api.put('/api/profiles/me', toPayload(draft));
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      router.back();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!draft || !original) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        {error ? <Text style={styles.errorText}>{error}</Text> : <ActivityIndicator color={colors.accent} />}
      </SafeAreaView>
    );
  }

  const previewName = draft.displayName.trim() || original.username;
  const donateOk = donateUrlValid(draft.donateUrl);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <PressableScale onPress={close} style={styles.headerButton} scaleTo={0.85} hitSlop={8}>
          <Ionicons name="close" size={22} color={colors.ink} />
        </PressableScale>
        <Text style={styles.headerTitle}>Edit profile</Text>
        <View style={styles.headerButton} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Live preview */}
          <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.previewShadow}>
            <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.preview}>
              <View style={styles.previewAvatar}>
                <Text style={styles.previewInitial}>{previewName.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewName} numberOfLines={1}>{previewName}</Text>
                <Text style={styles.previewSub} numberOfLines={1}>
                  @{original.username}
                  {draft.roles.length ? ` · ${draft.roles.join(' · ')}` : ''}
                </Text>
              </View>
            </LinearGradient>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).springify().damping(16)}>
            <Text style={styles.label}>Display name</Text>
            <TextInput
              style={styles.input}
              value={draft.displayName}
              onChangeText={t => update({ displayName: t.slice(0, 50) })}
              placeholder={original.username}
              placeholderTextColor={colors.muted}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).springify().damping(16)}>
            <Text style={styles.label}>About me</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={draft.bio}
              onChangeText={t => update({ bio: t.slice(0, BIO_MAX) })}
              placeholder="What do you build? What are you into?"
              placeholderTextColor={colors.muted}
              multiline
            />
            <Text style={styles.counter}>{draft.bio.length}/{BIO_MAX}</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(180).springify().damping(16)}>
            <Text style={styles.label}>Roles <Text style={styles.hint}>({draft.roles.length}/{MAX_ROLES})</Text></Text>
            <Animated.View layout={LinearTransition.springify().damping(18)} style={styles.chipRow}>
              {draft.roles.map(role => (
                <Animated.View
                  key={role}
                  entering={ZoomIn.springify().damping(14)}
                  exiting={ZoomOut.duration(150)}
                  layout={LinearTransition.springify().damping(18)}
                >
                  <PressableScale
                    style={styles.chip}
                    onPress={() => update({ roles: draft.roles.filter(r => r !== role) })}
                    haptic
                    scaleTo={0.92}
                  >
                    <Text style={styles.chipText}>{role}</Text>
                    <Ionicons name="close" size={13} color="#fff" />
                  </PressableScale>
                </Animated.View>
              ))}
            </Animated.View>
            {draft.roles.length < MAX_ROLES && (
              <View style={styles.addRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={roleInput}
                  onChangeText={setRoleInput}
                  onSubmitEditing={addRole}
                  placeholder="e.g. Game Developer"
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                />
                <PressableScale onPress={addRole} style={styles.addButton} haptic scaleTo={0.9}>
                  <Ionicons name="add" size={22} color="#fff" />
                </PressableScale>
              </View>
            )}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(240).springify().damping(16)}>
            <Text style={styles.label}>Highlights <Text style={styles.hint}>({draft.stats.length}/{MAX_STATS})</Text></Text>
            {draft.stats.map(stat => (
              <Animated.View
                key={stat.key}
                entering={FadeInDown.springify().damping(16)}
                exiting={FadeOutLeft.duration(180)}
                layout={LinearTransition.springify().damping(18)}
                style={styles.statRow}
              >
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={stat.label}
                  onChangeText={t =>
                    update({ stats: draft.stats.map(s => (s.key === stat.key ? { ...s, label: t.slice(0, 24) } : s)) })
                  }
                  placeholder="Label (e.g. Projects Shipped)"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={[styles.input, styles.valueInput]}
                  value={stat.value}
                  onChangeText={t =>
                    update({ stats: draft.stats.map(s => (s.key === stat.key ? { ...s, value: t.replace(/[^0-9]/g, '').slice(0, 7) } : s)) })
                  }
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                />
                <PressableScale
                  onPress={() => update({ stats: draft.stats.filter(s => s.key !== stat.key) })}
                  style={styles.removeButton}
                  scaleTo={0.85}
                  hitSlop={6}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.accent} />
                </PressableScale>
              </Animated.View>
            ))}
            {draft.stats.length < MAX_STATS && (
              <Animated.View layout={LinearTransition.springify().damping(18)}>
                <PressableScale
                  onPress={() => update({ stats: [...draft.stats, { key: newKey(), label: '', value: '' }] })}
                  style={styles.addHighlight}
                  haptic
                >
                  <Ionicons name="add-circle-outline" size={18} color={colors.accent} />
                  <Text style={styles.addHighlightText}>Add highlight</Text>
                </PressableScale>
              </Animated.View>
            )}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(280).springify().damping(16)}>
            <Text style={styles.label}>Donation link</Text>
            <TextInput
              style={[styles.input, !donateOk && { borderColor: colors.danger }]}
              value={draft.donateUrl}
              onChangeText={t => update({ donateUrl: t.slice(0, 300) })}
              placeholder="https://ko-fi.com/you"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Text style={[styles.counter, { alignSelf: 'flex-start' }, !donateOk && { color: colors.danger }]}>
              {donateOk
                ? draft.donateUrl.trim()
                  ? 'Visitors see a Donate button that opens this link.'
                  : 'Ko-fi, PayPal.me, Buy Me a Coffee… Leave empty to hide the Donate button.'
                : 'Use a web address like https://ko-fi.com/you'}
            </Text>
          </Animated.View>

          {error ? (
            <Animated.View entering={FadeIn} style={styles.errorRow}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(300).springify().damping(16)}>
            <PressableScale
              onPress={save}
              disabled={!dirty || saving || !donateOk}
              haptic
              style={[styles.saveShadow, (!dirty || !donateOk) && { opacity: 0.5 }]}
            >
              <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.saveButton}>
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                    <Text style={styles.saveText}>{dirty ? 'Save changes' : 'No changes'}</Text>
                  </>
                )}
              </LinearGradient>
            </PressableScale>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  content: { padding: 20, paddingBottom: 40 },
  previewShadow: { ...shadow.float, borderRadius: radius.lg, marginBottom: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.lg },
  previewAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#5a1a24',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  previewInitial: { color: '#fff', fontSize: 22, fontWeight: '800' },
  previewName: { color: '#fff', fontSize: 17, fontWeight: '800' },
  previewSub: { color: colors.deepSoft, fontSize: 12, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginTop: 18, marginBottom: 8 },
  hint: { color: colors.muted, fontWeight: '500' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
  },
  textArea: { minHeight: 110, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', fontSize: 11, color: colors.muted, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  valueInput: { width: 84, textAlign: 'center' },
  removeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.accentSoft,
  },
  addHighlightText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  errorText: { color: colors.danger, fontSize: 13, flexShrink: 1 },
  saveShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: radius.md, marginTop: 24 },
  saveButton: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: radius.md,
  },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
}));
