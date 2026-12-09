import { ScrollView, View } from 'react-native';

import { Character, type Expression } from '@/characters/Character';
import { Txt } from '@/components/ui';
import type { PersonalityId } from '@/personality/types';
import { useSettings } from '@/state/settings';

const people: PersonalityId[] = ['tsundere', 'kuudere', 'deredere'];
const faces: Expression[] = ['neutral', 'happy', 'flustered', 'worried', 'proud'];

/** Dev-only sheet of every character and expression, for checking the art. */
export default function ArtPreview() {
  const { theme } = useSettings();
  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={{ padding: 12, gap: 12 }}>
      {people.map((p) => (
        <View key={p} style={{ gap: 4 }}>
          <Txt weight="heavy">{p}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {faces.map((f) => (
              <View key={f} style={{ backgroundColor: theme.colors.panel, alignItems: 'center' }}>
                <Character personality={p} expression={f} size={260} />
                <Txt muted style={{ fontSize: 11 }}>{f}</Txt>
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
