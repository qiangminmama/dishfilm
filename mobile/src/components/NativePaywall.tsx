import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ErrorCode,
  deepLinkToSubscriptions,
  finishTransaction,
  getAvailablePurchases,
  useIAP,
  type ProductSubscription,
  type Purchase,
} from 'expo-iap';
import { billingApi } from '../api/endpoints';
import type { BillingStatus } from '../api/types';
import { Button, Card, ErrorText, Pill, Screen, TopBar } from './ui';
import { BILLING_SUPPORTED, PRO_PRODUCT_IDS, productPeriod, productTitle } from '../lib/billing';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { colors, gradients, radius, space, type } from '../lib/theme';

const BENEFITS = [
  { icon: 'videocam-outline' as const, value: '60', label: 'video previews' },
  { icon: 'scan-outline' as const, value: '200', label: 'photo analyses' },
  { icon: 'snow-outline' as const, value: '100', label: 'fridge scans' },
];

export default function NativePaywall() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const refreshStatus = useCallback(async () => {
    try {
      setStatus(await billingApi.status());
    } catch (e) {
      setError(messageFor(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshStatus();
    }, [refreshStatus]),
  );

  const verifyAndFinish = useCallback(
    async (purchase: Purchase) => {
      const signedTransaction = purchase.purchaseToken;
      if (!signedTransaction) {
        throw new Error(t('The App Store did not return a signed transaction. Please try again.'));
      }
      await billingApi.verify(signedTransaction);
      await finishTransaction({ purchase, isConsumable: false });
      await refreshStatus();
    },
    [refreshStatus],
  );

  const { connected, subscriptions, fetchProducts, requestPurchase, restorePurchases, reconnect } = useIAP({
    onPurchaseSuccess: (purchase) => {
      setBusy('verifying');
      verifyAndFinish(purchase)
        .then(() => Alert.alert(t('You are on Pro'), t('Your subscription is active. Enjoy the higher limits.')))
        .catch((e) => setError(messageFor(e)))
        .finally(() => setBusy(null));
    },
    onPurchaseError: (purchaseError) => {
      if (purchaseError.code !== ErrorCode.UserCancelled) {
        setError(purchaseError.message);
      }
      setBusy(null);
    },
    onError: (storeError) => {
      setError(storeError.message);
      setLoadingProducts(false);
    },
  });

  useEffect(() => {
    if (!connected || !BILLING_SUPPORTED) return;
    let cancelled = false;
    fetchProducts({ skus: PRO_PRODUCT_IDS, type: 'subs' })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      })
      .catch((e) => {
        if (!cancelled) setError(messageFor(e));
      });
    return () => {
      cancelled = true;
    };
    // fetchProducts is re-created by useIAP on each render; adding it would loop forever.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  const reloadProducts = async () => {
    setError(null);
    setLoadingProducts(true);
    try {
      await reconnect();
      await fetchProducts({ skus: PRO_PRODUCT_IDS, type: 'subs' });
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setLoadingProducts(false);
    }
  };

  const buy = async (product: ProductSubscription) => {
    if (!status) {
      setError(t('Your account is still loading. Please try again in a moment.'));
      return;
    }
    setError(null);
    setBusy(product.id);
    try {
      await requestPurchase({
        request: { apple: { sku: product.id, appAccountToken: status.appAccountToken } },
        type: 'subs',
      });
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setError(null);
    setBusy('restore');
    try {
      await restorePurchases();
      const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
      const owned = purchases.filter((purchase) => PRO_PRODUCT_IDS.includes(purchase.productId));
      if (owned.length === 0) {
        Alert.alert(
          t('No purchases found'),
          t(
            'This Apple ID has no active DishFilm Pro subscription. If you subscribed with another Apple ID, sign in to that Apple ID in the App Store.',
          ),
        );
        return;
      }
      for (const purchase of owned) {
        await verifyAndFinish(purchase);
      }
      Alert.alert(t('Purchases restored'), t('Your DishFilm Pro subscription is now active on this account.'));
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const manage = () => {
    deepLinkToSubscriptions({
      skuAndroid: PRO_PRODUCT_IDS[0],
      packageNameAndroid: 'com.dishfilm.app',
    }).catch((e) => setError(messageFor(e)));
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setError(t('Could not open that link.')));
  };

  if (!BILLING_SUPPORTED) {
    return (
      <Screen header={<TopBar title={t('DishFilm Pro')} back />} scroll>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>{t('Subscriptions are on iOS only')}</Text>
          <Text style={styles.body}>
            {t(
              'In-app subscriptions are currently available in the iOS app. On Android you can keep using the free plan and every feature works with the free monthly limits.',
            )}
          </Text>
        </Card>
        <Button title={t('Back')} variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const pro = status?.plan === 'pro';

  return (
    <Screen
      scroll
      header={
        <TopBar
          title={t('DishFilm Pro')}
          subtitle={pro ? t('Subscription active') : t('Unlock the full studio')}
          back
        />
      }
      footer={
        pro ? undefined : (
          <Button
            title={busy === 'restore' ? t('Restoring…') : t('Restore purchases')}
            variant="secondary"
            icon="refresh-outline"
            loading={busy === 'restore'}
            disabled={busy !== null && busy !== 'restore'}
            onPress={restore}
          />
        )
      }>
      <View style={styles.hero}>
        <LinearGradient
          colors={[...gradients.emberDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroGlow} />
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Ionicons name={pro ? 'checkmark' : 'sparkles'} size={22} color="#1A0E09" />
          </View>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{pro ? t('Subscription active') : t('DishFilm Pro')}</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>{pro ? t('You are on Pro.') : t('Cook more. Render more.')}</Text>
        <Text style={styles.heroBody}>
          {pro
            ? t('Higher monthly limits are live on this account. Thank you for supporting the studio.')
            : t('Everything in DishFilm, with room to experiment every single month.')}
        </Text>
      </View>

      <View style={styles.benefits}>
        {BENEFITS.map((benefit) => (
          <View key={benefit.label} style={styles.benefit}>
            <Ionicons name={benefit.icon} size={17} color={colors.accent} />
            <Text style={styles.benefitValue}>{benefit.value}</Text>
            <Text style={styles.benefitLabel}>{t(benefit.label)}</Text>
          </View>
        ))}
      </View>

      <ErrorText message={error} />

      {pro ? (
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>{t('Subscription active')}</Text>
              <Text style={styles.body}>
                {status?.planExpiresAt
                  ? t('Renews or expires on {date}.', { date: formatDate(status.planExpiresAt) })
                  : t('Your Pro plan is active.')}
              </Text>
            </View>
            <Pill text={t('Pro')} tone="good" icon="sparkles" />
          </View>
          <Button title={t('Manage subscription')} icon="settings-outline" onPress={manage} />
          <Button
            title={busy === 'restore' ? t('Restoring…') : t('Restore purchases')}
            variant="secondary"
            icon="refresh-outline"
            loading={busy === 'restore'}
            disabled={busy !== null && busy !== 'restore'}
            onPress={restore}
          />
        </Card>
      ) : (
        <>
          {loadingProducts ? (
            <Card style={styles.loadingCard}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.body}>{t('Loading App Store prices…')}</Text>
            </Card>
          ) : null}

          {subscriptions.map((product) => {
            const period = productPeriod(product);
            const recommended = /year/i.test(period) || /year/i.test(product.id);
            return (
              <View
                key={product.id}
                style={[styles.productCard, recommended && styles.productRecommended]}>
                {recommended ? (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedText}>{t('BEST VALUE')}</Text>
                  </View>
                ) : null}
                <View style={styles.productTop}>
                  <View style={styles.flex}>
                    <Text style={styles.productTitle}>{productTitle(product)}</Text>
                    <Text style={styles.productPeriod}>{period}</Text>
                  </View>
                  <View style={styles.priceWrap}>
                    <Text style={styles.price}>{product.displayPrice}</Text>
                    <Text style={styles.pricePeriod}>/ {period}</Text>
                  </View>
                </View>
                <Text style={styles.body}>
                  {product.description ||
                    t('Unlock higher monthly limits for previews, photo analyses and fridge scans.')}
                </Text>
                <Button
                  title={
                    busy === product.id
                      ? t('Opening App Store…')
                      : t('Continue for {price}', { price: product.displayPrice })
                  }
                  icon="logo-apple"
                  loading={busy === product.id}
                  disabled={busy !== null}
                  onPress={() => buy(product)}
                />
              </View>
            );
          })}

          {!loadingProducts && subscriptions.length === 0 ? (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>{t('Prices unavailable')}</Text>
              <Text style={styles.body}>
                {t(
                  'The App Store did not return the subscription products. Check your connection and try again, or use Restore purchases if you already subscribed.',
                )}
              </Text>
              <Button title={t('Try again')} variant="secondary" icon="refresh-outline" onPress={reloadProducts} />
            </Card>
          ) : null}
        </>
      )}

      <Text style={styles.legal}>
        {t(
          'Payment is charged to your Apple ID account at confirmation of purchase. The subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel any time in Settings > Apple ID > Subscriptions. Prices are shown in your local currency by the App Store.',
        )}
      </Text>

      <View style={styles.links}>
        <Pressable onPress={() => open(TERMS_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>{t('Terms of Use')}</Text>
        </Pressable>
        <Pressable onPress={() => open(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>{t('Privacy Policy')}</Text>
        </Pressable>
        <Pressable onPress={manage} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.link}>{t('Manage subscription')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

export function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: space.xl,
    gap: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,160,107,0.35)',
  },
  heroGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,242,226,0.18)',
    right: -80,
    top: -100,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: 'rgba(26,14,9,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(26,14,9,0.28)',
  },
  heroBadgeText: { ...type.tiny, color: '#1A0E09' },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26,14,9,0.18)',
  },
  heroTitle: { ...type.title, color: '#1A0E09', marginTop: space.sm },
  heroBody: { ...type.small, color: 'rgba(26,14,9,0.78)', lineHeight: 20 },
  benefits: {
    flexDirection: 'row',
    gap: space.sm,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.md,
  },
  benefit: { flex: 1, alignItems: 'center', gap: 2 },
  benefitValue: { ...type.heading, color: colors.ink },
  benefitLabel: { ...type.tiny, color: colors.faint, fontWeight: '500', textAlign: 'center' },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cardTitle: { ...type.heading, color: colors.ink },
  body: { ...type.small, color: colors.muted, lineHeight: 20 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  productCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.lg,
    gap: space.md,
    overflow: 'hidden',
  },
  productRecommended: { borderColor: colors.accent, backgroundColor: colors.cardHigh },
  recommendedBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  recommendedText: { ...type.tiny, color: '#1A0E09', letterSpacing: 0.8 },
  productTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  productTitle: { ...type.subheading, color: colors.ink },
  productPeriod: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 2 },
  priceWrap: { alignItems: 'flex-end' },
  price: { ...type.heading, color: colors.accent },
  pricePeriod: { ...type.tiny, color: colors.faint, fontWeight: '500' },
  legal: { ...type.tiny, color: colors.faint, lineHeight: 17 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingBottom: space.md },
  link: { ...type.smallStrong, color: colors.accent },
});
