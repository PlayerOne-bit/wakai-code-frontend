// components/ui/SearchField.tsx — rounded search box with a clear button.
import React, { useCallback, useRef, useState } from 'react';
import { TextInput, StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { ZoomIn, ZoomOut, interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import PressableScale from './PressableScale';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius } from '../../constants/theme';
import { useFocusEffect } from 'expo-router';
import { registerSearchFocus } from '../../lib/desktop';

export default function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  style,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Desktop: Ctrl+K focuses the search box of whichever screen is showing.
  useFocusEffect(useCallback(() => registerSearchFocus(() => inputRef.current?.focus()), []));
  const focus = useDerivedValue(() => withTiming(focused ? 1 : 0, { duration: 180 }));
  const boxStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.value, [0, 1], [colors.surfaceMuted, colors.accent]),
  }));

  return (
    <Animated.View style={[styles.box, boxStyle, style]}>
      <Ionicons name="search" size={16} color={focused ? colors.accent : colors.muted} />
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="never"
      />
      {value.length > 0 && (
        <Animated.View entering={ZoomIn.duration(150)} exiting={ZoomOut.duration(120)}>
          <PressableScale onPress={() => onChangeText('')} hitSlop={8} scaleTo={0.8} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </PressableScale>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const useStyles = makeStyles(colors => ({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    backgroundColor: colors.surfaceMuted,
  },
  input: { flex: 1, paddingVertical: 10, fontSize: 15, color: colors.ink },
}));
