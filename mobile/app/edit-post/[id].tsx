// app/edit-post/[id].tsx — owner edits a published post
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  LinearTransition,
  ZoomIn,
  ZoomOut,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from 'react-native-reanimated';
import api from '../../api/config';
import PressableScale from '../../components/ui/PressableScale';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { gradients, radius, shadow } from '../../constants/theme';
import { POST_CATEGORIES, PostDoc, PostMedia } from '../../types/post';

const TITLE_MAX = 120;
const DESC_MAX = 2000;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/post');
}

function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const progress = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: 200 }));
  const bg = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surfaceMuted, colors.accent]),
  }));
  return (
    <PressableScale onPress={onPress} haptic scaleTo={0.92}>
      <Animated.View style={[styles.chip, bg]}>
        <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

export default function EditPostScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [original, setOriginal] = useState<PostDoc | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [media, setMedia] = useState<PostMedia[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<PostDoc>(`/api/posts/${id}`)
      .then(res => {
        setOriginal(res.data);
        setTitle(res.data.title);
        setDescription(res.data.description ?? '');
        setCategory(res.data.category);
        setMedia(res.data.media ?? []);
      })
      .catch(err => setError(err.response?.data?.error || 'Could not load the post.'));
  }, [id]);

  const dirty = useMemo(
    () =>
      !!original &&
      (title.trim() !== original.title || description.trim() !== (original.description ?? '') || category !== original.category),
    [original, title, description, category]
  );

  function close() {
    if (!dirty) return goBack();
    Alert.alert('Discard changes?', 'Your edits haven’t been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: goBack },
    ]);
  }

  // Media removal happens right away (after confirming), not on Save.
  function confirmRemove(item: PostMedia) {
    if (!item._id) return;
    Alert.alert('Remove from post?', item.fileName, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setRemoving(item._id!);
          try {
            const res = await api.delete<PostDoc>(`/api/posts/${id}/media/${item._id}`);
            setMedia(res.data.media ?? []);
          } catch (err: any) {
            Alert.alert('Could not remove', err.response?.data?.error || 'Please try again.');
          } finally {
            setRemoving(null);
          }
        },
      },
    ]);
  }

  async function save() {
    if (!title.trim()) {
      setError('A title is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.put(`/api/posts/${id}`, { title: title.trim(), description: description.trim(), category });
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      goBack();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!original) {
    return (
      <SafeAreaView style={[styles.container, styles.center]}>
        {error ? <Text style={styles.errorText}>{error}</Text> : <ActivityIndicator color={colors.accent} />}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <PressableScale onPress={close} style={styles.headerButton} scaleTo={0.85} hitSlop={8}>
          <Ionicons name="close" size={22} color={colors.ink} />
        </PressableScale>
        <Text style={styles.headerTitle}>Edit post</Text>
        <View style={styles.headerButton} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Animated.View entering={FadeInDown.springify().damping(16)}>
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={[styles.input, !title.trim() && error ? { borderColor: colors.danger } : null]}
              value={title}
              onChangeText={t => setTitle(t.slice(0, TITLE_MAX))}
              placeholder="Give it a name"
              placeholderTextColor={colors.muted}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).springify().damping(16)}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={t => setDescription(t.slice(0, DESC_MAX))}
              placeholder="What's the story behind it?"
              placeholderTextColor={colors.muted}
              multiline
            />
            <Text style={styles.counter}>{description.length}/{DESC_MAX}</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).springify().damping(16)}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.chipRow}>
              {POST_CATEGORIES.map(c => (
                <CategoryChip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>
          </Animated.View>

          {media.length > 0 && (
            <Animated.View entering={FadeInDown.delay(180).springify().damping(16)}>
              <Text style={styles.label}>
                Media <Text style={styles.hint}>· tap ✕ to remove</Text>
              </Text>
              <Animated.View layout={LinearTransition.springify().damping(18)} style={styles.mediaGrid}>
                {media.map((m, i) => (
                  <Animated.View
                    key={m._id ?? i}
                    entering={ZoomIn.springify().damping(14)}
                    exiting={ZoomOut.duration(160)}
                    layout={LinearTransition.springify().damping(18)}
                    style={styles.thumbWrap}
                  >
                    {m.type === 'image' ? (
                      <Image source={{ uri: m.url }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.fileThumb]}>
                        <Ionicons name={m.type === 'video' ? 'videocam-outline' : 'document-outline'} size={22} color={colors.muted} />
                        <Text style={styles.fileName} numberOfLines={1}>{m.fileName}</Text>
                      </View>
                    )}
                    {removing === m._id && (
                      <Animated.View entering={FadeIn} style={styles.thumbOverlay}>
                        <ActivityIndicator color="#fff" />
                      </Animated.View>
                    )}
                    {m._id && (
                      <PressableScale
                        onPress={() => confirmRemove(m)}
                        disabled={!!removing}
                        style={styles.removeBadge}
                        scaleTo={0.8}
                        hitSlop={6}
                        accessibilityLabel={`Remove ${m.fileName}`}
                      >
                        <Ionicons name="close" size={12} color="#fff" />
                      </PressableScale>
                    )}
                  </Animated.View>
                ))}
              </Animated.View>
            </Animated.View>
          )}

          {error ? (
            <Animated.View entering={FadeIn} style={styles.errorRow}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(240).springify().damping(16)}>
            <PressableScale
              onPress={save}
              disabled={!dirty || saving}
              haptic
              style={[styles.saveShadow, !dirty && { opacity: 0.5 }]}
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
  textArea: { minHeight: 130, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', fontSize: 11, color: colors.muted, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill },
  chipText: { fontSize: 13, color: colors.inkSoft, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
  mediaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 6 },
  thumbWrap: { width: 92, height: 92 },
  thumb: { width: 92, height: 92, borderRadius: radius.sm, backgroundColor: colors.surfaceMuted },
  fileThumb: { justifyContent: 'center', alignItems: 'center', padding: 6 },
  fileName: { fontSize: 9, color: colors.muted, marginTop: 4, maxWidth: 80 },
  thumbOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
