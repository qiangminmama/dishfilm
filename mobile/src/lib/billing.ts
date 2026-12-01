import { Platform } from 'react-native';
import type { ProductSubscription } from 'expo-iap';
import { t } from './i18n';

const DEFAULT_PRODUCT_IDS = ['com.dishfilm.pro.monthly', 'com.dishfilm.pro.yearly'];

const CONFIGURED_PRODUCT_IDS: string =
  process.env.EXPO_PUBLIC_PRO_PRODUCT_IDS ?? DEFAULT_PRODUCT_IDS.join(',');

/** Product IDs configured in App Store Connect. Override with EXPO_PUBLIC_PRO_PRODUCT_IDS if they change. */
export const PRO_PRODUCT_IDS = CONFIGURED_PRODUCT_IDS.split(',')
  .map((id) => id.trim())
  .filter(Boolean);

/** Subscriptions are only sold in the iOS app for now. */
export const BILLING_SUPPORTED = Platform.OS === 'ios';

const FALLBACK_PRODUCTS: Record<string, { title: string; period: string }> = {
  'com.dishfilm.pro.monthly': { title: 'DishFilm Pro Monthly', period: '1 month' },
  'com.dishfilm.pro.yearly': { title: 'DishFilm Pro Yearly', period: '1 year' },
};

export function productTitle(product: ProductSubscription): string {
  return product.title || FALLBACK_PRODUCTS[product.id]?.title || 'DishFilm Pro';
}

/** Human-readable billing period, e.g. "1 month" or "1 year". */
export function productPeriod(product: ProductSubscription): string {
  if (product.platform === 'ios') {
    const unit = product.subscriptionPeriodUnitIOS;
    const count = product.subscriptionPeriodNumberIOS ?? '1';
    if (unit && unit !== 'empty') {
      return t(`${count} ${unit.toLowerCase()}${count === '1' ? '' : 's'}`);
    }
  }
  return t(FALLBACK_PRODUCTS[product.id]?.period ?? 'subscription period');
}
