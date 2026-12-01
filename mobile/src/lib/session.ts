import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL } from '../api/config';

const TOKEN_KEY = 'dishfilm.token';
const ATTEMPTS = 2;
const TIMEOUT_MS = 12_000;

export async function getToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/** Human-readable host, used only in error messages so the user can report where it failed. */
function host(): string {
  return API_BASE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

async function createAnonymousSession(): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/v1/auth/anonymous`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(
        `The DishFilm server (${host()}) rejected the sign-in with status ${res.status}. Please try again in a moment.`,
      );
    }
    const { token } = (await res.json()) as { token: string };
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return token;
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(
        `The DishFilm server (${host()}) did not respond in time. Check your internet connection and try again.`,
      );
    }
    if (e instanceof Error && e.message.startsWith('The DishFilm server')) throw e;
    throw new Error(`Cannot reach the DishFilm server (${host()}). Check your internet connection and try again.`);
  } finally {
    clearTimeout(timer);
  }
}

/** Returns a bearer token, creating an anonymous account on first launch. */
export async function ensureSession(): Promise<string> {
  const existing = await getToken();
  if (existing) return existing;

  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      return await createAnonymousSession();
    } catch (e) {
      lastError = e;
      if (attempt < ATTEMPTS - 1) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(`Cannot reach the DishFilm server (${host()}). Check your internet connection and try again.`);
}

/** Replaces the stored token, e.g. after recovering an account on this device. */
export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
