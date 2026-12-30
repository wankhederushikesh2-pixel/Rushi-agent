import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Card } from '@/components/ui';
import { spacing, useColors } from '@/constants/theme';

const EXAMPLES: { title: string; items: string[] }[] = [
  {
    title: 'Call aur message',
    items: [
      'Ramesh ko call karo',
      'Call 9876543210',
      'Ramesh ko message bhejo ki main aa raha hoon',
      'Ramesh ko WhatsApp par bolo kal milte hain',
    ],
  },
  {
    title: 'Apps aur settings',
    items: [
      'WhatsApp kholo',
      'YouTube open karo',
      'Wi-Fi settings kholo',
      'Bluetooth settings kholo',
      'Brightness settings kholo',
      'Battery saver settings kholo',
    ],
  },
  {
    title: 'Reminder aur alarm',
    items: [
      '10 minute baad dawai yaad dilana',
      '7 baje alarm lagao',
      'Remind me in 30 minutes to call the doctor',
    ],
  },
  {
    title: 'Search aur sawal',
    items: [
      'Search karo weather in Pune',
      'Google karo best hospital near me',
      'Time kya hai',
      'Battery kitni hai',
    ],
  },
];

export default function HelpScreen() {
  const colors = useColors();
  return (
    <Screen>
      <Text style={[styles.intro, { color: colors.muted }]}>
        Hindi, Hinglish aur English — teeno mein command chalti hai. Jo command samajh na aaye,
        wo Google search ban jati hai.
      </Text>
      {EXAMPLES.map((group) => (
        <Card key={group.title}>
          <Text style={[styles.title, { color: colors.text }]}>{group.title}</Text>
          {group.items.map((item) => (
            <View key={item} style={styles.row}>
              <Text style={[styles.bullet, { color: colors.primary }]}>•</Text>
              <Text style={[styles.item, { color: colors.muted }]}>{item}</Text>
            </View>
          ))}
        </Card>
      ))}
      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Zaroori baat</Text>
        <Text style={[styles.item, { color: colors.muted }]}>
          Call aur message se pehle app confirm poochta hai. Android kuch settings (Wi-Fi,
          Bluetooth) ko app se seedha on/off nahi karne deta — app sahi settings screen khol deta
          hai, wahan se aap toggle kar sakte hain.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 21 },
  title: { fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', gap: spacing.sm },
  bullet: { fontSize: 15 },
  item: { fontSize: 15, lineHeight: 21, flex: 1 },
});
