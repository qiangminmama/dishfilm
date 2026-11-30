import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ensureSession } from '../lib/session';
import { colors } from '../lib/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(() => {
    setError(null);
    ensureSession()
      .then(() => setReady(true))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    start();
  }, [start]);

  if (error) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <Text style={styles.title}>Cannot reach DishFilm</Text>
        <Text style={styles.body}>{error}</Text>
        <Pressable style={styles.button} onPress={start}>
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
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
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    padding: 24,
    gap: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  button: { marginTop: 8, backgroundColor: colors.accent, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: '600' },
});
