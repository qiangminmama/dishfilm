import { ApiError } from '../api/client';

/** Turns any thrown value into a sentence the user can act on. */
export function messageFor(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'quota_exceeded':
        return 'You have used this month’s allowance. Upgrade to Pro for more.';
      case 'unsupported_media':
        return 'That file is not a JPEG, PNG or WebP image.';
      case 'too_large':
        return 'That photo is too large. Choose a smaller one.';
      case 'not_ready':
        return 'This item is not ready yet.';
      case 'fridge_empty':
        return 'Add some items to your fridge first.';
      default:
        return e.message;
    }
  }
  return 'Something went wrong. Please try again.';
}
