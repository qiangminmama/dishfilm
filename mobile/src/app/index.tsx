import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { accountApi } from '../api/endpoints';
import type { Me } from '../api/types';
import { Button, Card } from '../components/ui';
import { BILLING_SUPPORTED } from '../lib/billing';
import { colors, space } from '../lib/theme';

export default function Home() {
  const [me, setMe] = useState<Me | null>(null);

  useFocusEffect(
    useCallback(() => {
      accountApi.me().then(setMe).catch(() => setMe(null));
    }, []),
  );

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Food to video</Text>
      <Text style={styles.title}>What are we cooking?</Text>

      <Card>
        <Text style={styles.cardTitle}>Analyse a dish</Text>
        <Text style={styles.body}>
          Take or choose a photo. We identify the dish, the ingredients, the steps and estimated nutrition, then
          plan a short video.
        </Text>
        <Button title="Choose a photo" onPress={() => router.push('/analyse')} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>My fridge</Text>
        <Text style={styles.body}>
          Photograph what is in the fridge. We track how long each item has been there and suggest dishes.
        </Text>
        <Button title="Open fridge" variant="secondary" onPress={() => router.push('/fridge')} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Saved previews</Text>
        <Text style={styles.body}>Previews you chose to keep.</Text>
        <Button title="View saved" variant="secondary" onPress={() => router.push('/library')} />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>{me?.plan === 'pro' ? 'DishFilm Pro' : 'Plan & account'}</Text>
        <Text style={styles.body}>
          {me?.plan === 'pro'
            ? 'Your Pro subscription is active. Manage it or restore purchases on another device.'
            : 'Upgrade for 60 previews, 200 photo analyses and 100 fridge scans each month.'}
        </Text>
        {BILLING_SUPPORTED ? (
          <Button
            title={me?.plan === 'pro' ? 'Manage plan' : 'Upgrade to Pro'}
            onPress={() => router.push(me?.plan === 'pro' ? '/settings' : '/paywall')}
          />
        ) : (
          <Text style={styles.body}>DishFilm Pro subscriptions are available in the iOS app.</Text>
        )}
        <Button title="Account & recovery code" variant="secondary" onPress={() => router.push('/settings')} />
      </Card>

      {me ? (
        <Text style={styles.usage}>
          Plan: {me.plan === 'pro' ? 'Pro' : 'Free'} · Previews {me.previews.used}/{me.previews.limit} · Photo
          analyses {me.recognitions.used}/{me.recognitions.limit} this month
        </Text>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.xl, paddingBottom: space.xl, gap: space.lg },
  kicker: { color: colors.accent, fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginBottom: space.sm },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  usage: { color: colors.muted, fontSize: 12, textAlign: 'center' },
});
