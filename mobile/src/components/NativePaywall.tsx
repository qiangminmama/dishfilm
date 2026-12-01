import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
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
import { Button, Card, ErrorText, Pill } from './ui';
import { BILLING_SUPPORTED, PRO_PRODUCT_IDS, productPeriod, productTitle } from '../lib/billing';
import { messageFor } from '../lib/errors';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { colors, space } from '../lib/theme';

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
        throw new Error('The App Store did not return a signed transaction. Please try again.');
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
        .then(() => Alert.alert('You are on Pro', 'Your subscription is active. Enjoy the higher limits.'))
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
      setError('Your account is still loading. Please try again in a moment.');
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
          'No purchases found',
          'This Apple ID has no active DishFilm Pro subscription. If you subscribed with another Apple ID, sign in to that Apple ID in the App Store.',
        );
        return;
      }
      for (const purchase of owned) {
        await verifyAndFinish(purchase);
      }
      Alert.alert('Purchases restored', 'Your DishFilm Pro subscription is now active on this account.');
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
    Linking.openURL(url).catch(() => setError('Could not open that link.'));
  };

  if (!BILLING_SUPPORTED) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <Text style={styles.title}>DishFilm Pro</Text>
        <Card>
          <Text style={styles.cardTitle}>Subscriptions are on iOS only</Text>
          <Text style={styles.body}>
            In-app subscriptions are currently available in the iOS app. On Android you can keep using the free plan
            and every feature works with the free monthly limits.
          </Text>
        </Card>
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const pro = status?.plan === 'pro';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>DishFilm Pro</Text>
      <Text style={styles.title}>{pro ? 'You are on Pro' : 'Cook more, render more'}</Text>
      <Text style={styles.lead}>
        Pro raises your monthly previews to 60, photo analyses to 200 and fridge scans to 100.
      </Text>

      <ErrorText message={error} />

      {pro ? (
        <Card>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>Subscription active</Text>
            <Pill text="Pro" tone="good" />
          </View>
          {status?.planExpiresAt ? (
            <Text style={styles.body}>Renews or expires on {formatDate(status.planExpiresAt)}.</Text>
          ) : null}
          <Button title="Manage subscription" onPress={manage} />
          <Button
            title={busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
            variant="secondary"
            loading={busy === 'restore'}
            onPress={restore}
          />
        </Card>
      ) : (
        <>
          {loadingProducts ? (
            <>
              <View style={styles.loading}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.body}>Loading App Store prices…</Text>
              </View>
              <Button title="Reload products" variant="secondary" onPress={reloadProducts} />
            </>
          ) : null}

          {subscriptions.map((product) => {
            const period = productPeriod(product);
            return (
              <Card key={product.id}>
                <View style={styles.row}>
                  <Text style={styles.cardTitle}>{productTitle(product)}</Text>
                  <Pill text={period} />
                </View>
                <Text style={styles.price}>
                  {product.displayPrice} / {period}
                </Text>
                <Text style={styles.body}>
                  {product.description || 'Unlock higher monthly limits for previews, photo analyses and fridge scans.'}
                </Text>
                <Button
                  title={busy === product.id ? 'Opening App Store…' : `Subscribe for ${product.displayPrice}`}
                  loading={busy === product.id}
                  disabled={busy !== null}
                  onPress={() => buy(product)}
                />
              </Card>
            );
          })}

          {!loadingProducts && subscriptions.length === 0 ? (
            <Card>
              <Text style={styles.cardTitle}>Prices unavailable</Text>
              <Text style={styles.body}>
                The App Store did not return the subscription products. Check your connection and try again, or use
                Restore purchases if you already subscribed.
              </Text>
            </Card>
          ) : null}

          <Button
            title={busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
            variant="secondary"
            loading={busy === 'restore'}
            disabled={busy !== null && busy !== 'restore'}
            onPress={restore}
          />
        </>
      )}

      <Text style={styles.legal}>
        Payment is charged to your Apple ID account at confirmation of purchase. The subscription renews
        automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel any
        time in Settings &gt; Apple ID &gt; Subscriptions. Prices are shown in your local currency by the App Store.
      </Text>

      <View style={styles.links}>
        <Pressable onPress={() => open(TERMS_URL)} accessibilityRole="link">
          <Text style={styles.link}>Terms of Use</Text>
        </Pressable>
        <Pressable onPress={() => open(PRIVACY_URL)} accessibilityRole="link">
          <Text style={styles.link}>Privacy Policy</Text>
        </Pressable>
        <Pressable onPress={manage} accessibilityRole="link">
          <Text style={styles.link}>Manage subscription</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.xl, gap: space.lg, paddingBottom: 48 },
  kicker: { color: colors.accent, fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  lead: { fontSize: 16, color: colors.muted, lineHeight: 23 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  price: { fontSize: 22, fontWeight: '700', color: colors.accent },
  loading: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legal: { fontSize: 12, lineHeight: 18, color: colors.muted },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  link: { color: colors.accent, fontSize: 14, fontWeight: '600' },
});
