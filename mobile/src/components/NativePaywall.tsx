import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import {
  DemoUnlock,
  PaywallBenefits,
  PaywallHero,
  PaywallTrust,
  PlanOption,
} from './PaywallShared';
import { BILLING_SUPPORTED, PRO_PRODUCT_IDS, isProPlan, productPeriod, productTitle } from '../lib/billing';
import { DEV_GRANT_ENABLED } from '../lib/iap';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { colors, space, type } from '../lib/theme';

export default function NativePaywall() {
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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

  // A reviewer must always be able to reach Restore purchases, even if StoreKit
  // never connects. Do not leave the screen stuck on "Loading App Store prices".
  useEffect(() => {
    if (!loadingProducts) return;
    const timer = setTimeout(() => setLoadingProducts(false), 15000);
    return () => clearTimeout(timer);
  }, [loadingProducts]);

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

  const pro = isProPlan(status?.plan);
  const selected =
    subscriptions.find((product) => product.id === selectedId) ?? subscriptions[0] ?? null;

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
        pro ? undefined : selected ? (
          <Button
            title={
              busy === selected.id
                ? t('Opening App Store…')
                : t('Continue for {price}', { price: selected.displayPrice })
            }
            icon="logo-apple"
            size="lg"
            loading={busy === selected.id}
            disabled={busy !== null}
            onPress={() => buy(selected)}
          />
        ) : undefined
      }>
      <PaywallHero pro={pro} />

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

          {subscriptions.length > 0 ? (
            <View style={styles.planList}>
              {subscriptions.map((product) => {
                const period = productPeriod(product);
                const recommended = /year/i.test(period) || /year/i.test(product.id);
                return (
                  <PlanOption
                    key={product.id}
                    title={productTitle(product)}
                    price={product.displayPrice}
                    period={`/ ${period}`}
                    note={product.description || undefined}
                    badge={recommended ? t('BEST VALUE') : undefined}
                    selected={selected?.id === product.id}
                    onPress={() => setSelectedId(product.id)}
                  />
                );
              })}
            </View>
          ) : null}

          {!loadingProducts && subscriptions.length === 0 ? (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>{t('Prices unavailable')}</Text>
              <Text style={styles.body}>
                {t(
                  'The App Store did not return the subscription products. Check your connection and try again, or restore a purchase you already made.',
                )}
              </Text>
              <Button
                title={t('Try again')}
                variant="secondary"
                icon="refresh-outline"
                onPress={reloadProducts}
              />
            </Card>
          ) : null}

          <PaywallBenefits />
          <PaywallTrust />

          {/* Guideline 3.1.2: a restore path must be visible to every non-subscriber. */}
          <Button
            title={busy === 'restore' ? t('Restoring…') : t('Restore purchases')}
            variant="secondary"
            icon="refresh-outline"
            loading={busy === 'restore'}
            disabled={busy !== null && busy !== 'restore'}
            onPress={restore}
          />

          {DEV_GRANT_ENABLED && !loadingProducts && subscriptions.length === 0 ? <DemoUnlock compact /> : null}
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

      {pro ? null : (
        <View style={styles.footerNote}>
          <Ionicons name="lock-closed-outline" size={13} color={colors.faint} />
          <Text style={styles.legal}>
            {t('Subscriptions are tied to your DishFilm account and can be restored on a new device.')}
          </Text>
        </View>
      )}
    </Screen>
  );
}

export function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  cardTitle: { ...type.heading, color: colors.ink },
  body: { ...type.small, color: colors.muted, lineHeight: 20 },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  planList: { gap: space.md },
  legal: { ...type.tiny, color: colors.faint, lineHeight: 17, flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingBottom: space.md },
  link: { ...type.smallStrong, color: colors.accent },
  footerNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingBottom: space.md },
});
