import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { useCallback, useRef, useState } from 'react';

export type VoiceState = 'idle' | 'listening' | 'processing';

type Options = {
  language: string;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  /** JARVIS mode: keep the mic open and restart listening after every command. */
  handsFree?: boolean;
  /** True while a command is running or the agent is speaking — don't listen then. */
  busy?: boolean;
};

/**
 * Wraps the phone's speech recognizer. `start()` asks for the microphone
 * permission the first time, then listens until the user stops speaking.
 * In hands-free mode it restarts itself after each command so the user can
 * just keep talking.
 */
export function useVoice({ language, onFinal, onError, handsFree = false, busy = false }: Options) {
  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const finalRef = useRef('');
  const handsFreeRef = useRef(handsFree);
  handsFreeRef.current = handsFree;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const activeRef = useRef(false);
  const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const begin = useCallback(
    async (silent = false) => {
      try {
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (!perm.granted) {
          if (!silent) onError('Microphone ki permission nahi mili. Settings se allow kijiye.');
          activeRef.current = false;
          return;
        }
        setTranscript('');
        finalRef.current = '';
        setState('listening');
        activeRef.current = true;
        ExpoSpeechRecognitionModule.start({
          lang: language,
          interimResults: true,
          continuous: false,
          maxAlternatives: 1,
          addsPunctuation: false,
        });
      } catch {
        setState('idle');
        activeRef.current = false;
        if (!silent) onError('Voice recognition shuru nahi ho paya.');
      }
    },
    [language, onError],
  );

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results?.[0]?.transcript ?? '';
    if (text) setTranscript(text);
    if (event.isFinal && text) {
      finalRef.current = text;
    }
  });

  useSpeechRecognitionEvent('end', () => {
    setState('idle');
    const text = finalRef.current.trim();
    finalRef.current = '';
    if (text) {
      onFinal(text);
    }
    if (handsFreeRef.current && activeRef.current) {
      if (restartTimer.current) clearTimeout(restartTimer.current);
      restartTimer.current = setTimeout(() => {
        if (handsFreeRef.current && activeRef.current && !busyRef.current) void begin(true);
      }, 700);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    setState('idle');
    if (event.error === 'aborted' || event.error === 'no-speech') {
      if (handsFreeRef.current && activeRef.current) {
        if (restartTimer.current) clearTimeout(restartTimer.current);
        restartTimer.current = setTimeout(() => {
          if (handsFreeRef.current && activeRef.current && !busyRef.current) void begin(true);
        }, 900);
      }
      return;
    }
    if (event.error === 'not-allowed') {
      activeRef.current = false;
      onError('Microphone ki permission nahi mili. Settings se allow kijiye.');
      return;
    }
    onError(`Sun nahi paya (${event.error}). Dobara try kijiye.`);
  });

  const start = useCallback(() => {
    void begin(false);
  }, [begin]);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (restartTimer.current) clearTimeout(restartTimer.current);
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      setState('idle');
    }
  }, []);

  const abort = useCallback(() => {
    activeRef.current = false;
    if (restartTimer.current) clearTimeout(restartTimer.current);
    try {
      ExpoSpeechRecognitionModule.abort();
    } catch {
      // ignore
    }
    setState('idle');
    setTranscript('');
  }, []);

  return { state, setState, transcript, start, stop, abort };
}
