// components/Dashboard/EarningsChart.tsx — completed-project earnings,
// one column per month. Single series: one hue (accent), no legend box —
// the card title names it. Tap a column to read its value (the mobile
// stand-in for a hover tooltip); the current month is selected by default.
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { radius, shadow } from '../../constants/theme';

export type MonthAmount = { month: string; amount: number }; // month = "YYYY-MM"

const PLOT_HEIGHT = 120;
const BAR_MAX_WIDTH = 24; // never fill the slot — leftover is air
const MIN_VISIBLE = 3; // a non-zero month still shows a sliver

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

function monthName(key: string, style: 'short' | 'long') {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', style === 'long' ? { month: 'long', year: 'numeric' } : { month: 'short' });
}

function Bar({ height, index, dimmed, color }: { height: number; index: number; dimmed: boolean; color: string }) {
  const h = useSharedValue(0);
  useEffect(() => {
    // Grow from the baseline, staggered left to right.
    h.set(withDelay(index * 60, withSpring(height, { damping: 16, stiffness: 140 })));
  }, [height, index, h]);

  const style = useAnimatedStyle(() => ({
    height: h.value,
    opacity: withTiming(dimmed ? 0.45 : 1, { duration: 180 }),
  }));

  return (
    <Animated.View
      style={[
        {
          width: '100%',
          maxWidth: BAR_MAX_WIDTH,
          backgroundColor: color,
          // 4px rounded data-end, square at the baseline
          borderTopLeftRadius: 4,
          borderTopRightRadius: 4,
        },
        style,
      ]}
    />
  );
}

export default function EarningsChart({ data }: { data: MonthAmount[] | null }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<number | null>(null);

  const months = data ?? [];
  const max = Math.max(0, ...months.map(m => m.amount));
  const empty = months.length > 0 && max === 0;
  const active = selected ?? months.length - 1; // default: current month
  const current = months[active];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Earnings</Text>
          <Text style={styles.subtitle}>Completed projects · last 6 months</Text>
        </View>
        {current && !empty && (
          <Animated.View key={current.month} entering={FadeIn.duration(180)} style={styles.readout}>
            <Text style={styles.readoutValue}>{money(current.amount)}</Text>
            <Text style={styles.readoutLabel}>{monthName(current.month, 'long')}</Text>
          </Animated.View>
        )}
      </View>

      {data === null ? (
        <View style={[styles.plot, styles.center]}>
          <Text style={styles.muted}>Loading…</Text>
        </View>
      ) : empty ? (
        <View style={[styles.plot, styles.center]}>
          <Ionicons name="bar-chart-outline" size={26} color={colors.muted} />
          <Text style={styles.muted}>Complete a project to see earnings here.</Text>
        </View>
      ) : (
        <>
          <View style={styles.plot}>
            {months.map((m, i) => {
              const h = max > 0 ? Math.max(m.amount > 0 ? MIN_VISIBLE : 0, (m.amount / max) * PLOT_HEIGHT) : 0;
              return (
                // The whole column is the hit target, not just the painted bar.
                <Pressable
                  key={m.month}
                  style={styles.column}
                  onPress={() => setSelected(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`${monthName(m.month, 'long')}: ${money(m.amount)}`}
                  accessibilityState={{ selected: i === active }}
                >
                  <Bar height={h} index={i} dimmed={i !== active} color={colors.accent} />
                </Pressable>
              );
            })}
          </View>
          <View style={styles.baseline} />
          <View style={styles.axis}>
            {months.map((m, i) => (
              <Text key={m.month} style={[styles.axisLabel, i === active && styles.axisLabelActive]}>
                {monthName(m.month, 'short')}
              </Text>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles(colors => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 16,
    ...shadow.card,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  title: { fontSize: 15, fontWeight: '700', color: colors.ink },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  readout: { alignItems: 'flex-end' },
  readoutValue: { fontSize: 17, fontWeight: '800', color: colors.ink },
  readoutLabel: { fontSize: 11, color: colors.muted, marginTop: 1 },
  plot: { height: PLOT_HEIGHT, flexDirection: 'row', alignItems: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 8 },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 4 },
  // Hairline, solid, one step off the surface — recessive.
  baseline: { height: 1, backgroundColor: colors.border },
  axis: { flexDirection: 'row', marginTop: 6 },
  axisLabel: { flex: 1, textAlign: 'center', fontSize: 11, color: colors.muted },
  axisLabelActive: { color: colors.ink, fontWeight: '700' },
  muted: { fontSize: 13, color: colors.muted, textAlign: 'center' },
}));
