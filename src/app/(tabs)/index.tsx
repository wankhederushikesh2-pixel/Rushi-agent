import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { runIntent, type ActionResult } from '@/agent/actions';
import { addHistory, loadHistory, type HistoryItem } from '@/agent/history';
import { parseCommand, type Intent } from '@/agent/intents';
import { useVoice } from '@/agent/voice';
import { Screen } from '@/components/screen';
import { Button, Card, ConfirmDialog, TextField } from '@/components/ui';
import { spacing, useColors } from '@/constants/theme';
import { usePersistentState } from '@/hooks/use-persistent-state';

const LANGUAGES = [
  { code: 'hi-IN', label: 'हिंदी' },
  { code: 'en-IN', label: 'English' },
];

export default function HomeScreen() {
  const colors = useColors();
  // Screen ko JARVIS mode mein jaagta rakho taaki mic band na ho.
  useKeepAwake();
  const [language, setLanguage] = usePersistentState('voice-language', 'hi-IN');
  const [handsFree, setHandsFree] = usePersistentState('voice-handsfree', true);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [lastCommand, setLastCommand] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ intent: Intent; command: string } | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    loadHistory()
      .then((items) => {
        if (mounted.current) {
          setHistory(items);
          setHistoryStatus('ready');
        }
      })
      .catch(() => {
        if (mounted.current) setHistoryStatus('error');
      });
    return () => {
      mounted.current = false;
    };
  }, []);

  const execute = useCallback(
    async (intent: Intent, command: string) => {
      setBusy(true);
      setLastCommand(command);
      try {
        const res = await runIntent(intent, language);
        if (!mounted.current) return;
        setResult(res);
        try {
          const next = await addHistory({ command, result: res.message, ok: res.ok });
          if (mounted.current) {
            setHistory(next);
            setHistoryStatus('ready');
          }
        } catch {
          // History is optional; the result is already on screen.
        }
      } catch {
        if (mounted.current) {
          setResult({ ok: false, message: 'Kuch galat ho gaya. Dobara try kijiye.' });
        }
      } finally {
        if (mounted.current) setBusy(false);
      }
    },
    [language],
  );

  const pendingRef = useRef<{ intent: Intent; command: string } | null>(null);
  pendingRef.current = pending;

  const handleCommand = useCallback(
    (text: string) => {
      // Wake word: "Hey Rushi, ..." / "Rushi ..." — the name is not part of the command.
      const command = text
        .trim()
        .replace(/^(?:hey\s+|ok\s+|o\s+)?rushi[,\s]+/i, '')
        .trim();
      if (!command) return;
      // Voice confirmation: "haan" / "nahi" answers the pending call or message.
      const waiting = pendingRef.current;
      if (waiting) {
        if (/\b(haan|han|ha|yes|karo|kar do|theek|thik|ok|okay|bhej do|call karo)\b/.test(command.toLowerCase())) {
          setPending(null);
          void execute(waiting.intent, waiting.command);
          return;
        }
        if (/\b(nahi|nah|no|cancel|mat|ruko|band)\b/.test(command.toLowerCase())) {
          setPending(null);
          setResult({ ok: true, message: 'Theek hai, cancel kar diya.' });
          return;
        }
      }
      const intent = parseCommand(command);
      // Calling and messaging are confirmed first so a misheard name never dials.
      if (intent.kind === 'call' || intent.kind === 'sms') {
        setPending({ intent, command });
        return;
      }
      void execute(intent, command);
    },
    [execute],
  );

  const voice = useVoice({
    language,
    onFinal: handleCommand,
    onError: (message) => setResult({ ok: false, message }),
    handsFree,
    busy,
  });

  // JARVIS mode: as soon as the agent is free again, start listening by itself.
  // While a call/message waits for confirmation the mic stays open for "haan"/"nahi".
  useEffect(() => {
    if (!handsFree || busy) return;
    if (voice.state !== 'idle') return;
    const t = setTimeout(() => {
      voice.start();
    }, 600);
    return () => clearTimeout(t);
  }, [handsFree, busy, pending, voice.state, voice.start]);

  const onMicPress = () => {
    if (voice.state === 'listening') {
      voice.stop();
      return;
    }
    if (busy) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    void voice.start();
  };

  const listening = voice.state === 'listening';
  const shownText = listening ? voice.transcript : lastCommand;

  return (
    <Screen>
      <View style={styles.langRow}>
        {LANGUAGES.map((lang) => {
          const active = language === lang.code;
          return (
            <Pressable
              key={lang.code}
              onPress={() => setLanguage(lang.code)}
              style={[
                styles.langChip,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: colors.border,
                },
              ]}>
              <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '600' }}>
                {lang.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Card style={styles.hero}>
        <Text style={[styles.heroTitle, { color: colors.text }]}>
          {listening ? 'Sun raha hoon…' : busy ? 'Kaam kar raha hoon…' : 'Boliye, main kar dunga'}
        </Text>
        <Text style={[styles.heroSub, { color: colors.muted }]}>
          {listening
            ? 'Bolna band kijiye, command apne aap chala jayega.'
            : handsFree
              ? 'JARVIS mode on hai — mic apne aap sunta rahega.'
              : 'Mic dabaiye aur apna command boliye.'}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Sunna band kijiye' : 'Voice command shuru kijiye'}
          onPress={onMicPress}
          disabled={busy}
          style={({ pressed }) => [
            styles.mic,
            {
              backgroundColor: listening ? colors.danger : colors.primary,
              opacity: busy ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}>
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} size="large" />
          ) : (
            <Ionicons
              name={listening ? 'stop' : 'mic'}
              size={44}
              color={colors.onPrimary}
            />
          )}
        </Pressable>

        {shownText ? (
          <Text style={[styles.transcript, { color: colors.text }]}>“{shownText}”</Text>
        ) : null}

        <Pressable
          onPress={() => setHandsFree(!handsFree)}
          style={[
            styles.modeChip,
            {
              backgroundColor: handsFree ? colors.primary : colors.card,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons
            name={handsFree ? 'radio-button-on' : 'radio-button-off'}
            size={16}
            color={handsFree ? colors.onPrimary : colors.muted}
          />
          <Text style={{ color: handsFree ? colors.onPrimary : colors.text, fontWeight: '600' }}>
            JARVIS mode {handsFree ? 'ON' : 'OFF'}
          </Text>
        </Pressable>
      </Card>

      {result ? (
        <Card style={{ borderColor: result.ok ? colors.border : colors.danger }}>
          <View style={styles.resultHead}>
            <Ionicons
              name={result.ok ? 'checkmark-circle' : 'alert-circle'}
              size={20}
              color={result.ok ? colors.primary : colors.danger}
            />
            <Text style={[styles.resultTitle, { color: colors.text }]}>
              {result.ok ? 'Ho gaya' : 'Nahi ho paya'}
            </Text>
          </View>
          <Text style={[styles.resultText, { color: colors.muted }]}>{result.message}</Text>
        </Card>
      ) : null}

      <Card>
        <TextField
          label="Ya yahan likh kar bhejiye"
          placeholder="jaise: Ramesh ko call karo"
          value={typed}
          onChangeText={setTyped}
          returnKeyType="send"
          onSubmitEditing={() => {
            handleCommand(typed);
            setTyped('');
          }}
        />
        <Button
          title="Command chalao"
          icon="send"
          variant="secondary"
          disabled={!typed.trim() || busy}
          onPress={() => {
            handleCommand(typed);
            setTyped('');
          }}
        />
      </Card>

      <Card>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent commands</Text>
        {historyStatus === 'loading' ? (
          <ActivityIndicator color={colors.primary} />
        ) : historyStatus === 'error' ? (
          <Text style={{ color: colors.danger }}>History load nahi hui.</Text>
        ) : history.length === 0 ? (
          <Text style={{ color: colors.muted }}>Abhi koi command nahi chala.</Text>
        ) : (
          history.slice(0, 5).map((item) => (
            <View key={item.id} style={styles.historyRow}>
              <Ionicons
                name={item.ok ? 'checkmark-circle-outline' : 'alert-circle-outline'}
                size={18}
                color={item.ok ? colors.primary : colors.danger}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.historyCmd, { color: colors.text }]} numberOfLines={1}>
                  {item.command}
                </Text>
                <Text style={[styles.historyRes, { color: colors.muted }]} numberOfLines={2}>
                  {item.result}
                </Text>
              </View>
            </View>
          ))
        )}
      </Card>

      <Text style={[styles.credit, { color: colors.muted }]}>Created by Rushi</Text>

      <ConfirmDialog
        visible={pending !== null}
        title={pending?.intent.kind === 'call' ? 'Call karna hai? (haan / nahi boliye)' : 'Message bhejna hai? (haan / nahi boliye)'}
        message={
          pending && pending.intent.kind === 'call'
            ? `“${pending.intent.name}” ko call kiya jayega.`
            : pending && pending.intent.kind === 'sms'
              ? `“${pending.intent.name}” ko ${pending.intent.app === 'whatsapp' ? 'WhatsApp' : 'SMS'} par message: “${pending.intent.message || '(khali)'}”`
              : undefined
        }
        confirmTitle="Haan, karo"
        cancelTitle="Nahi"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const item = pending;
          setPending(null);
          if (item) void execute(item.intent, item.command);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  langRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  langChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
  heroTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  heroSub: { fontSize: 14, textAlign: 'center' },
  mic: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  transcript: { fontSize: 16, fontStyle: 'italic', textAlign: 'center' },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  resultTitle: { fontSize: 16, fontWeight: '700' },
  resultText: { fontSize: 15, lineHeight: 21 },
  sectionTitle: { fontSize: 16, fontWeight: '700' },
  historyRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  historyCmd: { fontSize: 14, fontWeight: '600' },
  historyRes: { fontSize: 13 },
  credit: { fontSize: 12, textAlign: 'center', marginTop: spacing.sm },
});
