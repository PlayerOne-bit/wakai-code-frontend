// app/(tabs)/_layout.tsx
import React, { useEffect } from 'react';
import { ColorValue, Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { makeStyles, useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Icon lifts and grows when its tab is focused, with a small pill
// indicator fading in underneath.
function TabIcon({
  focused,
  color,
  icon,
  iconFocused,
}: {
  focused: boolean;
  color: ColorValue;
  icon: IconName;
  iconFocused: IconName;
}) {
  const styles = useStyles();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(focused ? 1 : 0, { damping: 12, stiffness: 180 }));
  }, [focused, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + progress.value * 0.15 },
      { translateY: -progress.value * 2 },
    ],
  }));

  const dotStyle = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: 180 }),
    transform: [{ scaleX: progress.value }],
  }));

  return (
    <Animated.View style={styles.iconWrap}>
      <Animated.View style={iconStyle}>
        <Ionicons name={focused ? iconFocused : icon} size={23} color={color as string} />
      </Animated.View>
      <Animated.View style={[styles.dot, dotStyle]} />
    </Animated.View>
  );
}

const tapHaptic = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

export default function TabsLayout() {
  const { colors } = useTheme();
  const { isOwner } = useAuth();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: Platform.OS === 'ios' ? 88 : 66,
          paddingTop: 6,
        },
        animation: 'shift',
      }}
      screenListeners={{ tabPress: tapHaptic }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isOwner ? 'Dashboard' : 'Account',
          tabBarIcon: ({ color, focused }) =>
            isOwner ? (
              <TabIcon focused={focused} color={color} icon="grid-outline" iconFocused="grid" />
            ) : (
              <TabIcon focused={focused} color={color} icon="person-circle-outline" iconFocused="person-circle" />
            ),
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: isOwner ? 'Posts' : 'Portfolio',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused} color={color} icon="images-outline" iconFocused="images" />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon="chatbubble-outline"
              iconFocused="chatbubble"
            />
          ),
        }}
      />
    </Tabs>
  );
}

const useStyles = makeStyles(colors => ({
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: 16,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
    marginTop: 3,
  },
}));
