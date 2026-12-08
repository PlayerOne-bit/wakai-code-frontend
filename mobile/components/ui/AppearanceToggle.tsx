// components/ui/AppearanceToggle.tsx — System / Light / Dark segmented control
import React, { useState } from 'react';
import { View, Text, LayoutChangeEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import PressableScale from './PressableScale';
import { radius, shadow } from '../../constants/theme';
import { makeStyles, ThemePreference, useTheme } from '../../context/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const OPTIONS: { key: ThemePreference; label: string; icon: IconName }[] = [
  { key: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Light', icon: 'sunny-outline' },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function AppearanceToggle() {
  const styles = useStyles();
  const { colors, preference, setPreference } = useTheme();
  const [segment, setSegment] = useState(0);
  const index = OPTIONS.findIndex(o => o.key === preference);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(index * segment, { damping: 18, stiffness: 220 }) }],
  }));

  return (
    <View
      style={styles.track}
      onLayout={(e: LayoutChangeEvent) => setSegment((e.nativeEvent.layout.width - 8) / OPTIONS.length)}
    >
      {segment > 0 && <Animated.View style={[styles.indicator, { width: segment }, indicatorStyle]} />}
      {OPTIONS.map(o => {
        const active = o.key === preference;
        return (
          <PressableScale
            key={o.key}
            style={styles.option}
            onPress={() => setPreference(o.key)}
            haptic
            scaleTo={0.95}
          >
            <Ionicons name={o.icon} size={15} color={active ? colors.accent : colors.muted} />
            <Text style={[styles.label, active && styles.labelActive]}>{o.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(colors => ({
  track: {
    flexDirection: 'row',
    padding: 4,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    ...shadow.card,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  labelActive: { color: colors.ink },
}));
