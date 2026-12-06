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
  win?: Point[];
}[] = [
  {
    title: '1. On pose',
    text: 'Chaque joueur possède 3 pions. On les pose chacun son tour sur un point libre du plateau.',
    board: B('N...B..N.'),
    targets: [1, 2, 3, 5, 6, 8],
  },
  {
    title: '2. On aligne',
    text: 'Le premier qui aligne ses 3 pions sur une ligne, une colonne ou une diagonale gagne immédiatement.',
    board: B('B.NBN.N..'),
    win: [2, 4, 6],
  },
  {
    title: '3. Sinon, match nul',
    text: 'Si les 6 pions sont posés et que personne n’a aligné les siens, c’est match nul. On ne déplace jamais les pions.',
    board: B('NBN.B.BN.'),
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
              selected={null}
              targets={st.targets ?? []}
              winLine={st.win ?? null}
              disabled
              onPressPoint={() => {}}
            />
          </View>
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.title}>Un match</Text>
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
