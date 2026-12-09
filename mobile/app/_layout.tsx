import { View, ActivityIndicator, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
// Expo Router 58 ships its own React Navigation copy — its theme must come from expo-router.
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { UploadProvider } from '../context/UploadContext';
import { SocketProvider } from '../context/SocketContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import PushManager from '../components/PushManager';
import DesktopShell from '../components/DesktopShell';
import { desktop } from '../lib/desktop';
import { MAX_FORM, centered, useResponsive } from '../hooks/useResponsive';

function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.accent} />
    </View>
  );
}

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { colors, isDark } = useTheme();
  const { isWide } = useResponsive();
  // Wide windows (desktop app, tablets): pushed screens center at a readable width.
  const pageStyle = isWide ? { backgroundColor: colors.bg, ...centered(960) } : { backgroundColor: colors.bg };
  const formStyle = isWide ? { backgroundColor: colors.bg, ...centered(MAX_FORM) } : { backgroundColor: colors.bg };

  // Navigation containers paint their own backgrounds during transitions;
  // matching them to the palette avoids white flashes in dark mode.
  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.border,
    },
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <NavThemeProvider value={navTheme}>
      {/* Paints behind centered screens on wide windows (web/desktop would
          otherwise show the browser's default white around them). */}
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Login sits on a dark gradient, so it always wants light status icons */}
      <StatusBar style={!user || isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.bg } }}>
        {/* Stack only accepts Screen/Protected children — no fragments.
            Protected swaps the available screens on login/logout and
            redirects automatically. */}
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="upload"
            options={{ presentation: 'modal', animation: 'slide_from_bottom', contentStyle: formStyle }}
          />
          <Stack.Screen name="conversation/[id]" options={{ animation: 'slide_from_right', contentStyle: pageStyle }} />
          <Stack.Screen name="projects" options={{ animation: 'slide_from_right', contentStyle: pageStyle }} />
          <Stack.Screen name="posts/[id]" options={{ animation: 'slide_from_right', contentStyle: pageStyle }} />
          <Stack.Screen
            name="edit-post/[id]"
            options={{ presentation: 'modal', animation: 'slide_from_bottom', contentStyle: formStyle }}
          />
          <Stack.Screen
            name="edit-profile"
            options={{ presentation: 'modal', animation: 'slide_from_bottom', contentStyle: formStyle }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
      {/* After the Stack so notification taps navigate once routes are mounted */}
      {/* Phones only: expo-notifications' response hooks throw on web/desktop. */}
      {user && Platform.OS !== 'web' && <PushManager />}
      {/* Desktop app only: shortcuts, menu commands, notifications. */}
      {user && desktop && <DesktopShell />}
      </View>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    // Required for swipe gestures (react-native-gesture-handler).
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <SocketProvider>
            <UploadProvider>
              <RootNavigator />
            </UploadProvider>
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
