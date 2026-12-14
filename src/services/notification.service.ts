import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { ScheduleConfig } from '@/types/index';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureLocalNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'PostHub Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 200, 200],
        lightColor: '#3B82F6',
      });
    }
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function triggerLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: data || {},
      },
      trigger: null,
    });
  } catch {
    // Non-blocking on simulators or denied permissions.
  }
}

export async function syncScheduledReminders(schedule: ScheduleConfig): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!schedule.enabled) return;
    const granted = await ensureLocalNotificationPermission();
    if (!granted) return;

    const times = schedule.times && schedule.times.length > 0 ? schedule.times : ['09:00'];
    for (const timeStr of times.slice(0, 3)) {
      const [hRaw, mRaw] = timeStr.split(':');
      const hour = Math.min(23, Math.max(0, Number(hRaw) || 9));
      const minute = Math.min(59, Math.max(0, Number(mRaw) || 0));
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'PostsHub Content Reminder',
          body: 'Time to generate and review your scheduled topic posts locally.',
          sound: 'default',
          data: { action: 'open_schedule' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
    }
  } catch {
    // Non-blocking if notifications are unavailable.
  }
}
