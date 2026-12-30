/**
 * Rule-based command parser. Understands Hindi, Hinglish and English commands
 * offline — no network, no LLM. Anything it cannot match becomes a web search.
 */

export type SettingsTarget =
  | 'wifi'
  | 'bluetooth'
  | 'display'
  | 'sound'
  | 'battery'
  | 'location'
  | 'airplane'
  | 'data'
  | 'notification'
  | 'date'
  | 'security'
  | 'storage'
  | 'accessibility'
  | 'nfc'
  | 'hotspot'
  | 'cast'
  | 'apps'
  | 'general';

export type Intent =
  | { kind: 'call'; name: string }
  | { kind: 'sms'; name: string; message: string; app: 'sms' | 'whatsapp' }
  | { kind: 'open_app'; app: string }
  | { kind: 'settings'; target: SettingsTarget }
  | { kind: 'reminder'; text: string; minutes?: number; at?: { hour: number; minute: number } }
  | { kind: 'search'; query: string }
  | { kind: 'time' }
  | { kind: 'battery' }
  | { kind: 'unknown'; text: string };

const STOP_NAMES = new Set(['karo', 'kar', 'do', 'lagao', 'lagado', 'kijiye', 'kro', 'please', 'zara']);

function clean(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[?!.,।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SETTINGS_WORDS: [SettingsTarget, RegExp][] = [
  ['wifi', /\b(wifi|wi-fi|वाईफाई|वाई-फाई)\b/],
  ['bluetooth', /\b(bluetooth|ब्लूटूथ)\b/],
  ['airplane', /\b(airplane|aeroplane|flight mode|हवाई)\b/],
  ['hotspot', /\b(hotspot|tethering)\b/],
  ['nfc', /\bnfc\b/],
  ['location', /\b(location|gps|लोकेशन)\b/],
  ['display', /\b(display|brightness|screen|roshni|चमक)\b/],
  ['sound', /\b(sound|volume|ringtone|silent|aawaz|awaaz|ध्वनि)\b/],
  ['notification', /\b(notification|सूचना)\b/],
  ['data', /\b(mobile data|data usage|internet data)\b/],
  ['battery', /\b(battery saver|battery settings|बैटरी सेटिंग)\b/],
  ['security', /\b(security|fingerprint|password|lock screen|सुरक्षा)\b/],
  ['storage', /\b(storage|memory|जगह)\b/],
  ['accessibility', /\baccessibility\b/],
  ['cast', /\b(cast|screen mirroring)\b/],
  ['date', /\b(date settings|time settings|date and time)\b/],
  ['apps', /\b(app settings|installed apps|app list)\b/],
  ['general', /\b(settings|setings|सेटिंग)\b/],
];

function parseSettings(t: string): Intent | null {
  for (const [target, re] of SETTINGS_WORDS) {
    if (re.test(t)) {
      return { kind: 'settings', target };
    }
  }
  return null;
}

function parseMessage(t: string): Intent | null {
  const isWa = /\b(whatsapp|व्हाट्सएप|वाट्सएप)\b/.test(t);
  const isSms = /\b(sms|message|msg|text|मैसेज|संदेश)\b/.test(t);
  if (!isWa && !isSms) return null;

  let body = '';
  let head = t;

  const sep = t.match(/\b(?:saying|that|ki|bolo|batao|likho)\b\s*(.+)$/);
  if (sep && sep.index !== undefined) {
    body = sep[1].trim();
    head = t.slice(0, sep.index).trim();
  }
  if (!body) {
    const after = head.match(/\b(?:bhejo|bhej do|bhej|send|karo|kar do)\b\s+(.+)$/);
    if (after && after.index !== undefined) {
      body = after[1].trim();
      head = head.slice(0, after.index).trim();
    }
  }

  const name = head
    .replace(
      /\b(whatsapp|sms|message|msg|text|मैसेज|संदेश|bhejo|bhej do|bhej|send|karo|kar do|kar|do|likho|par|pe|ko|to)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (!name) return null;
  return { kind: 'sms', name, message: body, app: isWa ? 'whatsapp' : 'sms' };
}

function parseCall(t: string): Intent | null {
  const a = t.match(/^(?:call|phone|dial|कॉल|फोन)\s+(?:to\s+)?(.+?)(?:\s+ko)?$/);
  const b = t.match(/^(.+?)\s+(?:ko\s+)?(?:call|phone|कॉल)\s*(?:karo|kar do|kijiye|lagao|lagado|kro)?$/);
  const raw = a?.[1] ?? b?.[1];
  if (!raw) return null;
  const name = raw.replace(/\s+ko$/, '').trim();
  if (!name || STOP_NAMES.has(name)) return null;
  return { kind: 'call', name };
}

function parseReminder(t: string): Intent | null {
  const isRem = /\b(remind|reminder|yaad dilana|yaad dila|yaad dilao|yaad|alarm|अलार्म|याद)\b/.test(t);
  if (!isRem) return null;

  let minutes: number | undefined;
  const dur = t.match(/(\d+)\s*(minute|min|mins|मिनट|ghante|ghanta|hour|hours|hr|घंटे|second|seconds|sec)\b/);
  if (dur) {
    const n = parseInt(dur[1], 10);
    const unit = dur[2];
    if (/hour|ghant|hr|घंट/.test(unit)) minutes = n * 60;
    else if (/sec/.test(unit)) minutes = Math.max(1, Math.round(n / 60));
    else minutes = n;
  }
  if (/aadhe ghante|adhe ghante|half hour/.test(t)) minutes = 30;

  let at: { hour: number; minute: number } | undefined;
  const clock = t.match(/(\d{1,2})(?::(\d{2}))?\s*(?:baje|bje|o'?clock|बजे)/);
  if (clock) {
    let h = parseInt(clock[1], 10);
    const m = clock[2] ? parseInt(clock[2], 10) : 0;
    if (/\b(pm|shaam|sham|raat|evening|night)\b/.test(t) && h < 12) h += 12;
    if (/\b(am|subah|morning)\b/.test(t) && h === 12) h = 0;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) at = { hour: h, minute: m };
  }

  const text = t
    .replace(
      /\b(remind me|remind|reminder|set|lagao|lagado|karo|kar do|yaad dilana|yaad dila|yaad dilao|yaad|alarm|bana do|banao)\b/g,
      ' ',
    )
    .replace(/\b(in|mein|me|baad|after|at|par|pe|to|that|ki|ke liye)\b/g, ' ')
    .replace(/\d{1,2}(?::\d{2})?\s*(?:baje|bje|o'?clock|बजे)?/g, ' ')
    .replace(
      /\b(minute|min|mins|मिनट|ghante|ghanta|hour|hours|hr|घंटे|second|seconds|sec|aadhe|adhe|half)\b/g,
      ' ',
    )
    .replace(/\b(am|pm|subah|shaam|sham|raat|morning|evening|night)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { kind: 'reminder', text, minutes, at };
}

function parseSearch(t: string): Intent | null {
  const a = t.match(/^(?:search|google|find|dhundo|khojo|खोजो)\s+(?:for\s+|karo\s+)?(.+)$/);
  const b = t.match(/^(.+?)\s+(?:search karo|google karo|dhundo|khojo|search)$/);
  const raw = a?.[1] ?? b?.[1];
  if (!raw) return null;
  const query = raw.replace(/\s+ke baare mein$/, '').trim();
  if (!query) return null;
  return { kind: 'search', query };
}

function parseOpenApp(t: string): Intent | null {
  const a = t.match(/^(?:open|launch|start|kholo|khol do|khol|खोलो|chalu karo|चालू करो)\s+(.+)$/);
  const b = t.match(/^(.+?)\s+(?:kholo|khol do|khol|open karo|open|chalu karo|चालू करो)$/);
  const raw = a?.[1] ?? b?.[1];
  if (!raw) return null;
  const app = raw.replace(/\b(app|application|ऐप)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!app) return null;
  return { kind: 'open_app', app };
}

export function parseCommand(raw: string): Intent {
  const t = clean(raw);
  if (!t) return { kind: 'unknown', text: raw };

  if (/\b(time kya|what time|kitne baje|samay kya|time batao|time bata|samay batao)\b/.test(t)) {
    return { kind: 'time' };
  }

  if (/\b(battery|बैटरी)\b/.test(t) && /\b(kitni|kitna|level|status|percent|charge|how much|batao|bata|hai)\b/.test(t)) {
    return { kind: 'battery' };
  }

  const reminder = parseReminder(t);
  if (reminder) return reminder;

  const message = parseMessage(t);
  if (message) return message;

  const call = parseCall(t);
  if (call) return call;

  const settings = parseSettings(t);
  if (settings) return settings;

  const openApp = parseOpenApp(t);
  if (openApp) return openApp;

  const search = parseSearch(t);
  if (search) return search;

  return { kind: 'unknown', text: raw };
}
