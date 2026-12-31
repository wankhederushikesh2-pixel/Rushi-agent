import * as Battery from 'expo-battery';
import * as Contacts from 'expo-contacts';
import { Contact } from 'expo-contacts';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Notifications from 'expo-notifications';
import * as Sms from 'expo-sms';
import * as Speech from 'expo-speech';
import { Linking, Platform } from 'react-native';

import type { Intent, SettingsTarget } from './intents';

export type ActionResult = {
  ok: boolean;
  /** Short line shown on screen and spoken back. */
  message: string;
  /** What the agent did, for the history list. */
  detail?: string;
};

const SETTINGS_ACTION: Record<SettingsTarget, string> = {
  wifi: 'android.settings.WIFI_SETTINGS',
  bluetooth: 'android.settings.BLUETOOTH_SETTINGS',
  display: 'android.settings.DISPLAY_SETTINGS',
  sound: 'android.settings.SOUND_SETTINGS',
  battery: 'android.settings.BATTERY_SAVER_SETTINGS',
  location: 'android.settings.LOCATION_SOURCE_SETTINGS',
  airplane: 'android.settings.AIRPLANE_MODE_SETTINGS',
  data: 'android.settings.DATA_USAGE_SETTINGS',
  notification: 'android.settings.NOTIFICATION_SETTINGS',
  date: 'android.settings.DATE_SETTINGS',
  security: 'android.settings.SECURITY_SETTINGS',
  storage: 'android.settings.INTERNAL_STORAGE_SETTINGS',
  accessibility: 'android.settings.ACCESSIBILITY_SETTINGS',
  nfc: 'android.settings.NFC_SETTINGS',
  hotspot: 'android.settings.TETHER_SETTINGS',
  cast: 'android.settings.CAST_SETTINGS',
  apps: 'android.settings.APPLICATION_SETTINGS',
  general: 'android.settings.SETTINGS',
};

const SETTINGS_LABEL: Record<SettingsTarget, string> = {
  wifi: 'Wi-Fi',
  bluetooth: 'Bluetooth',
  display: 'Display',
  sound: 'Sound',
  battery: 'Battery saver',
  location: 'Location',
  airplane: 'Airplane mode',
  data: 'Mobile data',
  notification: 'Notifications',
  date: 'Date & time',
  security: 'Security',
  storage: 'Storage',
  accessibility: 'Accessibility',
  nfc: 'NFC',
  hotspot: 'Hotspot',
  cast: 'Cast',
  apps: 'Apps',
  general: 'Settings',
};

const APP_PACKAGES: Record<string, string> = {
  whatsapp: 'com.whatsapp',
  youtube: 'com.google.android.youtube',
  gmail: 'com.google.android.gm',
  maps: 'com.google.android.apps.maps',
  'google maps': 'com.google.android.apps.maps',
  chrome: 'com.android.chrome',
  instagram: 'com.instagram.android',
  facebook: 'com.facebook.katana',
  telegram: 'org.telegram.messenger',
  spotify: 'com.spotify.music',
  playstore: 'com.android.vending',
  'play store': 'com.android.vending',
  camera: 'com.android.camera2',
  clock: 'com.google.android.deskclock',
  calendar: 'com.google.android.calendar',
  calculator: 'com.google.android.calculator',
  settings: 'com.android.settings',
  phone: 'com.google.android.dialer',
  messages: 'com.google.android.apps.messaging',
  photos: 'com.google.android.apps.photos',
  files: 'com.google.android.documentsui',
};

function digitsOnly(value: string): string {
  return value.replace(/[^\d+]/g, '');
}

