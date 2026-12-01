import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomNav, TAB_ROUTES } from '../components/BottomNav';
import { ensureSession } from '../lib/session';
import { colors, space } from '../lib/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();

  const start = useCallback(() => {
    ensureSession()
      .then(() => setReady(true))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  const retry = useCallback(() => {
    setError(null);
    start();
  }, [start]);

  if (error) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <Text style={styles.title}>Cannot reach DishFilm</Text>
        <Text style={styles.body}>{error}</Text>
        <Text style={styles.hint}>
          Check that you are online, then try again. If you are on a VPN or a public Wi-Fi login page, turn it off first.
        </Text>
        <Pressable style={styles.button} onPress={retry} accessibilityRole="button">
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <ActivityIndicator color={colors.accent} />
        <Text style={styles.body}>Connecting to DishFilm…</Text>
      </View>
    );
  }

  const showTabs = TAB_ROUTES.includes(pathname);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={styles.root}>
        <View style={styles.stack}>
          <Stack
            screenOptions={{
              headerTintColor: colors.ink,
              headerStyle: { backgroundColor: colors.paper },
              contentStyle: { backgroundColor: colors.paper },
            }}>
            <Stack.Screen name="index" options={{ title: 'DishFilm' }} />
            <Stack.Screen name="analyse" options={{ title: 'Analyse a dish' }} />
            <Stack.Screen name="recognition/[id]" options={{ title: 'Your dish' }} />
            <Stack.Screen name="preview/[id]" options={{ title: 'Preview' }} />
            <Stack.Screen name="library" options={{ title: 'Saved previews' }} />
            <Stack.Screen name="fridge/index" options={{ title: 'My fridge' }} />
            <Stack.Screen name="fridge/scan" options={{ title: 'Scan fridge' }} />
            <Stack.Screen name="paywall" options={{ title: 'DishFilm Pro' }} />
            <Stack.Screen name="settings" options={{ title: 'Account' }} />
          </Stack>
        </View>
        {showTabs ? <BottomNav /> : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  stack: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    padding: 24,
    gap: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  hint: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  button: {
    marginTop: space.sm,
    backgroundColor: colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: { color: '#fff', fontWeight: '600' },
});
