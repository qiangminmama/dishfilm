import { Platform } from 'react-native';
import type { ProductSubscription } from 'expo-iap';
import { t } from './i18n';

/**
 * Keep every SKU the backend may verify. StoreKit ignores IDs that are not
 * configured in App Store Connect, so listing the monthly + yearly IDs and the
 * legacy tier IDs is safe and prevents a "prices unavailable" paywall when the
 * product lineup changes.
 */
const DEFAULT_PRODUCT_IDS = [
  'com.dishfilm.pro.monthly',
  'com.dishfilm.pro.yearly',
  'com.dishfilm.pro.plus.monthly',
  'com.dishfilm.pro.unlimited.monthly',
];

const CONFIGURED_PRODUCT_IDS: string =
  process.env.EXPO_PUBLIC_PRO_PRODUCT_IDS ?? DEFAULT_PRODUCT_IDS.join(',');

/** Product IDs configured in App Store Connect. Override with EXPO_PUBLIC_PRO_PRODUCT_IDS if they change. */
export const PRO_PRODUCT_IDS = CONFIGURED_PRODUCT_IDS.split(',')
  .map((id) => id.trim())
  .filter(Boolean);

/** Subscriptions are only sold in the iOS app for now. */
export const BILLING_SUPPORTED = Platform.OS === 'ios';

const FALLBACK_PRODUCTS: Record<string, { title: string; period: string }> = {
  'com.dishfilm.pro.monthly': { title: 'DishFilm Pro 5', period: '1 month' },
  'com.dishfilm.pro.yearly': { title: 'DishFilm Pro 5 (Yearly)', period: '1 year' },
  'com.dishfilm.pro.plus.monthly': { title: 'DishFilm Pro 20', period: '1 month' },
  'com.dishfilm.pro.unlimited.monthly': { title: 'DishFilm Pro Unlimited', period: '1 month' },
};

/** All paid tiers are non-free; the backend returns pro5, pro20 or unlimited. */
export function isProPlan(plan: string | null | undefined): boolean {
  return Boolean(plan && plan !== 'free');
}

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