/** Finds a phone number for a spoken name in the phone's contacts. */
async function findNumber(name: string): Promise<{ number: string; label: string } | null> {
  const direct = digitsOnly(name);
  if (direct.replace(/\D/g, '').length >= 6) {
    return { number: direct, label: direct };
  }
  if (Platform.OS === 'web') return null;
  try {
    const perm = await Contacts.requestPermissionsAsync();
    if (!perm.granted) return null;
    const contacts = await Contact.getAll({ name, limit: 10 });
    for (const c of contacts) {
      const phones = await c.getPhones();
      const first = phones.find((p) => p.number);
      if (first?.number) {
        const full = await c.getFullName();
        return { number: digitsOnly(first.number), label: full || name };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function speak(text: string, language: string): Promise<void> {
  try {
    await Speech.stop();
    Speech.speak(text, { language, rate: 1.0 });
  } catch {
    // Speaking is best-effort; the on-screen message is always shown.
  }
}

export async function runIntent(intent: Intent, language: string): Promise<ActionResult> {
  const reply = async (result: ActionResult): Promise<ActionResult> => {
    await speak(result.message, language);
    return result;
  };

  switch (intent.kind) {
    case 'call': {
      const found = await findNumber(intent.name);
      if (!found) {
        return reply({
          ok: false,
          message: `Contact "${intent.name}" nahi mila. Naam ya number dobara boliye.`,
        });
      }
      await Linking.openURL(`tel:${found.number}`);
      return reply({
        ok: true,
        message: `${found.label} ke liye dialer khol diya. Call button dabaiye.`,
        detail: `tel:${found.number}`,
      });
    }

    case 'sms': {
      const found = await findNumber(intent.name);
      if (!found) {
        return reply({
          ok: false,
          message: `Contact "${intent.name}" nahi mila. Naam ya number dobara boliye.`,
        });
      }
      const body = intent.message || '';
      if (intent.app === 'whatsapp') {
        const url = `https://wa.me/${found.number.replace(/\+/g, '')}?text=${encodeURIComponent(body)}`;
        await Linking.openURL(url);
        return reply({
          ok: true,
          message: `WhatsApp ${found.label} ke liye khul gaya. Message bhejne ke liye send dabaiye.`,
          detail: url,
        });
      }
      const available = await Sms.isAvailableAsync();
      if (!available) {
        return reply({ ok: false, message: 'Is phone par SMS app nahi mila.' });
      }
      await Sms.sendSMSAsync([found.number], body);
      return reply({
        ok: true,
        message: `${found.label} ke liye SMS app khol diya. Send dabaiye.`,
        detail: `sms:${found.number}`,
      });
    }

    case 'open_app': {
      const key = intent.app.toLowerCase().trim();
      const pkg = APP_PACKAGES[key];
      if (Platform.OS === 'android' && pkg) {
        try {
          await IntentLauncher.openApplication(pkg);
          return reply({ ok: true, message: `${intent.app} khol diya.`, detail: pkg });
        } catch {
          // Fall through to the Play Store search below.
        }
      }
      const store = `market://search?q=${encodeURIComponent(intent.app)}`;
      try {
        await Linking.openURL(store);
        return reply({
          ok: true,
          message: `${intent.app} seedha nahi khula, Play Store par search khol diya.`,
          detail: store,
        });
      } catch {
        const web = `https://www.google.com/search?q=${encodeURIComponent(intent.app + ' app')}`;
        await Linking.openURL(web);
        return reply({ ok: true, message: `${intent.app} ke liye search khol diya.`, detail: web });
      }
    }

    case 'settings': {
      const label = SETTINGS_LABEL[intent.target];
      if (Platform.OS !== 'android') {
        return reply({
          ok: false,
          message: `${label} settings sirf Android par khulti hain.`,
        });
      }
      try {
        await IntentLauncher.startActivityAsync(SETTINGS_ACTION[intent.target]);
        return reply({
          ok: true,
          message: `${label} settings khol di. Yahan se on/off kar lijiye.`,
          detail: SETTINGS_ACTION[intent.target],
        });
      } catch {
        await IntentLauncher.startActivityAsync('android.settings.SETTINGS');
        return reply({
          ok: true,
          message: `${label} ki screen nahi mili, main Settings khol diya.`,
          detail: 'android.settings.SETTINGS',
        });
      }
    }

    case 'reminder': {
      const title = intent.text || 'Reminder';
      let trigger: Notifications.NotificationTriggerInput | null = null;
      let whenText = '';

      if (intent.minutes && intent.minutes > 0) {
        trigger = {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: intent.minutes * 60,
          channelId: 'reminders',
        };
        whenText = `${intent.minutes} minute baad`;
      } else if (intent.at) {
        const now = new Date();
        const when = new Date(now);
        when.setHours(intent.at.hour, intent.at.minute, 0, 0);
        if (when.getTime() <= now.getTime()) {
          when.setDate(when.getDate() + 1);
        }
        trigger = {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: when,
          channelId: 'reminders',
        };
        whenText = `${String(intent.at.hour).padStart(2, '0')}:${String(intent.at.minute).padStart(2, '0')} baje`;
      }

      if (!trigger) {
        return reply({
          ok: false,
          message: 'Kitne minute baad ya kitne baje — ye bataiye, phir reminder laga dunga.',
        });
      }

      if (Platform.OS !== 'web') {
        const perm = await Notifications.requestPermissionsAsync();
        if (!perm.granted) {
          return reply({ ok: false, message: 'Notification ki permission nahi mili, reminder nahi laga.' });
        }
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('reminders', {
            name: 'Reminders',
            importance: Notifications.AndroidImportance.HIGH,
          });
        }
      }

      await Notifications.scheduleNotificationAsync({
        content: { title: 'Voice Agent Reminder', body: title },
        trigger,
      });
      return reply({
        ok: true,
        message: `Reminder set: "${title}" — ${whenText}.`,
        detail: whenText,
      });
    }

    case 'search': {
      const url = `https://www.google.com/search?q=${encodeURIComponent(intent.query)}`;
      await Linking.openURL(url);
      return reply({ ok: true, message: `"${intent.query}" search kar diya.`, detail: url });
    }

    case 'time': {
      const now = new Date();
      const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const date = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
      return reply({ ok: true, message: `Abhi ${time} baje hain, ${date}.` });
    }

    case 'battery': {
      try {
        const level = await Battery.getBatteryLevelAsync();
        const pct = Math.round(level * 100);
        return reply({ ok: true, message: `Battery ${pct}% hai.` });
      } catch {
        return reply({ ok: false, message: 'Battery level nahi padh paya.' });
      }
    }

    case 'unknown':
    default: {
      const text = intent.kind === 'unknown' ? intent.text : '';
      const url = `https://www.google.com/search?q=${encodeURIComponent(text)}`;
      await Linking.openURL(url);
      return reply({
        ok: true,
        message: 'Ye command samajh nahi aaya, isliye Google par search khol diya.',
        detail: url,
      });
    }
  }
}
