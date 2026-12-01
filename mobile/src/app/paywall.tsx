import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { billingApi } from '../api/endpoints';
import type { BillingStatus } from '../api/types';
import { Button, Card, Screen, TopBar } from '../components/ui';
import NativePaywall from '../components/NativePaywall';
import { IS_EXPO_GO } from '../lib/iap';
import { t } from '../lib/i18n';
import { colors, gradients, radius, space, type } from '../lib/theme';

/**
 * Expo Go does not include the expo-iap native module, so the real paywall
 * would crash there. Render a read-only preview instead; the standalone app
 * (development build / TestFlight) uses the native App Store flow.
 */
export default function Paywall() {
  if (IS_EXPO_GO) return <ExpoGoPaywall />;
  return <NativePaywall />;
}

const PRO_FEATURES = [
  { icon: 'videocam-outline' as const, value: '60', label: 'video previews a month' },
  { icon: 'scan-outline' as const, value: '200', label: 'photo analyses a month' },
  { icon: 'snow-outline' as const, value: '100', label: 'fridge scans a month' },
];

function ExpoGoPaywall() {
  const [status, setStatus] = useState<BillingStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      billingApi.status().then(setStatus).catch(() => {});
    }, []),
  );

  return (
    <Screen scroll header={<TopBar title={t('DishFilm Pro')} back />}>
      <View style={styles.hero}>
        <LinearGradient
          colors={[...gradients.emberDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroGlow} />
        <View style={styles.heroIcon}>
          <Ionicons name="sparkles" size={24} color="#1A0E09" />
        </View>
        <Text style={styles.heroKicker}>{t('Preview mode')}</Text>
        <Text style={styles.heroTitle}>{t('Look around Free.')}</Text>
        <Text style={styles.heroBody}>
          {t(
            'You are running the app inside Expo Go, which cannot open App Store purchases. Every other feature works normally on the free plan.',
          )}
        </Text>
        <View style={styles.heroBadge}>
          <Text style={styles.heroBadgeText}>
            {status
              ? t('Plan: {plan}', { plan: status.plan === 'pro' ? t('Pro') : t('Free') })
              : t('Checking plan…')}
          </Text>
        </View>
      </View>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>{t('What Pro unlocks')}</Text>
        {PRO_FEATURES.map((feature) => (
          <View key={feature.label} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Ionicons name={feature.icon} size={17} color={colors.accent} />
            </View>
            <Text style={styles.featureValue}>{feature.value}</Text>
            <Text style={styles.featureLabel}>{t(feature.label)}</Text>
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>{t("Why can't I subscribe here?")}</Text>
        <Text style={styles.body}>
          {t(
            'In-app purchases need DishFilm\u2019s own iOS build. Install the standalone build to buy, restore or manage a subscription. Any subscription you buy there also applies here.',
          )}
        </Text>
      </Card>

      <Button title={t('Back')} variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: space.xl,
    gap: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,160,107,0.35)',
  },
  heroGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,242,226,0.18)',
    right: -60,
    top: -80,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26,14,9,0.18)',
    marginBottom: space.sm,
  },
  heroKicker: { ...type.kicker, color: '#4B1D0B' },
  heroTitle: { ...type.title, color: '#1A0E09' },
  heroBody: { ...type.small, color: 'rgba(26,14,9,0.78)', lineHeight: 20, marginBottom: space.sm },
  heroBadge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: 'rgba(26,14,9,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(26,14,9,0.28)',
  },
  heroBadgeText: { ...type.tiny, color: '#1A0E09' },
  card: { gap: space.md },
  cardTitle: { ...type.heading, color: colors.ink },
  body: { ...type.small, color: colors.muted, lineHeight: 20 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  featureValue: { ...type.heading, color: colors.ink, minWidth: 40 },
  featureLabel: { ...type.small, color: colors.muted, flex: 1 },
});
