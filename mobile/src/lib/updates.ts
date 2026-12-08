import * as Updates from 'expo-updates';

export type UpdateResult = 'unsupported' | 'current' | 'downloaded' | 'failed';

/**
 * OTA updates use the EAS Update channel baked into the native build.
 * Checking is manual so the app does not reload while a render is running.
 */
export async function checkForUpdate(): Promise<UpdateResult> {
  if (!Updates.isEnabled) return 'unsupported';
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'current';
    await Updates.fetchUpdateAsync();
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

export async function applyUpdate(): Promise<void> {
  await Updates.reloadAsync();
}

export function updateInfo() {
  return {
    enabled: Updates.isEnabled,
    channel: Updates.channel ?? 'default',
    runtimeVersion: Updates.runtimeVersion ?? null,
    updateId: Updates.updateId ?? null,
    createdAt: Updates.createdAt?.toISOString() ?? null,
  };
}
