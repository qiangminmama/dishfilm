import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Key/value persistence for session tokens and preferences.
 *
 * Native builds keep everything in the encrypted SecureStore. The web preview
 * has no native module, so it falls back to localStorage (and finally to
 * memory when storage is blocked, e.g. private mode).
 */
const isWeb = Platform.OS === 'web';
const memory = new Map<string, string>();

function webStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export async function getItem(key: string): Promise<string | null> {
  if (isWeb) {
    const store = webStorage();
    if (!store) return memory.get(key) ?? null;
    try {
      return store.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  }
  return SecureStore.getItemAsync(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    memory.set(key, value);
    try {
      webStorage()?.setItem(key, value);
    } catch {
      // Storage full or blocked: the in-memory copy still works this session.
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function deleteItem(key: string): Promise<void> {
  if (isWeb) {
    memory.delete(key);
    try {
      webStorage()?.removeItem(key);
    } catch {
      // Nothing else to clean up.
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
