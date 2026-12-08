import { deleteItem, getItem, setItem } from './storage';

const KEY = 'dishfilm.pendingRecognition.v1';

/** The last recognition job the user started, so a background/closed app can resume it. */
export async function savePendingRecognition(id: string): Promise<void> {
  try {
    await setItem(KEY, id);
  } catch {
    // Storage is optional; the server job still keeps running.
  }
}

export async function getPendingRecognition(): Promise<string | null> {
  try {
    return (await getItem(KEY)) || null;
  } catch {
    return null;
  }
}

export async function clearPendingRecognition(): Promise<void> {
  try {
    await deleteItem(KEY);
  } catch {
    // ignore
  }
}
