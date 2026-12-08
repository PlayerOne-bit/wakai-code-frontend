// components/ui/AnimatedNumber.tsx
// Counts up from the previous value to the new one. Runs on the JS thread
// with requestAnimationFrame — cheap enough for a handful of dashboard tiles.
import React, { useEffect, useRef, useState } from 'react';
import { Text, TextStyle, StyleProp } from 'react-native';

type Props = {
  value: number;
  duration?: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export default function AnimatedNumber({
  value,
  duration = 900,
  format = n => Math.round(n).toLocaleString(),
  style,
}: Props) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const start = Date.now();
    let frame: number;

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const next = from + (value - from) * easeOutCubic(t);
      setDisplay(next);
      if (t < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      fromRef.current = value;
    };
  }, [value, duration]);

  return <Text style={style}>{format(display)}</Text>;
}
