// Comment jouer : les règles en 3 étapes, avec un petit plateau pour chacune.
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { Board } from '../src/components/Board';
import { Btn } from '../src/components/Btn';
import type { Cell } from '../src/engine/game';
import type { Point } from '../src/engine/board';
import { colors, radius } from '../src/constants/theme';

const B = (s: string): Cell[] => s.split('').map((c) => (c === 'N' ? 1 : c === 'B' ? 2 : null));
const IDS = Array.from({ length: 9 }, (_, i) => i + 1);

const STEPS: {
  title: string;
  text: string;
  board: Cell[];
  targets?: Point[];
  selected?: Point;
  win?: Point[];
}[] = [
  {
    title: '1. On pose',
    text: 'Chacun pose ses 3 pions, un par un, sur un point libre. Le tout premier pion ne peut pas aller au centre.',
    board: B('N...B..N.'),
    targets: [1, 2, 3, 5, 6, 8],
  },
  {
    title: '2. On déplace',
    text: 'Une fois les 6 pions posés, on fait glisser un pion vers un point voisin libre, en suivant une ligne. On ne saute jamais.',
    board: B('NB.BN.NB.'),
    selected: 4,
    targets: [2, 5, 8],
  },
  {
    title: '3. On aligne',
    text: 'Trois pions sur une même ligne, colonne ou diagonale : la partie est gagnée.',
    board: B('B.NBN.NB.'),
    win: [2, 4, 6],
  },
];

export default function Rules() {
  return (
    <Screen center={false} maxWidth={560}>
      {STEPS.map((st) => (
        <View key={st.title} style={s.card}>
          <Text style={s.title}>{st.title}</Text>
          <Text style={s.text}>{st.text}</Text>
          <View style={s.board}>
            <Board
              board={st.board}
              ids={st.board.map((c, i) => (c ? IDS[i] : null))}
              selected={st.selected ?? null}
              targets={st.targets ?? []}
              winLine={st.win ?? null}
              disabled
              onPressPoint={() => {}}
            />
          </View>
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.title}>Match nul</Text>
        <Text style={s.text}>
          Si la partie tourne en rond, après 30 déplacements, ou si les deux joueurs l’acceptent : 0-0, et on passe à la suivante.
        </Text>
        <Text style={[s.title, { marginTop: 12 }]}>Un match</Text>
        <Text style={s.text}>10 parties. On compte les victoires, les nuls et les défaites. Celui qui a le plus de victoires remporte le match.</Text>
      </View>

      <Btn title="Jouer" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ marginTop: 8 }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    padding: 16, marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '900', color: colors.text },
  text: { fontSize: 15, color: colors.text, marginTop: 4, lineHeight: 21 },
  board: { height: 220, marginTop: 12 },
});
