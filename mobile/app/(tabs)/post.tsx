// app/(tabs)/post.tsx
import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, FadeOutUp, LinearTransition, SlideInUp, ZoomIn } from 'react-native-reanimated';
import PressableScale from '../../components/ui/PressableScale';
import Skeleton from '../../components/ui/Skeleton';
import { gradients, radius, shadow, staggerDelay } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api/config';
import PostCard from '../../components/Post/PostCard';
import CategorySortBar from '../../components/Post/CategorySortBar';
import CommentsModal from '../../components/Post/CommentsModal';
import ProfileHeader from '../../components/Profile/ProfileHeader';
import { useAuth } from '../../context/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useUpload } from '../../context/UploadContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { MAX_CONTENT, centered, useResponsive } from '../../hooks/useResponsive';
import * as WebBrowser from 'expo-web-browser';

type Comment = {
  _id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
};

type Post = {
  _id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  createdAt: string;
  likes?: string[];    // optional — matches reality, some documents don't have this
  comments?: Comment[]; // same
  category: string;
};

type SortOption = 'recent' | 'liked' | 'commented';

type ListRow = { type: 'filter' } | ({ type: 'post' } & Post);

// Opens the owner's donation page in an in-app browser sheet, styled to
// match the app. Only https links ever reach here (checked server-side).
async function openDonate(url?: string) {
  if (!url || !url.startsWith('https://')) return;
  try {
    await WebBrowser.openBrowserAsync(url, {
      toolbarColor: '#2b0a0a',
      controlsColor: '#e0455f',
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
  } catch {
    Alert.alert('Could not open link', 'Please try again later.');
  }
}

export default function PostScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { user, isOwner } = useAuth();
  const { columns, contentWidth } = useResponsive();
  // Wide windows: posts in a grid; phones: one column with a sticky filter bar.
  const grid = columns > 1;
  const slotWidth = grid ? Math.floor(contentWidth / columns) : undefined;
  const { profile, uploading, pickAndUpload, reload: reloadProfile } = useOwnerProfile();
  const [posts, setPosts] = useState<Post[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { pendingUploads, onUploadComplete } = useUpload();

  useEffect(() => {
    // Initial load — previously the list stayed empty until an upload finished.
    fetchPosts();
    const unsubscribe = onUploadComplete(() => fetchPosts());
    return unsubscribe;
  }, []);

  // Back from a post's detail/edit screen: pick up likes, comments and edits.
  const firstFocus = React.useRef(true);
  useFocusEffect(
    React.useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false; // the effect above already loaded
        return;
      }
      fetchPosts();
    }, [])
  );

  function fetchPosts() {
    return api.get('/api/posts')
      .then(res => setPosts(res.data))
      .catch(err => console.error(err))
      .finally(() => setLoaded(true));
  }

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([fetchPosts(), reloadProfile()]);
    setRefreshing(false);
  }

  async function handleLike(postId: string) {
    if (!user) return;

    setPosts(prev =>
      prev.map(p => {
        if (p._id !== postId) return p;

        const currentLikes = p.likes ?? [];
        const alreadyLiked = currentLikes.includes(user.id);

        return {
          ...p,
          likes: alreadyLiked
            ? currentLikes.filter(id => id !== user.id)
            : [...currentLikes, user.id],
        };
      })
    );

    try {
      await api.post(`/api/posts/${postId}/like`);
    } catch (err) {
      console.error(err);
      fetchPosts();
    }
  }
  async function handleAddComment(postId: string, text: string) {
    if (!user) return;

    try {
      const res = await api.post(`/api/posts/${postId}/comment`, { text });
      setPosts(prev =>
        prev.map(p => (p._id === postId ? { ...p, comments: res.data.comments } : p))
      );
    } catch (err: any) {
      // e.g. "You're commenting too fast" or the length limit
      Alert.alert('Comment not posted', err.response?.data?.error || 'Please try again.');
    }
  }

  async function handleDeleteComment(postId: string, commentId: string) {
    try {
      const res = await api.delete(`/api/posts/${postId}/comments/${commentId}`);
      setPosts(prev => prev.map(p => (p._id === postId ? { ...p, comments: res.data.comments } : p)));
    } catch (err: any) {
      Alert.alert('Could not delete', err.response?.data?.error || 'Please try again.');
    }
  }
  function handleDelete(postId: string) {
    Alert.alert(
      'Delete post?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/api/posts/${postId}`);
              setPosts(prev => prev.filter(p => p._id !== postId));
            } catch (err) {
              console.error(err);
            }
          },
        },
      ]
    );
  }
  const filteredPosts = useMemo(() => {
    let result = posts;
    if (category !== 'All') {
      result = result.filter(p => p.category === category);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        p => p.title.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q)
      );
    }
    result = [...result].sort((a, b) => {
      const aLikes = a.likes?.length ?? 0;
      const bLikes = b.likes?.length ?? 0;
      const aComments = a.comments?.length ?? 0;
      const bComments = b.comments?.length ?? 0;

      if (sortBy === 'liked') return bLikes - aLikes;
      if (sortBy === 'commented') return bComments - aComments;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return result;
  }, [posts, sortBy, category, search]);

  const listData: ListRow[] = useMemo(() => {
    const rows = filteredPosts.map(p => ({ type: 'post' as const, ...p }));
    return grid ? rows : [{ type: 'filter' as const }, ...rows];
  }, [filteredPosts, grid]);
