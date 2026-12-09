import { Stack } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { UploadProvider } from '../context/UploadContext';
import { SocketProvider } from '../context/SocketContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import PushManager from '../components/PushManager';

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
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen name="conversation/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="projects" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="posts/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen
            name="edit-post/[id]"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="edit-profile"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
      {/* After the Stack so notification taps navigate once routes are mounted */}
      {user && <PushManager />}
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
