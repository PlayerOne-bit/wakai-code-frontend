// components/Post/CategorySortBar.tsx
import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import SearchField from '../ui/SearchField';
import { radius } from '../../constants/theme';
import { makeStyles, useTheme } from '../../context/ThemeContext';

type SortOption = 'recent' | 'liked' | 'commented';
type IconName = React.ComponentProps<typeof Ionicons>['name'];

const SORT_OPTIONS: { key: SortOption; label: string; icon: IconName }[] = [
  { key: 'recent', label: 'Recent', icon: 'time-outline' },
  { key: 'liked', label: 'Most Liked', icon: 'heart-outline' },
  { key: 'commented', label: 'Most Commented', icon: 'chatbubble-outline' },
];
const CATEGORIES = ['All', 'Design', 'Code', 'Art', 'Photography'];

type Props = {
  sortBy: SortOption;
  setSortBy: (s: SortOption) => void;
  category: string;
  setCategory: (c: string) => void;
  search: string;
  setSearch: (s: string) => void;
};

// Chip whose background crossfades between idle and active colors.
function Chip({
  label,
  active,
  onPress,
  icon,
  activeColor,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: IconName;
  activeColor: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const progress = useDerivedValue(() => withTiming(active ? 1 : 0, { duration: 220 }));
  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.surfaceMuted, activeColor]),
  }));

  return (
    <PressableScale onPress={onPress} haptic scaleTo={0.92}>
      <Animated.View style={[styles.chip, bgStyle]}>
        {icon && (
          <Ionicons
            name={icon}
            size={13}
            color={active ? '#fff' : colors.inkSoft}
            style={{ marginRight: 4 }}
          />
        )}
        <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
      </Animated.View>
    </PressableScale>
  );
}

export default function CategorySortBar({ sortBy, setSortBy, category, setCategory, search, setSearch }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <SearchField value={search} onChangeText={setSearch} placeholder="Search posts" style={styles.search} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {SORT_OPTIONS.map(o => (
          <Chip
            key={o.key}
            label={o.label}
            icon={o.icon}
            active={sortBy === o.key}
            onPress={() => setSortBy(o.key)}
            activeColor={colors.deep}
          />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {CATEGORIES.map(c => (
          <Chip
            key={c}
            label={c}
            active={category === c}
            onPress={() => setCategory(c)}
            activeColor={colors.accent}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles(colors => ({
  container: {
    backgroundColor: colors.surface, // solid — required so sticky bar doesn't show posts through it
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  search: { marginHorizontal: 12, marginTop: 4, marginBottom: 2 },
  chipRow: { paddingHorizontal: 12, paddingVertical: 4, gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  chipText: { fontSize: 13, color: colors.inkSoft, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '700' },
}));
