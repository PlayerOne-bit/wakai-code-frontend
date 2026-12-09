import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInputProps,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutUp,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import api from '../api/config';
import { useAuth } from '../context/AuthContext';
import type { AuthResponse } from '../lib/session';
import PressableScale from '../components/ui/PressableScale';
import CodeInput from '../components/ui/CodeInput';
import { lightColors as colors, gradients, radius, shadow } from '../constants/theme';
import { centered, useResponsive } from '../hooks/useResponsive';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Input whose border and icon glow to the accent color while focused.
function Field({ icon, ...props }: TextInputProps & { icon: IconName }) {
  const focus = useSharedValue(0);
  const [focused, setFocused] = useState(false);

  const boxStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.value, [0, 1], ['rgba(255,255,255,0.15)', colors.accent]),
    backgroundColor: interpolateColor(
      focus.value,
      [0, 1],
      ['rgba(255,255,255,0.06)', 'rgba(224,69,95,0.10)']
    ),
  }));

  return (
    <Animated.View style={[styles.field, boxStyle]}>
      <Ionicons name={icon} size={18} color={focused ? colors.accent : colors.deepSoft} />
      <TextInput
        {...props}
        placeholderTextColor="rgba(229,184,184,0.6)"
        style={styles.input}
        onFocus={e => {
          setFocused(true);
          focus.set(withTiming(1, { duration: 200 }));
          props.onFocus?.(e);
        }}
        onBlur={e => {
          setFocused(false);
          focus.set(withTiming(0, { duration: 200 }));
          props.onBlur?.(e);
        }}
      />
    </Animated.View>
  );
}

