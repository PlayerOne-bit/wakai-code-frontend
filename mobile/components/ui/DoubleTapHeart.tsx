// components/ui/DoubleTapHeart.tsx — double-tap to like, with a heart burst.
// A single tap waits briefly to make sure it isn't the first of two.
import React, { useRef } from 'react';
import { Pressable, StyleSheet, StyleProp, ViewStyle, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const DOUBLE_TAP_MS = 260;

export default function DoubleTapHeart({
  children,
  onDoubleTap,
  onSingleTap,
  style,
  size = 90,
}: {
  children: React.ReactNode;
  onDoubleTap: () => void;
  onSingleTap?: () => void;
  style?: StyleProp<ViewStyle>;
  size?: number;
}) {
  const lastTap = useRef(0);
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  const heartStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  function burst() {
    scale.set(withSequence(withSpring(1.15, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 10 })));
    opacity.set(withSequence(withTiming(1, { duration: 80 }), withDelay(450, withTiming(0, { duration: 250 }))));
  }

  function handlePress() {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      if (singleTimer.current) clearTimeout(singleTimer.current);
      singleTimer.current = null;
      lastTap.current = 0;
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      burst();
      onDoubleTap();
      return;
    }
    lastTap.current = now;
    if (onSingleTap) {
      singleTimer.current = setTimeout(() => {
        singleTimer.current = null;
        onSingleTap();
      }, DOUBLE_TAP_MS);
    }
  }

  return (
    <Pressable onPress={handlePress} style={style} accessibilityHint="Double-tap to like">
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, heartStyle]}>
        <Ionicons name="heart" size={size} color="#fff" style={styles.shadow} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center' },
  shadow: {
    textShadowColor: 'rgba(224,69,95,0.85)',
    textShadowRadius: 18,
    textShadowOffset: { width: 0, height: 0 },
  },
});
