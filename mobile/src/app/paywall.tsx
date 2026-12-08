import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { billingApi } from '../api/endpoints';
import type { BillingStatus } from '../api/types';
import { Button, Pill, Screen, TopBar } from '../components/ui';
import NativePaywall from '../components/NativePaywall';
import {
  DemoUnlock,
  PaywallBenefits,
  PaywallHero,
  PaywallTrust,
  PlanOption,
} from '../components/PaywallShared';
import { isProPlan } from '../lib/billing';
import { DEV_GRANT_ENABLED, IAP_AVAILABLE } from '../lib/iap';
import { t } from '../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { colors, space, type } from '../lib/theme';

/**
 * Expo Go does not include the expo-iap native module, so the real paywall
 * would crash there. Render a marketing + demo paywall instead; the standalone
 * app (development build / TestFlight / sideload) uses the native flow.
 */
export default function Paywall() {
  if (!IAP_AVAILABLE) return <FallbackPaywall />;
  return <NativePaywall />;
}

const PLANS = [
  {
    id: 'pro5',
    title: 'Pro 5',
    price: '$29.99',
    period: '/ month',
    note: '5 AI films per month',
  },
  {
    id: 'pro20',
    title: 'Pro 20',
    price: '$59.99',
    period: '/ month',
    note: '20 AI films per month',
    badge: 'MOST POPULAR',
  },
  {
    id: 'unlimited',
    title: 'Unlimited',
    price: '$99.99',
    period: '/ month',
    note: 'Unlimited AI films',
  },
] as const;

function FallbackPaywall() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [plan, setPlan] = useState<'pro5' | 'pro20' | 'unlimited'>('pro5');

  const refresh = useCallback(() => {
    billingApi.status().then(setStatus).catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const pro = isProPlan(status?.plan);
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <Screen scroll header={<TopBar title={t('DishFilm Pro')} subtitle={t('Unlock the full studio')} back />}>
      <PaywallHero pro={pro} />

      {pro ? (
        <View style={styles.activeCard}>
          <Pill text={t('Pro')} tone="good" icon="sparkles" />
          <Text style={styles.activeTitle}>{t('Your studio is unlocked')}</Text>
          <Text style={styles.activeBody}>
            {t('Higher limits are active on this account. Manage billing from the iOS app or Settings.')}
          </Text>
          <Button title={t('Back to studio')} onPress={() => router.back()} />
        </View>
      ) : (
        <>
          <View style={styles.planList}>
            {PLANS.map((option) => (
              <PlanOption
                key={option.id}
                title={t(option.title)}
                price={option.price}
                period={t(option.period)}
                note={t(option.note)}
                badge={'badge' in option ? t(option.badge) : undefined}
                selected={plan === option.id}
                onPress={() => setPlan(option.id)}
              />
            ))}
          </View>

          <PaywallBenefits />
          <PaywallTrust />

          <View style={styles.note}>
            <Text style={styles.noteTitle}>{t('Why can’t I buy here?')}</Text>
            <Text style={styles.noteBody}>
              {t(
                'In-app purchases need DishFilm’s own signed iOS build. Install the standalone build to buy or restore a subscription. Any subscription you buy there also applies here.',
              )}
            </Text>
          </View>

          {DEV_GRANT_ENABLED ? <DemoUnlock onDone={refresh} /> : null}
        </>
      )}

      <View style={styles.links}>
        <Pressable onPress={() => open(TERMS_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>{t('Terms of Use')}</Text>
        </Pressable>
        <Pressable onPress={() => open(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>{t('Privacy Policy')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  planList: { gap: space.md },
  activeCard: {
    gap: space.md,
    padding: space.lg,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(99,217,160,0.4)',
    backgroundColor: 'rgba(99,217,160,0.08)',
  },
  activeTitle: { ...type.heading, color: colors.ink },
  activeBody: { ...type.small, color: colors.muted, lineHeight: 20 },
  note: { gap: 4, paddingHorizontal: space.xs },
  noteTitle: { ...type.smallStrong, color: colors.ink },
  noteBody: { ...type.small, color: colors.muted, lineHeight: 19 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingVertical: space.md },
  link: { ...type.smallStrong, color: colors.accent },
});
