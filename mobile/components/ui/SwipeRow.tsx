// components/ui/SwipeRow.tsx — swipe a row right or left to trigger an action.
// Swiping right reveals `left` (e.g. Accept), swiping left reveals `right`
// (e.g. Decline). Releasing past the threshold fires the action and snaps back.
import React, { useRef } from 'react';
import { StyleSheet, Text, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import ReanimatedSwipeable, { SwipeDirection, SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { Extrapolation, interpolate, SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { radius } from '../../constants/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type SwipeAction = {
  label: string;
  icon: IconName;
  color: string;
  onTrigger: () => void;
};

const ACTION_WIDTH = 96;

function ActionPanel({ action, progress, side }: { action: SwipeAction; progress: SharedValue<number>; side: 'left' | 'right' }) {
  // Icon grows in as the row is dragged, so the gesture feels "armed".
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 0.6, 1], [0.5, 0.9, 1.1], Extrapolation.CLAMP) }],
    opacity: interpolate(progress.value, [0, 0.3], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <Animated.View
      style={[
        styles.panel,
        { backgroundColor: action.color, alignItems: side === 'left' ? 'flex-start' : 'flex-end' },
      ]}
    >
      <Animated.View style={[styles.panelInner, iconStyle]}>
        <Ionicons name={action.icon} size={22} color="#fff" />
        <Text style={styles.panelText}>{action.label}</Text>
      </Animated.View>
    </Animated.View>
  );
}

export default function SwipeRow({
  left,
  right,
  children,
}: {
  left?: SwipeAction;
  right?: SwipeAction;
  children: React.ReactNode;
}) {
  const ref = useRef<SwipeableMethods>(null);

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.6}
      leftThreshold={ACTION_WIDTH * 0.8}
      rightThreshold={ACTION_WIDTH * 0.8}
      overshootLeft={false}
      overshootRight={false}
      containerStyle={styles.container}
      renderLeftActions={left ? progress => <ActionPanel action={left} progress={progress} side="left" /> : undefined}
      renderRightActions={right ? progress => <ActionPanel action={right} progress={progress} side="right" /> : undefined}
      onSwipeableOpen={direction => {
        // RIGHT = the row moved right, revealing the left action.
        const action = direction === SwipeDirection.RIGHT ? left : right;
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        ref.current?.close();
        action?.onTrigger();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: radius.md, marginBottom: 10 },
  panel: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    borderRadius: radius.md,
    paddingHorizontal: 22,
  },
  panelInner: { alignItems: 'center', gap: 2, width: ACTION_WIDTH - 44 },
  panelText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
