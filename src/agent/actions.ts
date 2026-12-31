import * as Battery from 'expo-battery';
import * as Brightness from 'expo-brightness';
import * as Contacts from 'expo-contacts';
import { Contact } from 'expo-contacts';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Notifications from 'expo-notifications';
import * as Sms from 'expo-sms';
import * as Speech from 'expo-speech';
import { Linking, Platform } from 'react-native';

import type { Intent, SettingsTarget } from './intents';
import { isTorchOn, setTorchState } from './torch';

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
  paytm: 'net.one97.paytm',
  phonepe: 'com.phonepe.app',
  gpay: 'com.google.android.apps.nbu.paisa.user',
  'google pay': 'com.google.android.apps.nbu.paisa.user',
  swiggy: 'in.swiggy.android',
  zomato: 'com.application.zomato',
  uber: 'com.ubercab',
  ola: 'com.olacabs.customer',
  flipkart: 'com.flipkart.android',
  amazon: 'in.amazon.mShop.android.shopping',
  truecaller: 'com.truecaller',
  zoom: 'us.zoom.videomeetings',
  meet: 'com.google.android.apps.meetings',
  'google meet': 'com.google.android.apps.meetings',
  drive: 'com.google.android.apps.docs',
  'google drive': 'com.google.android.apps.docs',
  docs: 'com.google.android.apps.docs.editors.docs',
  sheets: 'com.google.android.apps.docs.editors.sheets',
  translate: 'com.google.android.apps.translate',
  'google translate': 'com.google.android.apps.translate',
  news: 'com.google.android.apps.magazines',
  weather: 'com.google.android.apps.weather',
  recorder: 'com.google.android.soundrecorder',
  contacts: 'com.google.android.contacts',
  dialer: 'com.google.android.dialer',
  'file manager': 'com.google.android.documentsui',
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

/** Tiny safe calculator: + - * / % and parentheses, no eval. */
function evaluate(expression: string): number | null {
  const tokens = expression.match(/\d+(?:\.\d+)?|[+\-*/%()]/g);
  if (!tokens) return null;
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr(): number {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const rhs = parseTerm();
      value = op === '+' ? value + rhs : value - rhs;
    }
    return value;
  }
  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = next();
      const rhs = parseFactor();
      if (op === '*') value *= rhs;
      else if (op === '/') value = rhs === 0 ? NaN : value / rhs;
      else value = value % rhs;
    }
    return value;
  }
  function parseFactor(): number {
    if (peek() === '-') {
      next();
      return -parseFactor();
    }
    if (peek() === '(') {
      next();
      const v = parseExpr();
      if (peek() === ')') next();
      return v;
    }
    const t = next();
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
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

    case 'alarm': {
      if (Platform.OS !== 'android') {
        return reply({ ok: false, message: 'Alarm sirf Android par lag sakta hai.' });
      }
      const timeText = `${String(intent.hour).padStart(2, '0')}:${String(intent.minute).padStart(2, '0')}`;
      try {
        await IntentLauncher.startActivityAsync('android.intent.action.SET_ALARM', {
          extra: {
            'android.intent.extra.alarm.HOUR': intent.hour,
            'android.intent.extra.alarm.MINUTES': intent.minute,
            'android.intent.extra.alarm.SKIP_UI': true,
            'android.intent.extra.alarm.MESSAGE': intent.label || 'Voice Agent Alarm',
          },
        });
        return reply({
          ok: true,
          message: `Alarm lag gaya — ${timeText} baje.`,
          detail: `alarm ${timeText}`,
        });
      } catch {
        return reply({ ok: false, message: 'Alarm app nahi khula. Phone ka Clock app check kijiye.' });
      }
    }

    case 'timer': {
      if (Platform.OS !== 'android') {
        return reply({ ok: false, message: 'Timer sirf Android par lag sakta hai.' });
      }
      const mins = Math.round(intent.seconds / 60);
      const label = intent.label || 'Voice Agent Timer';
      try {
        await IntentLauncher.startActivityAsync('android.intent.action.SET_TIMER', {
          extra: {
            'android.intent.extra.alarm.LENGTH': intent.seconds,
            'android.intent.extra.alarm.SKIP_UI': true,
            'android.intent.extra.alarm.MESSAGE': label,
          },
        });
        return reply({
          ok: true,
          message: `Timer chalu — ${mins > 0 ? `${mins} minute` : `${intent.seconds} second`}.`,
          detail: `timer ${intent.seconds}s`,
        });
      } catch {
        return reply({ ok: false, message: 'Timer app nahi khula. Phone ka Clock app check kijiye.' });
      }
    }

    case 'torch': {
      const want = intent.on ?? !isTorchOn();
      setTorchState(want);
      return reply({
        ok: true,
        message: want ? 'Torch on kar di.' : 'Torch band kar di.',
        detail: want ? 'torch on' : 'torch off',
      });
    }

    case 'brightness': {
      try {
        const current = await Brightness.getBrightnessAsync();
        let next = current;
        if (intent.mode === 'set' && typeof intent.value === 'number') {
          next = intent.value / 100;
        } else if (intent.mode === 'up') {
          next = Math.min(1, current + 0.2);
        } else {
          next = Math.max(0.05, current - 0.2);
        }
        await Brightness.setBrightnessAsync(next);
        return reply({
          ok: true,
          message: `Brightness ${Math.round(next * 100)}% kar di.`,
          detail: `brightness ${Math.round(next * 100)}%`,
        });
      } catch {
        return reply({ ok: false, message: 'Brightness badal nahi paya.' });
      }
    }

    case 'navigate': {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(intent.place)}`;
      await Linking.openURL(url);
      return reply({
        ok: true,
        message: `${intent.place} ka raasta Google Maps mein khol diya.`,
        detail: url,
      });
    }

    case 'youtube': {
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(intent.query)}`;
      await Linking.openURL(url);
      return reply({
        ok: true,
        message: `YouTube par "${intent.query}" khol diya.`,
        detail: url,
      });
    }

    case 'calc': {
      const value = evaluate(intent.expression);
      if (value === null) {
        return reply({ ok: false, message: 'Hisab samajh nahi aaya. Jaise boliye: 25 into 4.' });
      }
      const rounded = Math.round(value * 10000) / 10000;
      return reply({ ok: true, message: `Jawab hai ${rounded}.`, detail: `${intent.expression} = ${rounded}` });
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

    case 'date': {
      const now = new Date();
      const date = now.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return reply({ ok: true, message: `Aaj ${date} hai.` });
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

    case 'help': {
      return reply({
        ok: true,
        message:
          'Main call, message, WhatsApp, app kholna, settings, alarm, timer, reminder, torch, brightness, maps, YouTube, hisab aur search — sab kar sakta hoon. Bas boliye.',
      });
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
