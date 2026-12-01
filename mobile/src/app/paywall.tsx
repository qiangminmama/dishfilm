import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { billingApi } from '../api/endpoints';
import type { BillingStatus } from '../api/types';
import { Button, Card } from '../components/ui';
import NativePaywall from '../components/NativePaywall';
import { IS_EXPO_GO } from '../lib/iap';
import { colors, space } from '../lib/theme';

/**
 * Expo Go does not include the expo-iap native module, so the real paywall
 * would crash there. Render a read-only preview instead; the standalone app
 * (development build / TestFlight) uses the native App Store flow.
 */
export default function Paywall() {
  if (IS_EXPO_GO) return <ExpoGoPaywall />;
  return <NativePaywall />;
}

function ExpoGoPaywall() {
  const [status, setStatus] = useState<BillingStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      billingApi.status().then(setStatus).catch(() => {});
    }, []),
  );

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>DishFilm Pro</Text>
      <Text style={styles.title}>Preview mode</Text>
      <Text style={styles.lead}>
        You are running the app inside Expo Go, which cannot open App Store purchases. Everything else in the app
        works normally with the free plan.
      </Text>

      <Card>
        <Text style={styles.cardTitle}>Why can&apos;t I subscribe?</Text>
        <Text style={styles.body}>
          In-app purchases need DishFilm&apos;s own iOS build. Install the standalone build to buy, restore or manage a
          subscription. Your account and plan here are {status ? status.plan.toUpperCase() : 'loading…'}.
        </Text>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>What Pro includes</Text>
        <Text style={styles.body}>
          60 monthly previews, 200 photo analyses and 100 fridge scans per month, with the same automatic renewal
          and cancel-anytime rules as the App Store listing.
        </Text>
      </Card>

      <Button title="Back" variant="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.xl, gap: space.lg, paddingBottom: 48 },
  kicker: { color: colors.accent, fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  lead: { fontSize: 16, color: colors.muted, lineHeight: 23 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 22 },
});
