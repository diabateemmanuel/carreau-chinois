// Comment jouer : les règles en 3 étapes, avec un petit plateau pour chacune.
import { View, Text, StyleSheet } from 'react-native';
import { goHome } from '../src/utils/nav';
import { Screen } from '../src/components/Screen';
import { Board } from '../src/components/Board';
import { Btn } from '../src/components/Btn';
import type { Cell } from '../src/engine/game';
import type { Point } from '../src/engine/board';
import { radius, fonts, makeStyles } from '../src/constants/theme';

const B = (s: string): Cell[] => s.split('').map((c) => (c === 'N' ? 1 : c === 'B' ? 2 : null));
const IDS = Array.from({ length: 9 }, (_, i) => i + 1);

const STEPS: {
  title: string;
  text: string;
  board: Cell[];
  win?: Point[];
}[] = [
  {
    title: 'Chacun son tour',
    text: 'Le joueur X et le joueur O placent leur symbole à tour de rôle dans une case libre de la grille.',
    board: B('N...B..N.'),
  },
  {
    title: 'Trois alignés, c’est gagné',
    text: 'Le premier qui aligne trois symboles sur une ligne, une colonne ou une diagonale gagne la partie.',
    board: B('NBNBN.N.B'),
    win: [2, 4, 6],
  },
  {
    title: 'Grille pleine, match nul',
    text: 'Si les 9 cases sont remplies sans qu’aucun alignement ne soit fait, la partie est nulle.',
    board: B('NBNNBBBNN'),
  },
];

export default function Rules() {
  const s = useS();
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
              targets={[]}
              winLine={st.win ?? null}
              disabled
              onPressPoint={() => {}}
            />
          </View>
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.title}>Astuce</Text>
        <Text style={s.text}>Si tu commences, joue dans un coin. Si l’autre ne répond pas au centre, tu peux souvent préparer deux alignements à la fois : il ne pourra en bloquer qu’un.</Text>
      </View>

      <View style={s.card}>
        <Text style={s.title}>Un match</Text>
        <Text style={s.text}>10 parties. On compte les victoires, les nuls et les défaites. Celui qui a le plus de victoires remporte le match.</Text>
      </View>

      <Btn title="Jouer" onPress={goHome} style={{ marginTop: 8 }} />
    </Screen>
  );
}

const useS = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    padding: 16, marginBottom: 12,
  },
  title: { fontSize: 18, fontFamily: fonts.heavy, color: colors.text },
  text: { fontFamily: fonts.regular, fontSize: 15, color: colors.text, marginTop: 4, lineHeight: 21 },
  board: { height: 220, marginTop: 12 },
}));
