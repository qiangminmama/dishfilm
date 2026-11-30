import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL } from '../api/config';

const TOKEN_KEY = 'dishfilm.token';

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/** Returns a bearer token, creating an anonymous account on first launch. */
export async function ensureSession(): Promise<string> {
  const existing = await getToken();
  if (existing) return existing;

  const res = await fetch(`${API_BASE_URL}/v1/auth/anonymous`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) throw new Error(`Could not create a session (${res.status})`);
  const { token } = (await res.json()) as { token: string };
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  return token;
}

/** Replaces the stored token, e.g. after recovering an account on this device. */
export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
