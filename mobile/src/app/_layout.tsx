import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BottomNav, TAB_ROUTES } from '../components/BottomNav';
import { Welcome } from '../components/Welcome';
import { ensureSession } from '../lib/session';
import { loadLanguage, t } from '../lib/i18n';
import { registerPush, subscribePushNavigation } from '../lib/push';
import { getItem, setItem } from '../lib/storage';
import { colors, radius, space, type } from '../lib/theme';

const WELCOME_KEY = 'dishfilm.welcome.v1';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [welcomeDone, setWelcomeDone] = useState(true);
  const pathname = usePathname();

  const start = useCallback(() => {
    Promise.all([ensureSession(), getItem(WELCOME_KEY), loadLanguage()])
      .then(([, flag]) => {
        setWelcomeDone(flag === '1');
        setReady(true);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  useEffect(() => subscribePushNavigation(), []);

  useEffect(() => {
    if (!ready || !welcomeDone) return;
    registerPush().catch(() => {
      // Permission denied, simulator, or APNs not configured: the in-app banner still works.
    });
  }, [ready, welcomeDone]);

  const retry = useCallback(() => {
    setError(null);
    start();
  }, [start]);

  const finishWelcome = useCallback(() => {
    setItem(WELCOME_KEY, '1').catch(() => {});
    setWelcomeDone(true);
  }, []);

  if (error) {
    return (
      <View style={styles.center}>
        <StatusBar style="light" />
        <View style={styles.brandMark}>
          <Ionicons name="flame" size={26} color={colors.accent} />
        </View>
        <Text style={styles.title}>{t('Cannot reach DishFilm')}</Text>
        <Text style={styles.body}>{error}</Text>
        <Text style={styles.hint}>
          {t(
            'Check that you are online, then try again. If you are on a VPN or a public Wi-Fi login page, turn it off first.',
          )}
        </Text>
        <Pressable style={styles.button} onPress={retry} accessibilityRole="button">
          <Text style={styles.buttonText}>{t('Try again')}</Text>
        </Pressable>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <StatusBar style="light" />
        <View style={styles.brandMark}>
          <Ionicons name="flame" size={26} color={colors.accent} />
        </View>
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.body}>{t('Waking up the studio…')}</Text>
      </View>
    );
  }

  if (!welcomeDone) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Welcome onDone={finishWelcome} />
      </SafeAreaProvider>
    );
  }

  const showTabs = TAB_ROUTES.includes(pathname);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.root}>
        <View style={styles.stack}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'slide_from_right',
            }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="analyse" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="sample" options={{ animation: 'fade' }} />
            <Stack.Screen name="recognition/[id]" />
            <Stack.Screen name="preview/[id]" />
            <Stack.Screen name="library" />
            <Stack.Screen name="fridge/index" />
            <Stack.Screen name="fridge/scan" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="paywall" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="settings" />
          </Stack>
        </View>
        {showTabs ? <BottomNav /> : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  stack: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    padding: space.xl,
    gap: space.md,
  },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  title: { ...type.title, color: colors.ink, textAlign: 'center' },
  body: { ...type.body, color: colors.muted, textAlign: 'center' },
  hint: { ...type.small, color: colors.faint, textAlign: 'center', maxWidth: 320 },
  button: {
    marginTop: space.sm,
    backgroundColor: colors.accent,
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: radius.md,
  },
  buttonText: { ...type.bodyStrong, color: '#1A0E09' },
});
