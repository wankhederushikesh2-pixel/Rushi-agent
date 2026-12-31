import Constants from 'expo-constants';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { clearHistory } from '@/agent/history';
import { Screen } from '@/components/screen';
import { Button, Card, ConfirmDialog } from '@/components/ui';
import { spacing, useColors } from '@/constants/theme';
import { usePersistentState } from '@/hooks/use-persistent-state';

const LANGUAGES = [
  { code: 'hi-IN', label: 'हिंदी (Hindi)' },
  { code: 'en-IN', label: 'English (India)' },
];

export default function SettingsScreen() {
  const colors = useColors();
  const [language, setLanguage] = usePersistentState('voice-language', 'hi-IN');
  const [confirmClear, setConfirmClear] = useState(false);
  const [cleared, setCleared] = useState(false);

  return (
    <Screen>
      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Voice language</Text>
        <Text style={[styles.body, { color: colors.muted }]}>
          Mic isi bhasha mein sunega. Command Hindi, Hinglish ya English mein boli ja sakti hai.
        </Text>
        <View style={styles.row}>
          {LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <View key={lang.code} style={styles.flex}>
                <Button
                  title={lang.label}
                  variant={active ? 'primary' : 'secondary'}
                  onPress={() => setLanguage(lang.code)}
                />
              </View>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>History</Text>
        <Text style={[styles.body, { color: colors.muted }]}>
          Recent commands sirf is phone par save hote hain.
        </Text>
        <Button
          title={cleared ? 'History saaf ho gayi' : 'History saaf kijiye'}
          variant="secondary"
          icon="trash-outline"
          onPress={() => setConfirmClear(true)}
        />
      </Card>

      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Permissions</Text>
        <Text style={[styles.body, { color: colors.muted }]}>
          Microphone, contacts, notifications aur SMS ki permission app pehli baar use karte waqt
          maangta hai. Koi bhi permission na dene par baaki commands phir bhi chalte hain.
        </Text>
      </Card>

      <Text style={[styles.version, { color: colors.muted }]}>
        Version {Constants.expoConfig?.version ?? '1.0.0'}
      </Text>

      <ConfirmDialog
        visible={confirmClear}
        title="History saaf karni hai?"
        message="Saare recent commands delete ho jayenge."
        confirmTitle="Haan, saaf karo"
        cancelTitle="Nahi"
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false);
          clearHistory()
            .then(() => setCleared(true))
            .catch(() => setCleared(false));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  version: { fontSize: 14, textAlign: 'center' },
});
