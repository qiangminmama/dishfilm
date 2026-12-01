import { ApiError } from '../api/client';
import { t } from './i18n';

/** Turns any thrown value into a sentence the user can act on. */
export function messageFor(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'quota_exceeded':
        return t('You have used this month’s allowance. Upgrade to Pro for more.');
      case 'unsupported_media':
        return t('That file is not a JPEG, PNG or WebP image.');
      case 'too_large':
        return t('That photo is too large. Choose a smaller one.');
      case 'not_ready':
        return t('This item is not ready yet.');
      case 'fridge_empty':
        return t('Add some items to your fridge first.');
      case 'billing_not_configured':
        return t('Subscriptions are not available yet. Please try again later.');
      case 'invalid_recovery_code':
        return t('That recovery code is not valid or has already been used.');
      case 'app_account_mismatch':
        return t('This purchase belongs to a different DishFilm account. Sign in to the account that bought it.');
      case 'subscription_owned_by_other_account':
        return t('This subscription is already linked to another DishFilm account.');
      case 'invalid_receipt':
        return t('The App Store could not verify this purchase. Please try Restore purchases.');
      default:
        return e.message;
    }
  }
  if (e instanceof Error) return e.message;
  return t('Something went wrong. Please try again.');
}
