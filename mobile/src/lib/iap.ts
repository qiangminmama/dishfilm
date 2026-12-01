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
