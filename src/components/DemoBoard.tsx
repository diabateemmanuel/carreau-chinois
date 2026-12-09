// Plateau de démonstration de l'accueil : l'ordi joue contre lui-même, en boucle.
// C'est l'élément fort de la page : on voit le jeu avant même de lire les règles.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Board } from './Board';
import { applyMove, newGame, type GameState, type Player } from '../engine/game';
import { chooseMove } from '../engine/ai';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { Point } from '../engine/board';

// Position fixe affichée si l'utilisateur a demandé moins d'animations.
const STILL: GameState = (() => {
  let s = newGame(1);
  for (const p of [4, 0, 2, 6, 1] as Point[]) s = applyMove(s, { type: 'place', to: p });
  return s;
})();

export function DemoBoard({ size }: { size: number }) {
  const reduced = useReducedMotion();
  const [state, setState] = useState<GameState>(() => (reduced ? STILL : newGame(1)));
  const [ids, setIds] = useState<(number | null)[]>(() => Array(9).fill(null));
  const [last, setLast] = useState<{ from: Point | null; to: Point } | null>(null);
  const nextId = useRef(1);
  const first = useRef<Player>(1);

  useEffect(() => {
    if (reduced) {
      setState(STILL);
      setIds(STILL.board.map((c, i) => (c ? 100 + i : null)));
      return;
    }
    let t: any;
    if (state.status === 'playing') {
      t = setTimeout(() => {
        // Un joueur "moyen" et un "facile" : parties variées, pas toujours nulles.
        const m = chooseMove(state, state.turn === 1 ? 'moyen' : 'facile');
        const n = applyMove(state, m);
        setIds((v) => { const c = [...v]; c[m.to] = nextId.current++; return c; });
        setLast({ from: null, to: m.to });
        setState(n);
      }, state.placed[1] + state.placed[2] === 0 ? 700 : 950);
    } else {
      // Fin : on laisse voir le résultat, puis on recommence.
      t = setTimeout(() => {
        first.current = first.current === 1 ? 2 : 1;
        setIds(Array(9).fill(null));
        setLast(null);
        setState(newGame(first.current));
      }, 2200);
    }
    return () => clearTimeout(t);
  }, [state, reduced]);

  return (
    <View style={{ width: size, height: size }} accessibilityLabel="Démonstration : une partie se joue toute seule" accessible>
      <Board
        board={state.board}
        ids={ids}
        selected={null}
        targets={[]}
        winLine={state.winLine}
        last={last}
        disabled
        onPressPoint={() => {}}
      />
    </View>
  );
}
