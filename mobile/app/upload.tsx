// app/upload.tsx
import React, { useState } from 'react';
import {SafeAreaView} from 'react-native-safe-area-context';
import { useUpload } from '../context/UploadContext';
import {
  View,
  Text,
  TextInput,
  Image,
  Platform,
  ScrollView,
  ActivityIndicator,
  } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import api from '../api/config';
import { LinearGradient } from 'expo-linear-gradient';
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
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import PressableScale from '../components/ui/PressableScale';
import { gradients, radius, shadow } from '../constants/theme';
import { makeStyles, useTheme } from '../context/ThemeContext';

function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const progress = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: 200 }));
  const bg = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surfaceMuted, colors.accent]),
  }));
  return (
    <PressableScale onPress={onPress} haptic scaleTo={0.92} style={styles.categoryChipWrap}>
      <Animated.View style={[styles.categoryChip, bg]}>
        <Text style={[styles.categoryChipText, active && styles.categoryChipTextActive]}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

const CATEGORIES = ['Design', 'Code', 'Art', 'Photography', 'Other'];

// A picked-but-not-yet-uploaded item — shape is uniform regardless of
// which picker (image, video, or document) it came from.
type PickedItem = {
  uri: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'video' | 'file';
};

export default function UploadScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [items, setItems] = useState<PickedItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { startUpload } = useUpload();
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  function fail(message: string) {
    setError(message);
    shake.set(withSequence(
      withTiming(-8, { duration: 50 }),
      withTiming(8, { duration: 50 }),
      withTiming(-5, { duration: 50 }),
      withTiming(0, { duration: 50 })
    ));
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  }
  async function pickMedia() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Photo library permission is required');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (result.canceled) return;

    const newItems: PickedItem[] = result.assets.map((asset, i) => ({
      uri: asset.uri,
      name: asset.fileName ?? `media-${Date.now()}-${i}`,
      mimeType: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      kind: asset.type === 'video' ? 'video' : 'image',
    }));

    setItems(prev => [...prev, ...newItems]);
  }

  async function pickFiles() {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      type: '*/*',
    });

    if (result.canceled) return;

    const newItems: PickedItem[] = result.assets.map(asset => ({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType ?? 'application/octet-stream',
      kind: 'file',
    }));

    setItems(prev => [...prev, ...newItems]);
  }

  function removeItem(index: number) {
    setItems(prev => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!title.trim()) {
      fail('Title is required');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const postRes = await api.post('/api/posts', {
        title: title.trim(),
        description: description.trim(),
        category,
      });

      const newPostId = postRes.data._id;

      if (items.length > 0) {
        const formData = new FormData();
        items.forEach(item => {
          formData.append('media', { uri: item.uri, name: item.name, type: item.mimeType } as any);
        });

        // Fire and forget — not awaited. The post itself is already
        // created, so closing this screen now is safe; media catches up.
        startUpload(newPostId, formData, items.length);
      }

      router.back();
    } catch (err: any) {
      fail(err.response?.data?.error || 'Failed to create post');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
          <View>
            <Text style={styles.heading}>New Post</Text>
            <Text style={styles.subheading}>Share what you&apos;ve been building</Text>
          </View>
          <PressableScale style={styles.closeButton} onPress={() => router.back()} scaleTo={0.85}>
            <Ionicons name="close" size={22} color={colors.ink} />
          </PressableScale>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(80).springify().damping(16)} style={styles.pickerRow}>
          <PressableScale style={styles.pickerButton} onPress={pickMedia} haptic>
            <View style={styles.pickerIcon}>
              <Ionicons name="images" size={20} color={colors.accent} />
            </View>
            <Text style={styles.pickerButtonText}>Photos / Videos</Text>
          </PressableScale>
          <PressableScale style={styles.pickerButton} onPress={pickFiles} haptic>
            <View style={styles.pickerIcon}>
              <Ionicons name="document" size={20} color={colors.accent} />
            </View>
            <Text style={styles.pickerButtonText}>Files</Text>
          </PressableScale>
        </Animated.View>

        {items.length > 0 && (
          <Animated.ScrollView
            entering={FadeIn}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.previewRow}
            contentContainerStyle={{ paddingTop: 8, paddingRight: 8 }}
          >
            {items.map((item, index) => (
              <Animated.View
                key={`${item.uri}-${index}`}
                entering={ZoomIn.springify().damping(14)}
                exiting={ZoomOut.duration(180)}
                layout={LinearTransition.springify().damping(18)}
                style={styles.previewItem}
              >
                {item.kind === 'image' ? (
                  <Image source={{ uri: item.uri }} style={styles.previewThumb} />
                ) : (
                  <View style={styles.previewFileBox}>
                    <Ionicons
                      name={item.kind === 'video' ? 'videocam-outline' : 'document-outline'}
                      size={24}
                      color={colors.muted}
                    />
                    <Text style={styles.previewFileName} numberOfLines={1}>{item.name}</Text>
                  </View>
                )}
                <PressableScale style={styles.removeBadge} onPress={() => removeItem(index)} scaleTo={0.8} hitSlop={6}>
                  <Ionicons name="close" size={12} color="#fff" />
                </PressableScale>
              </Animated.View>
            ))}
          </Animated.ScrollView>
        )}

        <Animated.View entering={FadeInDown.delay(140).springify().damping(16)} style={shakeStyle}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={[styles.input, error && !title.trim() ? styles.inputError : null]}
            placeholder="Give it a name"
            placeholderTextColor={colors.muted}
            value={title}
            onChangeText={t => {
              setTitle(t);
              if (error) setError('');
            }}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify().damping(16)}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="What's the story behind it? (optional)"
            placeholderTextColor={colors.muted}
            value={description}
            onChangeText={setDescription}
            multiline
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(260).springify().damping(16)}>
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map(cat => (
              <CategoryChip key={cat} label={cat} active={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
        </Animated.View>

        {error ? (
          <Animated.View entering={FadeInDown.duration(200)} style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.error}>{error}</Text>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(320).springify().damping(16)}>
          <PressableScale onPress={handleSubmit} disabled={submitting} haptic style={styles.submitShadow}>
            <LinearGradient
              colors={gradients.accent}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.submitButton}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="paper-plane" size={17} color="#fff" />
                  <Text style={styles.submitButtonText}>Publish</Text>
                </>
              )}
            </LinearGradient>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  heading: { fontSize: 26, fontWeight: '800', color: colors.ink },
  subheading: { fontSize: 13, color: colors.muted, marginTop: 2 },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadow.card,
  },
  pickerRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  pickerButton: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 16,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.accentSoft,
    borderStyle: 'dashed',
  },
  pickerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  pickerButtonText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
  previewRow: { marginBottom: 8 },
  previewItem: { marginRight: 12 },
  previewThumb: { width: 84, height: 84, borderRadius: radius.sm },
  previewFileBox: {
    width: 84,
    height: 84,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  previewFileName: { fontSize: 9, color: colors.muted, marginTop: 4, maxWidth: 72 },
  removeBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    backgroundColor: colors.ink,
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginBottom: 8, marginTop: 12 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    fontSize: 15,
    color: colors.ink,
  },
  inputError: { borderColor: colors.danger },
  textArea: { height: 110, textAlignVertical: 'top' },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap' },
  categoryChipWrap: { marginRight: 8, marginBottom: 8 },
  categoryChip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill },
  categoryChipText: { fontSize: 13, color: colors.inkSoft, fontWeight: '500' },
  categoryChipTextActive: { color: '#fff', fontWeight: '700' },
  errorBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  error: { color: colors.danger, marginLeft: 6, fontSize: 13 },
  submitShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: radius.md, marginTop: 20 },
  submitButton: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
}));
