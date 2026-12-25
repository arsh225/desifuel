import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

export interface NotificationSettings {
  mealReminders: boolean;
  waterReminders: boolean;
  workoutReminders: boolean;
  mealTimes: {
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
  };
  waterIntervalMinutes: number;
  workoutTime: string;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
  };
}

export const DEFAULT_SETTINGS: NotificationSettings = {
  mealReminders: true,
  waterReminders: true,
  workoutReminders: true,
  mealTimes: {
    breakfast: '08:00',
    lunch: '13:00',
    dinner: '20:00',
    snack: '16:00',
  },
  waterIntervalMinutes: 120,
  workoutTime: '07:00',
  quietHours: {
    enabled: true,
    start: '22:00',
    end: '07:00',
  },
};

const STORAGE_KEY = 'desifuel.notifications.settings.v1';
const CHANNEL = 'reminders';
/** Browsers cannot schedule local notifications. */
export const remindersSupported = Platform.OS !== 'web';

if (remindersSupported) {
  // Without a handler, a reminder that arrives while the app is open is dropped
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

function isQuiet(at: number, { enabled, start, end }: NotificationSettings['quietHours']) {
  if (!enabled) return false;
  const [from, to] = [minutesOf(start), minutesOf(end)];
  return from <= to ? at >= from && at < to : at >= from || at < to;
}

async function loadSettings(): Promise<NotificationSettings> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : DEFAULT_SETTINGS;
  } catch (e) {
    console.warn('[Notifications] Failed to load settings:', e);
    return DEFAULT_SETTINGS;
  }
}

/** Expo Go cannot create channels (its native code throws), so there the library's own channel is used. */
const ensureChannel = async (): Promise<string | undefined> => {
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      // eslint-disable-next-line import/namespace -- exported, but the rule cannot read the compiled enum
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    return CHANNEL;
  } catch {
    return undefined;
  }
};

async function reschedule(s: NotificationSettings) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  const channelId = await ensureChannel();

  const daily = (identifier: string, at: number, title: string, body: string) =>
    Notifications.scheduleNotificationAsync({
      identifier,
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.floor(at / 60),
        minute: at % 60,
        channelId,
      },
    });

  if (s.mealReminders) {
    for (const [meal, time] of Object.entries(s.mealTimes)) {
      await daily(`meal-${meal}`, minutesOf(time), `Time for ${meal}`, 'Log your meal to stay on track.');
    }
  }
  if (s.waterReminders && s.waterIntervalMinutes > 0) {
    for (let at = 0; at < 24 * 60; at += s.waterIntervalMinutes) {
      if (!isQuiet(at, s.quietHours)) await daily(`water-${at}`, at, 'Water break', 'Time for a glass of water.');
    }
  }
  if (s.workoutReminders) {
    await daily('workout', minutesOf(s.workoutTime), 'Time to move', 'Your workout is waiting.');
  }
}

// One at a time: two quick changes must not interleave their cancel and schedule steps
let queue: Promise<void> = Promise.resolve();
const enqueue = (job: () => Promise<void>) => {
  if (!remindersSupported) return queue;
  queue = queue.then(job).catch((e) => console.warn('[Notifications] Failed to schedule:', e));
  return queue;
};

/** Match the phone's scheduled reminders to the saved settings. */
export const syncReminders = () => enqueue(async () => reschedule(await loadSettings()));
export const cancelReminders = () => enqueue(() => Notifications.cancelAllScheduledNotificationsAsync());

export function useNotifications() {
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS);
  /** null until the phone has answered */
  const [granted, setGranted] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    loadSettings().then((s) => mounted && setSettings(s));
    if (!remindersSupported) return;

    const check = async () => {
      const permission = await Notifications.getPermissionsAsync();
      if (mounted) setGranted(permission.granted);
    };
    check();
    // The permission can change in the phone's settings while we are in the background
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      check();
      syncReminders();
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const requestPermissions = useCallback(async () => {
    if (!remindersSupported) return false;
    const permission = await Notifications.requestPermissionsAsync();
    setGranted(permission.granted);
    await syncReminders();
    return permission.granted;
  }, []);

  const saveSettings = useCallback(
    async (patch: Partial<NotificationSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      await syncReminders();
    },
    [settings]
  );

  return { settings, granted, requestPermissions, saveSettings };
}
