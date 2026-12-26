import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { UserSettings } from '../types/bunpou';

const DAILY_REMINDER_ID = 1001;
const TEST_REMINDER_ID = 1002;
const CHANNEL_ID = 'easybunpou-daily';

export interface ReminderResult {
  ok: boolean;
  message: string;
}

export function parseTimeParts(timeStr: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec((timeStr || '').trim());
  if (!m) return { hour: 20, minute: 0 };
  const hour = Math.max(0, Math.min(23, Number(m[1])));
  const minute = Math.max(0, Math.min(59, Number(m[2])));
  return { hour, minute };
}

export function formatTimeParts(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

async function ensureAndroidChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Pengingat Belajar Harian',
      description: 'Notifikasi pengingat belajar bunpou harian di EasyBunpou',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel may already exist or platform may not require channels
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return true;
      const requested = await LocalNotifications.requestPermissions();
      return requested.display === 'granted';
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try {
      const res = await Notification.requestPermission();
      return res === 'granted';
    } catch {
      return false;
    }
  }

  return false;
}

export async function cancelDailyReminder(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: DAILY_REMINDER_ID }],
    });
  } catch {
    // Ignore if none scheduled
  }
}

export async function syncDailyReminder(
  settings: Pick<UserSettings, 'dailyReminderEnabled' | 'dailyReminderTime'>,
  requestPermissionIfNeeded = false,
): Promise<ReminderResult> {
  const { hour, minute } = parseTimeParts(settings.dailyReminderTime);
  const formatted = formatTimeParts(hour, minute);

  if (!settings.dailyReminderEnabled) {
    await cancelDailyReminder();
    return { ok: true, message: 'Pengingat harian dimatikan' };
  }

  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      let granted = current.display === 'granted';
      if (!granted && requestPermissionIfNeeded) {
        const req = await LocalNotifications.requestPermissions();
        granted = req.display === 'granted';
      }
      if (!granted) {
        return {
          ok: false,
          message: 'Izin notifikasi belum diberikan di perangkat Android',
        };
      }

      await ensureAndroidChannel();
      await cancelDailyReminder();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: DAILY_REMINDER_ID,
            title: 'Waktunya belajar bunpou',
            body: 'Luangkan 5 menit di Daily Flashcard untuk menjaga streak hari ini.',
            channelId: CHANNEL_ID,
            schedule: {
              on: { hour, minute },
              repeats: true,
              allowWhileIdle: true,
            },
          },
        ],
      });
      return {
        ok: true,
        message: `Pengingat harian dijadwalkan pukul ${formatted}`,
      };
    } catch {
      return {
        ok: false,
        message: 'Gagal menjadwalkan notifikasi di perangkat ini',
      };
    }
  }

  // Web preview fallback
  if (requestPermissionIfNeeded) {
    await ensureNotificationPermission();
  }
  return {
    ok: true,
    message: `Jadwal ${formatted} disimpan. Notifikasi rutin aktif saat dijalankan di Android`,
  };
}

export async function sendTestReminder(): Promise<ReminderResult> {
  if (Capacitor.isNativePlatform()) {
    const granted = await ensureNotificationPermission();
    if (!granted) {
      return {
        ok: false,
        message: 'Izin notifikasi ditolak. Aktifkan di pengaturan aplikasi Android',
      };
    }
    try {
      await ensureAndroidChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_REMINDER_ID,
            title: 'Pengingat EasyBunpou aktif',
            body: 'Ini contoh pemberitahuan belajar harianmu.',
            channelId: CHANNEL_ID,
            schedule: {
              at: new Date(Date.now() + 1200),
              allowWhileIdle: true,
            },
          },
        ],
      });
      return { ok: true, message: 'Notifikasi uji dikirim' };
    } catch {
      return { ok: false, message: 'Gagal mengirim notifikasi uji' };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    const granted = await ensureNotificationPermission();
    if (granted) {
      try {
        new Notification('Pengingat EasyBunpou aktif', {
          body: 'Ini contoh pemberitahuan belajar harianmu.',
        });
        return { ok: true, message: 'Notifikasi uji ditampilkan di peramban' };
      } catch {
        // Fallback below
      }
    }
  }

  return {
    ok: true,
    message: 'Pratinjau pengingat: Waktunya belajar bunpou 5 menit di Daily Flashcard',
  };
}