const activePost = posts.find(p => p._id === activePostId);
  const profileHeader = (
    <ProfileHeader
      profile={profile}
      editable={!!isOwner}
      uploading={uploading}
      onDonate={() => openDonate(profile?.donateUrl)}
      onMessage={() => router.push('/chat')}
      onEditProfile={() => router.push('/edit-profile')}
      onChangeCover={() => pickAndUpload('cover')}
      onChangeAvatar={() => pickAndUpload('avatar')}
    />
  );
  const filterBar = (
    <CategorySortBar
      sortBy={sortBy}
      setSortBy={setSortBy}
      category={category}
      setCategory={setCategory}
      search={search}
      setSearch={setSearch}
    />
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.container}>
        {pendingUploads.length > 0 && (
          <Animated.View
            entering={SlideInUp.springify().damping(16)}
            exiting={FadeOutUp}
            style={styles.uploadBanner}
          >
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.uploadBannerText}>
              Uploading media to {pendingUploads.length} post{pendingUploads.length > 1 ? 's' : ''}...
            </Text>
          </Animated.View>
        )}
        <Animated.FlatList
          // Changing the column count needs a fresh list.
          key={`cols-${columns}`}
          data={listData}
          numColumns={columns}
          columnWrapperStyle={grid ? centered(MAX_CONTENT) : undefined}
          keyExtractor={item => (item.type === 'filter' ? 'filter-bar' : item._id)}
          itemLayoutAnimation={grid ? undefined : LinearTransition.springify().damping(18)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          ListHeaderComponent={
            grid ? (
              <View>
                {profileHeader}
                <View style={centered(MAX_CONTENT)}>{filterBar}</View>
              </View>
            ) : (
              profileHeader
            )
          }
          stickyHeaderIndices={grid ? undefined : [1]}
          renderItem={({ item, index }) =>
            item.type === 'filter' ? (
              filterBar
            ) : (
              <Animated.View
                entering={FadeInDown.delay(staggerDelay(grid ? index : index - 1, 70, 5)).springify().damping(16)}
                style={grid ? { width: slotWidth } : undefined}
              >
                <PostCard
                  post={item}
                  currentUserId={user?.id ?? ''}
                  onLikePress={() => handleLike(item._id)}
                  onCommentPress={() => setActivePostId(item._id)}
                  onDeletePress={isOwner ? () => handleDelete(item._id) : undefined}
                  onOpen={() => router.push({ pathname: '/posts/[id]', params: { id: item._id } })}
                  slotWidth={slotWidth}
                />
              </Animated.View>
            )
          }
          ListFooterComponent={
            !loaded ? (
              <View style={[styles.skeletonWrap, grid && centered(MAX_CONTENT)]}>
                {[0, 1].map(i => (
                  <View key={i} style={styles.skeletonCard}>
                    <Skeleton style={{ width: '60%', height: 16 }} />
                    <Skeleton style={{ width: '90%', height: 12, marginTop: 10 }} />
                    <Skeleton style={{ width: '100%', height: 180, marginTop: 12 }} />
                  </View>
                ))}
              </View>
            ) : filteredPosts.length === 0 ? (
              <Animated.View entering={FadeIn.delay(150)} style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="images-outline" size={28} color={colors.accent} />
                </View>
                <Text style={styles.emptyTitle}>
                  {search.trim() ? `No posts match "${search.trim()}"` : category === 'All' ? 'No posts yet' : `No ${category} posts`}
                </Text>
                <Text style={styles.emptyText}>
                  {isOwner ? 'Tap + to share your first piece of work.' : 'New work will show up here.'}
                </Text>
              </Animated.View>
            ) : undefined
          }
          contentContainerStyle={{ paddingBottom: 110 }}
        />

        {isOwner && (
        <Animated.View
          entering={ZoomIn.delay(300).springify().damping(12)}
          style={styles.uploadButtonWrap}
        >
          <PressableScale
            haptic
            scaleTo={0.9}
            onPress={() => router.push('../upload')}
            style={styles.uploadButtonShadow}
          >
            <LinearGradient
              colors={gradients.accent}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.uploadButton}
            >
              <Ionicons name="add" size={30} color="#fff" />
            </LinearGradient>
          </PressableScale>
        </Animated.View>
        )}
        <CommentsModal
          visible={activePostId !== null}
          onClose={() => setActivePostId(null)}
          comments={activePost?.comments ?? []}
          onSubmit={(text) => activePostId && handleAddComment(activePostId, text)}
          canDelete={c => !!isOwner || c.authorId === user?.id}
          onDelete={c => activePostId && handleDeleteComment(activePostId, c._id)}
        />
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(colors => ({
  container: { flex: 1, backgroundColor: colors.bg },
  uploadButtonWrap: { position: 'absolute', bottom: 20, right: 20 },
  uploadButtonShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: 30 },
  uploadButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  uploadBannerText: { color: colors.accent, fontSize: 12, fontWeight: '600', marginLeft: 8 },
  skeletonWrap: { paddingTop: 6 },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 14,
    marginHorizontal: 12,
    marginVertical: 6,
  },
  empty: { alignItems: 'center', marginTop: 40, paddingHorizontal: 32 },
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
  emptyText: { fontSize: 13, color: colors.muted, marginTop: 4, textAlign: 'center' },
}));
