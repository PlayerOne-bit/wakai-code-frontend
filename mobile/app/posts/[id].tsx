// app/posts/[id].tsx — full post: media gallery, description, likes, comments
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  FlatList,
  useWindowDimensions,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutLeft,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import api from '../../api/config';
import MediaItem from '../../components/Post/MediaItem';
import DoubleTapHeart from '../../components/ui/DoubleTapHeart';
import PressableScale from '../../components/ui/PressableScale';
import { useAuth } from '../../context/AuthContext';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius, staggerDelay } from '../../constants/theme';
import { PostComment, PostDoc, mediaOf } from '../../types/post';
import { relativeTime } from '../../utils/time';

// The screen is centered at 960px on wide windows (see app/_layout.tsx).
const PAGE_MAX = 960;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/post');
}

export default function PostDetailScreen() {
  const styles = useStyles();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const WIDTH = Math.min(windowWidth, PAGE_MAX);
  // Square-ish on phones; capped so a wide window doesn't get a giant gallery.
  const GALLERY_HEIGHT = Math.round(Math.min(WIDTH * 0.8, windowHeight * 0.6));
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, isOwner } = useAuth();

  const [post, setPost] = useState<PostDoc | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get<PostDoc>(`/api/posts/${id}`);
      setPost(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.status === 404 ? 'This post no longer exists.' : 'Could not load the post.');
    }
  }, [id]);

  // Refetch on focus so edits made on the edit screen show on return.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const likes = post?.likes ?? [];
  const liked = !!user && likes.includes(user.id);

  // Heart pop when it flips to liked
  const heart = useSharedValue(1);
  const wasLiked = useRef(liked);
  useEffect(() => {
    if (liked && !wasLiked.current) {
      heart.set(withSequence(withSpring(1.45, { damping: 4, stiffness: 400 }), withSpring(1, { damping: 8, stiffness: 300 })));
    }
    wasLiked.current = liked;
  }, [liked, heart]);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));

  async function toggleLike() {
    if (!post || !user) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const before = post.likes ?? [];
    setPost({ ...post, likes: liked ? before.filter(x => x !== user.id) : [...before, user.id] });
    try {
      const res = await api.post<{ likes: string[] }>(`/api/posts/${post._id}/like`);
      setPost(p => (p ? { ...p, likes: res.data.likes } : p));
    } catch {
      setPost(p => (p ? { ...p, likes: before } : p));
    }
  }

  async function sendComment() {
    const text = comment.trim();
    if (!post || !text) return;
    setSending(true);
    try {
      const res = await api.post<{ comments: PostComment[] }>(`/api/posts/${post._id}/comment`, { text });
      setPost(p => (p ? { ...p, comments: res.data.comments } : p));
      setComment('');
    } catch (err: any) {
      Alert.alert('Comment not posted', err.response?.data?.error || 'Please try again.');
    } finally {
      setSending(false);
    }
  }

  function confirmDeleteComment(c: PostComment) {
    if (!post) return;
    Alert.alert('Delete comment?', c.text.length > 80 ? `${c.text.slice(0, 80)}…` : c.text, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await api.delete<{ comments: PostComment[] }>(`/api/posts/${post._id}/comments/${c._id}`);
            setPost(p => (p ? { ...p, comments: res.data.comments } : p));
          } catch (err: any) {
            Alert.alert('Could not delete', err.response?.data?.error || 'Please try again.');
          }
        },
      },
    ]);
  }

  function confirmDelete() {
    if (!post) return;
    Alert.alert('Delete post?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/api/posts/${post._id}`);
            goBack();
          } catch (err: any) {
            Alert.alert('Could not delete', err.response?.data?.error || 'Please try again.');
          }
        },
      },
    ]);
  }

  const media = post ? mediaOf(post) : [];
  const comments = post?.comments ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <PressableScale onPress={goBack} style={styles.iconButton} scaleTo={0.85} hitSlop={8}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </PressableScale>
        <Text style={styles.headerTitle}>Post</Text>
        <View style={styles.headerActions}>
          {isOwner && post && (
            <>
              <PressableScale
                onPress={() => router.push({ pathname: '/edit-post/[id]', params: { id: post._id } })}
                style={styles.iconButton}
                scaleTo={0.85}
                hitSlop={6}
                accessibilityLabel="Edit post"
              >
                <Ionicons name="create-outline" size={22} color={colors.ink} />
              </PressableScale>
              <PressableScale onPress={confirmDelete} style={styles.iconButton} scaleTo={0.85} hitSlop={6} accessibilityLabel="Delete post">
                <Ionicons name="trash-outline" size={21} color={colors.accent} />
              </PressableScale>
            </>
          )}
        </View>
      </View>

      {!post ? (
        <View style={styles.center}>
          {error ? (
            <Animated.View entering={FadeIn} style={styles.center}>
              <Ionicons name="alert-circle-outline" size={32} color={colors.muted} />
              <Text style={styles.muted}>{error}</Text>
            </Animated.View>
          ) : (
            <ActivityIndicator color={colors.accent} />
          )}
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            {media.length > 0 && (
              <Animated.View entering={FadeIn.duration(300)} style={styles.gallery}>
                <FlatList
                  data={media}
                  keyExtractor={(m, i) => m._id ?? `${i}`}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / WIDTH))}
                  renderItem={({ item }) => (
                    <View style={{ width: WIDTH, height: GALLERY_HEIGHT, padding: 8 }}>
                      {item.type === 'video' ? (
                        <MediaItem media={item} width={WIDTH - 16} height={GALLERY_HEIGHT - 16} />
                      ) : (
                        <DoubleTapHeart onDoubleTap={() => !liked && toggleLike()} size={110}>
                          <MediaItem media={item} width={WIDTH - 16} height={GALLERY_HEIGHT - 16} />
                        </DoubleTapHeart>
                      )}
                    </View>
                  )}
                />
                {media.length > 1 && (
                  <View style={styles.counter}>
                    <Text style={styles.counterText}>
                      {page + 1}/{media.length}
                    </Text>
                  </View>
                )}
              </Animated.View>
            )}

            <Animated.View entering={FadeInDown.delay(80).springify().damping(16)} style={styles.body}>
              <View style={styles.metaRow}>
                <View style={styles.categoryPill}>
                  <Text style={styles.categoryText}>{post.category}</Text>
                </View>
                <Text style={styles.date}>{relativeTime(post.createdAt)}</Text>
              </View>
              <Text style={styles.title}>{post.title}</Text>
              {post.description ? <Text style={styles.description}>{post.description}</Text> : null}

              <View style={styles.actions}>
                <PressableScale onPress={toggleLike} style={[styles.action, liked && styles.actionActive]} scaleTo={0.9}>
                  <Animated.View style={heartStyle}>
                    <Ionicons name={liked ? 'heart' : 'heart-outline'} size={20} color={liked ? colors.accent : colors.muted} />
                  </Animated.View>
                  <Text style={[styles.actionText, liked && { color: colors.accent }]}>
                    {likes.length} like{likes.length === 1 ? '' : 's'}
                  </Text>
                </PressableScale>
                <View style={styles.action}>
                  <Ionicons name="chatbubble-outline" size={18} color={colors.muted} />
                  <Text style={styles.actionText}>
                    {comments.length} comment{comments.length === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
            </Animated.View>

            <View style={styles.comments}>
              <Text style={styles.sectionTitle}>Comments</Text>
              {comments.length === 0 ? (
                <Text style={styles.muted}>No comments yet — be the first.</Text>
              ) : (
                comments.map((c, i) => (
                  <Animated.View
                    key={c._id}
                    entering={FadeInDown.delay(staggerDelay(i, 40)).springify().damping(16)}
                    exiting={FadeOutLeft.duration(200)}
                    layout={LinearTransition.springify().damping(18)}
                  >
                  <Pressable
                    style={styles.commentRow}
                    onLongPress={() => confirmDeleteComment(c)}
                    delayLongPress={350}
                    disabled={!(isOwner || c.authorId === user?.id)}
                    accessibilityHint={isOwner || c.authorId === user?.id ? 'Long-press to delete' : undefined}
                  >
                    <View style={styles.commentAvatar}>
                      <Text style={styles.commentInitial}>{c.authorName.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={styles.commentBubble}>
                      <View style={styles.commentHead}>
                        <Text style={styles.commentAuthor}>{c.authorName}</Text>
                        <Text style={styles.commentTime}>{relativeTime(c.createdAt)}</Text>
                      </View>
                      <Text style={styles.commentText}>{c.text}</Text>
                    </View>
                  </Pressable>
                  </Animated.View>
                ))
              )}
            </View>
          </ScrollView>

          <View style={styles.inputBar}>
            <TextInput
              style={styles.input}
              value={comment}
              onChangeText={t => setComment(t.slice(0, 1000))}
              placeholder="Add a comment…"
              placeholderTextColor={colors.muted}
              multiline
            />
            <PressableScale onPress={sendComment} disabled={!comment.trim() || sending} haptic scaleTo={0.85}>
              <View style={[styles.send, (!comment.trim() || sending) && { opacity: 0.45 }]}>
                {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={16} color="#fff" />}
              </View>
            </PressableScale>
          </View>
        </KeyboardAvoidingView>
      )}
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  headerActions: { flexDirection: 'row', minWidth: 36, justifyContent: 'flex-end' },
  iconButton: { padding: 6 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, padding: 24 },
  muted: { color: colors.muted, fontSize: 14, textAlign: 'center' },
  gallery: { backgroundColor: colors.surface },
  counter: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  counterText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  body: { padding: 16, backgroundColor: colors.surface },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  categoryPill: { backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill },
  categoryText: { fontSize: 11, fontWeight: '700', color: colors.accent },
  date: { fontSize: 12, color: colors.muted },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 10 },
  description: { fontSize: 15, color: colors.inkSoft, lineHeight: 22, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  actionActive: { backgroundColor: colors.accentSoft },
  actionText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  comments: { padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginBottom: 12 },
  commentRow: { flexDirection: 'row', marginBottom: 12 },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.deep,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  commentInitial: { color: '#fff', fontWeight: '700', fontSize: 13 },
  commentBubble: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderTopLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  commentAuthor: { fontSize: 13, fontWeight: '700', color: colors.ink },
  commentTime: { fontSize: 11, color: colors.muted },
  commentText: { fontSize: 14, color: colors.inkSoft, marginTop: 2, lineHeight: 19 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    color: colors.ink,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
}));
