import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * True when the JS is running inside the Expo Go client. Expo Go only ships
 * its own bundled native modules, so expo-iap is unavailable there: importing
 * it is safe, but calling its hooks throws "Cannot find native module".
 */
export const IS_EXPO_GO = Constants.executionEnvironment === 'storeClient';

/** StoreKit purchases are only usable in a standalone / development iOS build. */
export const IAP_AVAILABLE = Platform.OS === 'ios' && !IS_EXPO_GO;

/**
 * The free "unlock Pro" path is a local development aid. It must never be
 * reachable in an App Store or TestFlight build, so it is compiled out of
 * release bundles (`__DEV__` is false there). Keep the server-side
 * BILLING_DEV_GRANT=false as well so the endpoint itself returns 404.
 */
export const DEV_GRANT_ENABLED = __DEV__;
