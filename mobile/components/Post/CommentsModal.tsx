import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
    Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import { radius, staggerDelay } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';

type Comment = {
  _id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  comments: Comment[];
  onSubmit: (text: string) => void;
  /** Long-press to delete: offered on your own comments, or all of them for the owner. */
  canDelete?: (comment: Comment) => boolean;
  onDelete?: (comment: Comment) => void;
};

export default function CommentsModal({ visible, onClose, comments, onSubmit, canDelete, onDelete }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [text, setText] = useState('');

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setText('');
  }

  const canSend = text.trim().length > 0;
  const sendStyle = useAnimatedStyle(() => ({
    opacity: withSpring(canSend ? 1 : 0.4),
    transform: [{ scale: withSpring(canSend ? 1 : 0.85, { damping: 12 }) }],
  }));

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={styles.backdropTouchable} onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheet}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.headerText}>
              Comments {comments.length > 0 ? `(${comments.length})` : ''}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={comments}
            keyExtractor={item => item._id}
            style={styles.list}
            renderItem={({ item, index }) => (
              <Animated.View
                entering={FadeInDown.delay(staggerDelay(index, 40)).springify().damping(16)}
              >
              <Pressable
                style={styles.commentRow}
                disabled={!onDelete || !canDelete?.(item)}
                delayLongPress={350}
                onLongPress={() =>
                  Alert.alert('Delete comment?', item.text.length > 80 ? `${item.text.slice(0, 80)}…` : item.text, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => onDelete?.(item) },
                  ])
                }
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarLetter}>{item.authorName.charAt(0)}</Text>
                </View>
                <View style={styles.commentBody}>
                  <Text style={styles.commentAuthor}>{item.authorName}</Text>
                  <Text style={styles.commentText}>{item.text}</Text>
                </View>
              </Pressable>
              </Animated.View>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No comments yet — be the first.</Text>
            }
          />

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Add a comment..."
              placeholderTextColor={colors.muted}
              value={text}
              onChangeText={setText}
              multiline
            />
            <PressableScale onPress={handleSend} disabled={!canSend} haptic scaleTo={0.85}>
              <Animated.View style={[styles.sendButton, sendStyle]}>
                <Ionicons name="send" size={16} color="#fff" />
              </Animated.View>
            </PressableScale>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(colors => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  backdropTouchable: { flex: 1 },
  sheet: {
    // Full width on phones; a centered card on wide screens.
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '75%',
    paddingBottom: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerText: { fontSize: 16, fontWeight: '800', color: colors.ink },
  list: { paddingHorizontal: 16 },
  commentRow: { flexDirection: 'row', paddingVertical: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.deep,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarLetter: { color: '#fff', fontWeight: '700', fontSize: 13 },
  commentBody: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderTopLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentAuthor: { fontSize: 13, fontWeight: '700', color: colors.ink },
  commentText: { fontSize: 13, color: colors.inkSoft, marginTop: 2 },
  emptyText: { textAlign: 'center', color: colors.muted, marginTop: 24, marginBottom: 24 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: colors.ink,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: colors.accent,
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
}));