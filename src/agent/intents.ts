/**
 * Rule-based command parser. Understands Hindi, Hinglish and English commands
 * offline — no network, no LLM. Anything it cannot match becomes a web search
 * (or, when an AI key is set in Settings, is sent to the AI parser first).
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
  | { kind: 'alarm'; hour: number; minute: number; label?: string }
  | { kind: 'timer'; seconds: number; label?: string }
  | { kind: 'torch'; on?: boolean }
  | { kind: 'brightness'; mode: 'set' | 'up' | 'down'; value?: number }
  | { kind: 'navigate'; place: string }
  | { kind: 'youtube'; query: string }
  | { kind: 'search'; query: string }
  | { kind: 'calc'; expression: string }
  | { kind: 'time' }
  | { kind: 'date' }
  | { kind: 'battery' }
  | { kind: 'help' }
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

function parseClock(t: string): { hour: number; minute: number } | undefined {
  const clock = t.match(/(\d{1,2})(?::(\d{2}))?\s*(?:baje|bje|o'?clock|बजे)/);
  if (!clock) return undefined;
  let h = parseInt(clock[1], 10);
  const m = clock[2] ? parseInt(clock[2], 10) : 0;
  if (/\b(pm|shaam|sham|raat|evening|night)\b/.test(t) && h < 12) h += 12;
  if (/\b(am|subah|morning)\b/.test(t) && h === 12) h = 0;
  if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { hour: h, minute: m };
  return undefined;
}

function parseDurationSeconds(t: string): number | undefined {
  const dur = t.match(/(\d+)\s*(minute|min|mins|मिनट|ghante|ghanta|hour|hours|hr|घंटे|second|seconds|sec|सेकंड)\b/);
  if (dur) {
    const n = parseInt(dur[1], 10);
    const unit = dur[2];
    if (/hour|ghant|hr|घंट/.test(unit)) return n * 3600;
    if (/sec|सेकंड/.test(unit)) return n;
    return n * 60;
  }
  if (/aadhe ghante|adhe ghante|half hour/.test(t)) return 30 * 60;
  return undefined;
}

function parseAlarm(t: string): Intent | null {
  const isAlarm = /\b(alarm|अलार्म)\b/.test(t);
  if (!isAlarm) return null;
  const at = parseClock(t);
  if (!at) return null;
  const label = t
    .replace(/\b(alarm|set|lagao|lagado|karo|kar do|bana do|banao|baje|bje|o'?clock|बजे|अलार्म)\b/g, ' ')
    .replace(/\d{1,2}(?::\d{2})?/g, ' ')
    .replace(/\b(am|pm|subah|shaam|sham|raat|morning|evening|night|par|pe|to|ka|ki|ke liye)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { kind: 'alarm', hour: at.hour, minute: at.minute, label: label || undefined };
}

function parseTimer(t: string): Intent | null {
  const isTimer = /\b(timer|टाइमर)\b/.test(t);
  if (!isTimer) return null;
  const seconds = parseDurationSeconds(t);
  if (!seconds) return null;
  const label = t
    .replace(/\b(timer|set|lagao|lagado|karo|kar do|bana do|banao|टाइमर)\b/g, ' ')
    .replace(/\d+\s*(minute|min|mins|मिनट|ghante|ghanta|hour|hours|hr|घंटे|second|seconds|sec|सेकंड)?/g, ' ')
    .replace(/\b(ka|ki|ke liye|for|of|in|mein|me|baad|after|par|pe|to)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { kind: 'timer', seconds, label: label || undefined };
}

function parseReminder(t: string): Intent | null {
  const isRem = /\b(remind|reminder|yaad dilana|yaad dila|yaad dilao|yaad|अलार्म|याद)\b/.test(t);
  if (!isRem) return null;

  const seconds = parseDurationSeconds(t);
  const minutes = seconds ? Math.max(1, Math.round(seconds / 60)) : undefined;
  const at = parseClock(t);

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

function parseTorch(t: string): Intent | null {
  const isTorch = /\b(torch|flashlight|flash light|batti|टॉर्च|लाइट)\b/.test(t);
  if (!isTorch) return null;
  if (/\b(off|band|bujha|bujhao|bujha do|stop|बंद)\b/.test(t)) return { kind: 'torch', on: false };
  if (/\b(on|chalu|chalao|jalao|jala do|start|चालू|जलाओ)\b/.test(t)) return { kind: 'torch', on: true };
  return { kind: 'torch' };
}

function parseBrightness(t: string): Intent | null {
  const isBright = /\b(brightness|roshni|चमक)\b/.test(t);
  if (!isBright) return null;
  const pct = t.match(/(\d{1,3})\s*(?:%|percent|pratishat)/);
  if (pct) {
    const v = Math.max(0, Math.min(100, parseInt(pct[1], 10)));
    return { kind: 'brightness', mode: 'set', value: v };
  }
  if (/\b(badhao|badha|tez|increase|up|full|poori|max|zyada)\b/.test(t)) {
    return { kind: 'brightness', mode: 'up' };
  }
  if (/\b(kam|ghatao|ghata|dim|decrease|down|low|minimum)\b/.test(t)) {
    return { kind: 'brightness', mode: 'down' };
  }
  return { kind: 'brightness', mode: 'set', value: 50 };
}

function parseNavigate(t: string): Intent | null {
  const a = t.match(/^(?:navigate|directions|map|maps)\s+(?:to\s+|for\s+)?(.+)$/);
  const b = t.match(/^(.+?)\s+(?:ka\s+)?(?:raasta|rasta|route|directions)\s*(?:batao|bata|dikhao|dikha|kholo|khol)?$/);
  const c = t.match(/^(.+?)\s+(?:le chalo|le chal|tak le chalo)$/);
  const raw = a?.[1] ?? b?.[1] ?? c?.[1];
  if (!raw) return null;
  const place = raw
    .replace(/\b(google maps|maps|map|navigate|directions|ka raasta|raasta|rasta|route|batao|bata|dikhao|dikha|kholo|khol|le chalo|le chal|tak|ko|par|pe|to)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!place) return null;
  return { kind: 'navigate', place };
}

function parseYoutube(t: string): Intent | null {
  const isYt = /\b(youtube|यूट्यूब)\b/.test(t);
  if (!isYt) return null;
  const a = t.match(/\b(?:youtube|यूट्यूब)\s+(?:par|pe|mein|me)?\s*(?:play|chalao|chala|sunao|suna|search|dhundo|kholo|khol)?\s*(.+)$/);
  const raw = a?.[1] ?? '';
  const query = raw
    .replace(/\b(play|chalao|chala|sunao|suna|search|dhundo|kholo|khol|karo|kar do|video|gaana|gana|song|par|pe|mein|me|ka|ki|ke)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!query) return null;
  return { kind: 'youtube', query };
}

function parseCalc(t: string): Intent | null {
  const hasDigit = /\d/.test(t);
  if (!hasDigit) return null;
  const hasOp = /(\+|-|\*|\/|plus|minus|into|times|multiply|divided|divide|bhag|guna|jod|ghata|kitna|kitne|percent|%|x\b)/.test(t);
  if (!hasOp) return null;
  if (/\b(call|message|sms|whatsapp|remind|alarm|timer|baje|minute|ghante|battery|brightness|volume|wifi|bluetooth)\b/.test(t)) {
    return null;
  }
  const expr = t
    .replace(/\b(calculate|calc|kitna hota hai|kitna hai|kitne hote hain|kitna|kitne|hota hai|hote hain|batao|bata|karo|kar do|please|ka|ki|ke)\b/g, ' ')
    .replace(/\bplus\b|\bjod\b|\bjodo\b/g, '+')
    .replace(/\bminus\b|\bghata\b|\bghatao\b/g, '-')
    .replace(/\binto\b|\btimes\b|\bmultiply\b|\bguna\b|\bx\b/g, '*')
    .replace(/\bdivided by\b|\bdivided\b|\bdivide\b|\bbhag\b/g, '/')
    .replace(/\bpercent of\b|\bpercent\b|%/g, '%')
    .replace(/[^0-9+\-*/().%\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!/\d/.test(expr) || !/[+\-*/%]/.test(expr)) return null;
  return { kind: 'calc', expression: expr };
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

  if (/\b(kya kar sakte|kya kar sakta|what can you do|help|madad|मदद|commands|kya kya kar)\b/.test(t)) {
    return { kind: 'help' };
  }

  if (/\b(time kya|what time|kitne baje|samay kya|time batao|time bata|samay batao|abhi kitne baje)\b/.test(t)) {
    return { kind: 'time' };
  }

  if (/\b(aaj kya din|aaj ka din|aaj ki tareekh|date kya|what date|today'?s date|aaj kya date|din kya hai)\b/.test(t)) {
    return { kind: 'date' };
  }

  if (/\b(battery|बैटरी)\b/.test(t) && /\b(kitni|kitna|level|status|percent|charge|how much|batao|bata|hai)\b/.test(t)) {
    return { kind: 'battery' };
  }

  const torch = parseTorch(t);
  if (torch) return torch;

  const brightness = parseBrightness(t);
  if (brightness) return brightness;

  const alarm = parseAlarm(t);
  if (alarm) return alarm;

  const timer = parseTimer(t);
  if (timer) return timer;

  const reminder = parseReminder(t);
  if (reminder) return reminder;

  const message = parseMessage(t);
  if (message) return message;

  const call = parseCall(t);
  if (call) return call;

  const navigate = parseNavigate(t);
  if (navigate) return navigate;

  const youtube = parseYoutube(t);
  if (youtube) return youtube;

  const settings = parseSettings(t);
  if (settings) return settings;

  const openApp = parseOpenApp(t);
  if (openApp) return openApp;

  const calc = parseCalc(t);
  if (calc) return calc;

  const search = parseSearch(t);
  if (search) return search;

  return { kind: 'unknown', text: raw };
}
