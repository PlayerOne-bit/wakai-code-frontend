import React, { useState, useEffect, useRef } from 'react';
import { View, Text, FlatList, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import MediaItem from './MediaItem';
import DoubleTapHeart from '../ui/DoubleTapHeart';
import PressableScale from '../ui/PressableScale';
import { radius, shadow } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';

const CARD_MARGIN = 12;
const CARD_PADDING = 14;
const MEDIA_HEIGHT = 240; // fixed height for the carousel — items letterbox/fit within it via contentFit/resizeMode

type Comment = {
  _id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
};

type Media = {
  url: string;
  type: 'image' | 'video' | 'file';
  fileName: string;
};

type Post = {
  _id: string;
  title: string;
  description?: string;
  imageUrl?: string; // legacy single-image posts, still supported for display
  media?: Media[];
  createdAt: string;
  likes?: string[];
  comments?: Comment[];
  category: string;
};

type Props = {
  post: Post;
  currentUserId: string;
  onLikePress: () => void;
  onCommentPress: () => void;
  /** Omitted for viewers who can't delete (clients). */
  onDeletePress?: () => void;
  /** Opens the full post. Inner buttons (like, comment, delete, media) keep their own taps. */
  onOpen?: () => void;
  /** Width of the slot the card sits in (grid column); defaults to the window width. */
  slotWidth?: number;
};

// Pagination dot that stretches into a pill when active.
function Dot({ active }: { active: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({
    width: withSpring(active ? 18 : 6, { damping: 15, stiffness: 200 }),
    backgroundColor: withTiming(active ? colors.accent : colors.border, { duration: 200 }),
  }));
  return <Animated.View style={[styles.dot, style]} />;
}

export default function PostCard({
  post,
  currentUserId,
  onLikePress,
  onCommentPress,
  onDeletePress,
  onOpen,
  slotWidth,
}: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const AVAILABLE_WIDTH = (slotWidth ?? windowWidth) - CARD_MARGIN * 2 - CARD_PADDING * 2;
  const styles = useStyles();
  const { colors } = useTheme();
  const likes = post.likes ?? [];
  const comments = post.comments ?? [];
  const liked = likes.includes(currentUserId);
  const [activeIndex, setActiveIndex] = useState(0);

  // Heart "pop" whenever the like state flips to liked.
  const heartScale = useSharedValue(1);
  const prevLiked = useRef(liked);
  useEffect(() => {
    if (liked && !prevLiked.current) {
      heartScale.set(withSequence(
        withSpring(1.45, { damping: 4, stiffness: 400 }),
        withSpring(1, { damping: 8, stiffness: 300 })
      ));
    }
    prevLiked.current = liked;
  }, [liked, heartScale]);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  // Combine legacy single-image posts with the new media array so
  // old posts still render exactly as before, with zero special-casing
  // anywhere else in this component.
  const mediaItems: Media[] =
    post.media && post.media.length > 0
      ? post.media
      : post.imageUrl
      ? [{ url: post.imageUrl, type: 'image', fileName: 'image' }]
      : [];

  const formattedDate = new Date(post.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  function handleScroll(event: any) {
    const index = Math.round(event.nativeEvent.contentOffset.x / AVAILABLE_WIDTH);
    if (index !== activeIndex) setActiveIndex(index);
  }

  function handleLike() {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onLikePress();
  }

  return (
    <PressableScale style={styles.card} onPress={onOpen} disabled={!onOpen} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={`Open ${post.title}`}>
      <View style={styles.topRow}>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{post.category}</Text>
        </View>
        {onDeletePress && (
          <PressableScale style={styles.deleteButton} onPress={onDeletePress} scaleTo={0.85} hitSlop={8}>
            <Ionicons name="trash-outline" size={15} color={colors.accent} />
          </PressableScale>
        )}
      </View>

      <Text style={styles.title}>{post.title}</Text>

      {post.description ? (
        <Text style={styles.description}>{post.description}</Text>
      ) : null}

      {mediaItems.length > 0 && (
        <View style={styles.mediaWrapper}>
          <FlatList
            data={mediaItems}
            keyExtractor={(_, i) => `${post._id}-media-${i}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            renderItem={({ item }) =>
              // Videos keep their own player controls; images/files get
              // double-tap-to-like (a single tap opens the post).
              item.type === 'video' ? (
                <MediaItem media={item} width={AVAILABLE_WIDTH} height={MEDIA_HEIGHT} />
              ) : (
                <DoubleTapHeart onDoubleTap={() => !liked && onLikePress()} onSingleTap={onOpen}>
                  <MediaItem media={item} width={AVAILABLE_WIDTH} height={MEDIA_HEIGHT} />
                </DoubleTapHeart>
              )
            }
          />

          {mediaItems.length > 1 && (
            <View style={styles.dotsRow}>
              {mediaItems.map((_, i) => (
                <Dot key={i} active={i === activeIndex} />
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.statsRow}>
          <PressableScale
            style={[styles.statItem, liked && styles.statItemActive]}
            onPress={handleLike}
            scaleTo={0.9}
          >
            <Animated.View style={heartStyle}>
              <Ionicons
                name={liked ? 'heart' : 'heart-outline'}
                size={18}
                color={liked ? colors.accent : colors.muted}
              />
            </Animated.View>
            <Text style={[styles.statText, liked && styles.statTextActive]}>
              {likes.length}
            </Text>
          </PressableScale>

          <PressableScale style={styles.statItem} onPress={onCommentPress} scaleTo={0.9}>
            <Ionicons name="chatbubble-outline" size={16} color={colors.muted} />
            <Text style={styles.statText}>{comments.length}</Text>
          </PressableScale>
        </View>
        <Text style={styles.date}>{formattedDate}</Text>
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles(colors => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: CARD_PADDING,
    marginVertical: 6,
    marginHorizontal: CARD_MARGIN,
    ...shadow.card,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryPill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  categoryText: { fontSize: 11, fontWeight: '700', color: colors.accent, letterSpacing: 0.3 },
  deleteButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink },
  description: { fontSize: 14, color: colors.inkSoft, marginTop: 4, lineHeight: 20 },
  mediaWrapper: { marginTop: 10, marginBottom: 4 },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statsRow: { flexDirection: 'row' },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  statItemActive: { backgroundColor: colors.accentSoft },
  statText: { marginLeft: 5, fontSize: 13, color: colors.muted, fontWeight: '600' },
  statTextActive: { color: colors.accent },
  date: { fontSize: 12, color: colors.muted },
}));
