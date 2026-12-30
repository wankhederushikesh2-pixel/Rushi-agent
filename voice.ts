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
};

/**
 * Wraps the phone's speech recognizer. `start()` asks for the microphone
 * permission the first time, then listens until the user stops speaking.
 */
export function useVoice({ language, onFinal, onError }: Options) {
  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const finalRef = useRef('');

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
  });

  useSpeechRecognitionEvent('error', (event) => {
    setState('idle');
    if (event.error === 'aborted' || event.error === 'no-speech') return;
    if (event.error === 'not-allowed') {
      onError('Microphone ki permission nahi mili. Settings se allow kijiye.');
      return;
    }
    onError(`Sun nahi paya (${event.error}). Dobara try kijiye.`);
  });

  const start = useCallback(async () => {
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        onError('Microphone ki permission nahi mili. Settings se allow kijiye.');
        return;
      }
      setTranscript('');
      finalRef.current = '';
      setState('listening');
      ExpoSpeechRecognitionModule.start({
        lang: language,
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
        addsPunctuation: false,
      });
    } catch {
      setState('idle');
      onError('Voice recognition shuru nahi ho paya.');
    }
  }, [language, onError]);

  const stop = useCallback(() => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      setState('idle');
    }
  }, []);

  const abort = useCallback(() => {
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
