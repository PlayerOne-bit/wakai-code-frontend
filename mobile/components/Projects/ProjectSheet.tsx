// components/Projects/ProjectSheet.tsx — bottom sheet to add or edit a project
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { gradients, radius, shadow } from '../../constants/theme';
import { Project, ProjectInput, ProjectStatus } from '../../types/project';

type Props = {
  visible: boolean;
  project: Project | null; // null = new
  /** Usernames of people you've chatted with — picking one links the project to them. */
  clientSuggestions: string[];
  /** Pre-fills the client for a new project (e.g. "+ Project" from a chat). */
  presetClientName?: string;
  onClose: () => void;
  onSave: (input: ProjectInput) => Promise<void>;
  onDelete?: () => void;
};

export default function ProjectSheet(props: Props) {
  // Remount the form each time it opens so it starts from the right values.
  return (
    <Modal visible={props.visible} animationType="slide" transparent onRequestClose={props.onClose}>
      {props.visible && <SheetBody key={props.project?._id ?? 'new'} {...props} />}
    </Modal>
  );
}

function SheetBody({ project, clientSuggestions, presetClientName, onClose, onSave, onDelete }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [title, setTitle] = useState(project?.title ?? '');
  const [clientName, setClientName] = useState(project?.clientName ?? presetClientName ?? '');
  const [amount, setAmount] = useState(project ? String(project.amount) : '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'active');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toggleWidth, setToggleWidth] = useState(0);

  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(status === 'active' ? 0 : toggleWidth, { damping: 18, stiffness: 220 }) }],
  }));

  const typed = clientName.trim().toLowerCase();
  const suggestions = clientSuggestions
    .filter(n => n.toLowerCase().includes(typed) && n.toLowerCase() !== typed)
    .slice(0, 6);
  // The server links a project to a chat when the name is that client's username.
  const linked = typed !== '' && clientSuggestions.some(n => n.toLowerCase() === typed);

  async function save() {
    if (!title.trim()) {
      setError('Give the project a title.');
      return;
    }
    const value = amount.trim() === '' ? 0 : Number(amount.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) {
      setError('Amount must be a positive number.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ title: title.trim(), clientName: clientName.trim(), amount: value, status });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not save. Try again.');
      setSaving(false);
    }
  }

  return (
    <View style={styles.backdrop}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{project ? 'Edit project' : 'New project'}</Text>
            <PressableScale onPress={onClose} scaleTo={0.85} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.muted} />
            </PressableScale>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={t => setTitle(t.slice(0, 80))}
              placeholder="e.g. Character rig for indie game"
              placeholderTextColor={colors.muted}
              autoFocus={!project}
            />

            <Text style={styles.label}>Client</Text>
            <TextInput
              style={styles.input}
              value={clientName}
              onChangeText={t => setClientName(t.slice(0, 60))}
              placeholder="Optional — pick a chat client to link them"
              placeholderTextColor={colors.muted}
            />
            {linked && (
              <Animated.View entering={FadeIn.duration(150)} style={styles.linkedRow}>
                <Ionicons name="link" size={13} color={colors.success} />
                <Text style={[styles.linkedText, { color: colors.success }]}>Linked to your chat with {clientName.trim()}</Text>
              </Animated.View>
            )}
            {suggestions.length > 0 && (
              <Animated.View entering={FadeIn.duration(150)} style={styles.suggestions}>
                {suggestions.map(n => (
                  <PressableScale key={n} onPress={() => setClientName(n)} style={styles.suggestion} scaleTo={0.94}>
                    <Ionicons name="person-outline" size={12} color={colors.inkSoft} />
                    <Text style={styles.suggestionText}>{n}</Text>
                  </PressableScale>
                ))}
              </Animated.View>
            )}

            <Text style={styles.label}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={styles.currency}>$</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={amount}
                onChangeText={t => setAmount(t.replace(/[^0-9.,]/g, '').slice(0, 11))}
                placeholder="0"
                placeholderTextColor={colors.muted}
                keyboardType="decimal-pad"
              />
            </View>

            <Text style={styles.label}>Status</Text>
            <View
              style={styles.toggle}
              onLayout={e => setToggleWidth((e.nativeEvent.layout.width - 8) / 2)}
            >
              {toggleWidth > 0 && <Animated.View style={[styles.toggleIndicator, { width: toggleWidth }, indicator]} />}
              {(['active', 'completed'] as const).map(s => (
                <PressableScale key={s} style={styles.toggleOption} onPress={() => setStatus(s)} haptic scaleTo={0.96}>
                  <Ionicons
                    name={s === 'active' ? 'time-outline' : 'checkmark-circle-outline'}
                    size={15}
                    color={status === s ? colors.accent : colors.muted}
                  />
                  <Text style={[styles.toggleText, status === s && styles.toggleTextActive]}>
                    {s === 'active' ? 'Active' : 'Completed'}
                  </Text>
                </PressableScale>
              ))}
            </View>
            <Text style={styles.hint}>Completed projects count toward your earnings.</Text>

            {error ? (
              <Animated.View entering={FadeIn} style={styles.errorRow}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            ) : null}

            <PressableScale onPress={save} disabled={saving} haptic style={styles.saveShadow}>
              <LinearGradient colors={gradients.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.saveButton}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{project ? 'Save' : 'Add project'}</Text>}
              </LinearGradient>
            </PressableScale>

            {project && onDelete && (
              <PressableScale onPress={onDelete} style={styles.deleteButton} hitSlop={6}>
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
                <Text style={styles.deleteText}>Delete project</Text>
              </PressableScale>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const useStyles = makeStyles(colors => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    // Full width on phones; a centered card on wide screens.
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: '88%',
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginTop: 8 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  body: { paddingHorizontal: 20, paddingBottom: 32 },
  label: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginTop: 14, marginBottom: 8 },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
  },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  linkedRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  linkedText: { fontSize: 12, fontWeight: '600' },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionText: { fontSize: 12, color: colors.inkSoft, fontWeight: '600' },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currency: { fontSize: 18, fontWeight: '800', color: colors.inkSoft },
  toggle: { flexDirection: 'row', padding: 4, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  toggleIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  toggleOption: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 10 },
  toggleText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  toggleTextActive: { color: colors.ink },
  hint: { fontSize: 12, color: colors.muted, marginTop: 6 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  saveShadow: { ...shadow.float, shadowColor: colors.accent, borderRadius: radius.md, marginTop: 20 },
  saveButton: { paddingVertical: 15, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  deleteButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 16, paddingVertical: 8 },
  deleteText: { color: colors.danger, fontWeight: '700', fontSize: 14 },
}));
