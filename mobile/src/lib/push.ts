import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { pushApi } from '../api/endpoints';

// Foreground alerts should look like notifications, not be silently swallowed.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Registers the native APNs token with the backend. Called after the session is ready.
 * Simulators and users who deny permission simply do not register.
 */
export async function registerPush(): Promise<void> {
  if (Platform.OS !== 'ios') return;

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== 'granted') return;

  const token = await Notifications.getDevicePushTokenAsync();
  if (typeof token.data !== 'string' || token.data.length < 32) return;
  await pushApi.register(token.data);
}

/** Opens the finished preview when the user taps a system notification. */
export function subscribePushNavigation(): () => void {
  const open = (notification: Notifications.Notification) => {
    const previewId = notification.request.content.data?.previewId;
    if (typeof previewId === 'string' && previewId) {
      router.push({ pathname: '/preview/[id]', params: { id: previewId } });
    }
  };

  // The app may have been launched by the notification rather than already running.
  const last = Notifications.getLastNotificationResponse();
  if (last?.notification) open(last.notification);

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    open(response.notification);
  });
  return () => subscription.remove();
}
