/**
 * Public legal pages. App Store review requires both links to work, so point these at the hosted
 * copies (or override them with EXPO_PUBLIC_PRIVACY_URL / EXPO_PUBLIC_TERMS_URL).
 */
export const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://scoil3.com/dishfilm/privacy.html';

export const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://scoil3.com/dishfilm/terms.html';
