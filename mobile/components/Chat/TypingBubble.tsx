// components/Chat/TypingBubble.tsx — three bouncing dots ("is typing…")
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { makeStyles } from '../../context/ThemeContext';
import { radius, shadow } from '../../constants/theme';

function Dot({ delay }: { delay: number }) {
  const styles = useStyles();
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(
      withDelay(
        delay,
        withRepeat(withSequence(withTiming(-4, { duration: 260 }), withTiming(0, { duration: 260 })), -1, false)
      )
    );
  }, [delay, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.dot, style]} />;
}

export default function TypingBubble() {
  const styles = useStyles();
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.row}>
      <View style={styles.bubble} accessibilityLabel="Typing">
        <Dot delay={0} />
        <Dot delay={140} />
        <Dot delay={280} />
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles(colors => ({
  row: { alignSelf: 'flex-start', marginTop: 8, marginBottom: 2 },
  bubble: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderBottomLeftRadius: 6,
    backgroundColor: colors.bubbleTheirs,
    ...shadow.card,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.muted },
}));