export default function LoginScreen() {
  const { isWide } = useResponsive();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'reset' | 'verify'>('login');
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const isSignup = mode === 'signup';
  // forgot: ask for the email. reset: enter the emailed code and a new password.
  // verify: enter the code from the signup email.
  const isRecovery = mode === 'forgot' || mode === 'reset' || mode === 'verify';
  const needsCode = mode === 'reset' || mode === 'verify';

  function goTo(next: typeof mode) {
    setMode(next);
    setError('');
    setInfo('');
    if (next === 'reset' || next === 'login') setPassword('');
    if (next === 'reset' || next === 'verify') setCode('');
  }

  async function resendConfirmation() {
    setError('');
    setInfo('');
    try {
      const res = await api.post<{ message: string }>('/api/auth/resend-confirmation', {
        email: email.trim(),
      });
      setInfo(res.data.message);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not send a new code. Try again.');
    }
  }

  function switchMode() {
    goTo(mode === 'login' ? 'signup' : 'login');
  }

  const submitLabel = {
    login: 'Log In',
    signup: 'Create account',
    forgot: 'Send reset code',
    reset: 'Reset password',
    verify: 'Confirm email',
  }[mode];
  const failLabel = {
    login: 'Login failed. Try again.',
    signup: 'Sign up failed. Try again.',
    forgot: 'Could not send the code. Try again.',
    reset: 'Could not reset the password. Try again.',
    verify: 'Could not confirm your email. Try again.',
  }[mode];

  // Shake the form on error
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  // Gentle floating glow behind the logo
  const float = useSharedValue(0);
  useEffect(() => {
    float.set(withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    ));
  }, [float]);
  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: float.value * -8 }, { scale: 1 + float.value * 0.06 }],
    opacity: 0.55 + float.value * 0.25,
  }));

  // codeOverride: CodeInput hands over the finished code before `code` state updates.
  async function handleSubmit(codeOverride?: unknown) {
    const codeValue = typeof codeOverride === 'string' ? codeOverride : code;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await api.post<{ message: string }>('/api/auth/forgot-password', {
          email: email.trim(),
        });
        goTo('reset');
        setInfo(res.data.message);
        return;
      }

      if (mode === 'reset') {
        const res = await api.post<AuthResponse>('/api/auth/reset-password', {
          email: email.trim(),
          code: codeValue.trim(),
          password,
        });
        await login(res.data);
        router.replace('/(tabs)');
        return;
      }

      if (mode === 'verify') {
        const res = await api.post<AuthResponse>('/api/auth/verify-email', {
          email: email.trim(),
          code: codeValue.trim(),
        });
        await login(res.data);
        router.replace('/(tabs)');
        return;
      }

      if (isSignup) {
        const res = await api.post<Partial<AuthResponse> & { message: string }>('/api/auth/signup', {
          username: username.trim(),
          email: email.trim(),
          password,
        });
        if (res.data.access_token) {
          // Email confirmation is off — we're already signed in.
          await login(res.data as AuthResponse);
          router.replace('/(tabs)');
        } else {
          goTo('verify');
          setInfo('Account created! Enter the code we emailed you.');
        }
        return;
      }

      const res = await api.post<AuthResponse>('/api/auth/login', { email: email.trim(), password });
      await login(res.data);

      router.replace('/(tabs)');
    } catch (err: any) {
      if (mode === 'login' && err.response?.data?.code === 'email_not_confirmed') {
        goTo('verify');
        setInfo('Confirm your email first: enter the code we sent, or tap "Send it again".');
        return;
      }
      setError(err.response?.data?.error || failLabel);
      shake.set(withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-7, { duration: 50 }),
        withTiming(7, { duration: 50 }),
        withTiming(0, { duration: 50 })
      ));
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.flex}>
      <KeyboardAvoidingView
        style={[styles.container, isWide && centered(460)]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Animated.View entering={FadeIn.duration(700)} style={styles.brand}>
          <Animated.View style={[styles.glow, glowStyle]} />
          <Image
            source={require('../assets/images/icon.png')}
            style={styles.logo}
            accessibilityLabel="Wakai One logo"
          />
          <Text style={styles.title}>Wakai One</Text>
          <Text style={styles.tagline}>Build worlds. Ship work. Get paid.</Text>
        </Animated.View>

        <Animated.View style={shakeStyle} layout={LinearTransition.springify().damping(18)}>
          {isSignup && (
            <Animated.View
              entering={FadeInDown.springify().damping(16)}
              exiting={FadeOutUp.duration(160)}
            >
              <Field
                icon="person-outline"
                placeholder="Username"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
              />
            </Animated.View>
          )}

          <Animated.View
            entering={FadeInDown.delay(150).springify().damping(16)}
            layout={LinearTransition.springify().damping(18)}
          >
            <Field
              icon="mail-outline"
              placeholder="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
          </Animated.View>

          {needsCode && (
            <Animated.View
              entering={FadeInDown.springify().damping(16)}
              exiting={FadeOutUp.duration(160)}
            >
              <Text style={styles.codeLabel}>Code from your email</Text>
              <CodeInput
                value={code}
                onChangeText={setCode}
                autoFocus
                // Nothing else to fill in when confirming, so submit right away.
                onComplete={full => {
                  if (mode === 'verify' && !loading) handleSubmit(full);
                }}
              />
            </Animated.View>
          )}

          {mode !== 'forgot' && mode !== 'verify' && (
          <Animated.View
            entering={FadeInDown.delay(250).springify().damping(16)}
            exiting={FadeOutUp.duration(160)}
            layout={LinearTransition.springify().damping(18)}
          >
            <View>
              <Field
                icon="lock-closed-outline"
                placeholder={mode === 'reset' ? 'New password' : 'Password'}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={handleSubmit}
              />
              <PressableScale
                style={styles.eye}
                onPress={() => setShowPassword(s => !s)}
                hitSlop={10}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.deepSoft}
                />
              </PressableScale>
            </View>
          </Animated.View>
          )}

          {mode === 'login' && (
            <Animated.View entering={FadeIn.delay(300)} exiting={FadeOutUp.duration(160)}>
              <PressableScale onPress={() => goTo('forgot')} style={styles.forgotRow} hitSlop={8}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </PressableScale>
            </Animated.View>
          )}

          {error ? (
            <Animated.View entering={FadeInDown.duration(220)} style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#ffb3bf" />
              <Text style={styles.error}>{error}</Text>
            </Animated.View>
          ) : null}
          {info ? (
            <Animated.View entering={FadeInDown.duration(220)} style={styles.errorBox}>
              <Ionicons name="checkmark-circle" size={16} color="#9be7c0" />
              <Text style={[styles.error, { color: '#9be7c0' }]}>{info}</Text>
            </Animated.View>
          ) : null}

          <Animated.View
            entering={FadeInDown.delay(350).springify().damping(16)}
            layout={LinearTransition.springify().damping(18)}
          >
            <PressableScale onPress={handleSubmit} disabled={loading} haptic style={styles.buttonShadow}>
              <LinearGradient
                colors={gradients.accent}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.button}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>{submitLabel}</Text>
                    <Ionicons name="arrow-forward" size={18} color="#fff" />
                  </>
                )}
              </LinearGradient>
            </PressableScale>
          </Animated.View>

          <Animated.View entering={FadeIn.delay(500)} layout={LinearTransition.springify().damping(18)}>
            {isRecovery ? (
              <>
                {needsCode && (
                  <PressableScale
                    onPress={mode === 'verify' ? resendConfirmation : () => goTo('forgot')}
                    style={styles.switchRow}
                    hitSlop={8}
                  >
                    <Text style={styles.switchText}>
                      {'No code? '}
                      <Text style={styles.switchLink}>Send it again</Text>
                    </Text>
                  </PressableScale>
                )}
                <PressableScale onPress={() => goTo('login')} style={styles.switchRow} hitSlop={8}>
                  <Text style={styles.switchText}>
                    {mode === 'verify' ? 'Already confirmed? ' : 'Remembered it? '}
                    <Text style={styles.switchLink}>Back to log in</Text>
                  </Text>
                </PressableScale>
              </>
            ) : (
              <PressableScale onPress={switchMode} style={styles.switchRow} hitSlop={8}>
                <Text style={styles.switchText}>
                  {isSignup ? 'Already have an account? ' : 'New here? '}
                  <Text style={styles.switchLink}>{isSignup ? 'Log in' : 'Create an account'}</Text>
                </Text>
              </PressableScale>
            )}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  brand: { alignItems: 'center', marginBottom: 40 },
  glow: {
    position: 'absolute',
    top: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.accent,
    opacity: 0.6,
    ...Platform.select({ web: { filter: 'blur(40px)' } as any, default: {} }),
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    marginBottom: 18,
  },
  title: { fontSize: 32, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  tagline: { fontSize: 14, color: colors.deepSoft, marginTop: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  input: { flex: 1, color: '#fff', paddingVertical: 14, paddingHorizontal: 10, fontSize: 15 },
  eye: { position: 'absolute', right: 14, top: 16 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  error: { color: '#ffb3bf', marginLeft: 6, fontSize: 13 },
  buttonShadow: { ...shadow.float, shadowColor: colors.accent, marginTop: 8, borderRadius: radius.md },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.md,
    paddingVertical: 16,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  codeLabel: { color: colors.deepSoft, fontSize: 13, marginBottom: 8, marginLeft: 2 },
  forgotRow: { alignSelf: 'flex-end', marginTop: -4, marginBottom: 8 },
  forgotText: { color: colors.deepSoft, fontSize: 13, fontWeight: '600' },
  switchRow: { alignItems: 'center', marginTop: 22 },
  switchText: { color: colors.deepSoft, fontSize: 14 },
  switchLink: { color: '#fff', fontWeight: '700' },
});
