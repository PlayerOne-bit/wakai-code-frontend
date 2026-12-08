import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { lightColors as colors, radius } from '../../constants/theme';

type Props = {
  value: string;
  onChangeText: (code: string) => void;
  /** Called with the full code once every box is filled. */
  onComplete?: (code: string) => void;
  length?: number;
  autoFocus?: boolean;
};

// One box per digit, drawn over a single invisible TextInput. Keeping one
// real input means paste and the keyboard's "From Messages/Mail" code
// suggestion still fill every box at once.
export default function CodeInput({ value, onChangeText, onComplete, length = 6, autoFocus }: Props) {
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, length);
    onChangeText(digits);
    if (digits.length === length && digits !== value) onComplete?.(digits);
  }

  return (
    <Pressable onPress={() => inputRef.current?.focus()} style={styles.row} accessibilityLabel="Verification code">
      {Array.from({ length }, (_, i) => {
        const digit = value[i];
        const active = focused && i === activeIndex;
        return (
          <View
            key={i}
            style={[styles.box, digit ? styles.boxFilled : null, active ? styles.boxActive : null]}
          >
            {digit ? (
              <Animated.Text entering={ZoomIn.springify().damping(14)} style={styles.digit}>
                {digit}
              </Animated.Text>
            ) : active ? (
              <Caret />
            ) : null}
          </View>
        );
      })}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={length}
        autoFocus={autoFocus}
        caretHidden
        // Not opacity 0: iOS skips code autofill for fully transparent inputs.
        style={styles.hiddenInput}
      />
    </Pressable>
  );
}

function Caret() {
  const blink = useSharedValue(1);
  useEffect(() => {
    blink.set(withRepeat(
      withSequence(withTiming(0, { duration: 450 }), withTiming(1, { duration: 450 })),
      -1
    ));
  }, [blink]);
  const style = useAnimatedStyle(() => ({ opacity: blink.value }));
  return <Animated.View style={[styles.caret, style]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  box: {
    flex: 1,
    height: 56,
    borderWidth: 1.5,
    borderRadius: radius.md,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxFilled: { borderColor: 'rgba(255,255,255,0.35)' },
  boxActive: { borderColor: colors.accent, backgroundColor: 'rgba(224,69,95,0.10)' },
  digit: { color: '#fff', fontSize: 22, fontWeight: '700' },
  caret: { width: 2, height: 24, borderRadius: 1, backgroundColor: colors.accent },
  hiddenInput: {
    ...StyleSheet.absoluteFill,
    opacity: 0.011,
    color: 'transparent',
  },
});
