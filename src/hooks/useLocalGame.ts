// Partie sur cet appareil : 2 joueurs, ou 1 joueur contre l'ordinateur (pions bois).
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  agreeDraw, applyMove, isLegal, newGame, targetsFrom, other,
  type GameState, type Move, type Player,
} from '../engine/game';
import { chooseMove, type Level } from '../engine/ai';
import type { Point } from '../engine/board';
import { tap, success, warning } from '../utils/haptics';

export type PieceIds = (number | null)[];
export type LastMove = { from: Point | null; to: Point } | null;

type Snapshot = { state: GameState; ids: PieceIds; last: LastMove };

export function useLocalGame(opts: { ai?: Level | null; active?: boolean } = {}) {
  const aiLevel = opts.ai ?? null;
  const AI: Player = 2;

  const [first, setFirst] = useState<Player>(1);
  const [state, setState] = useState<GameState>(() => newGame(1));
  const [ids, setIds] = useState<PieceIds>(() => Array(9).fill(null));
  const [last, setLast] = useState<LastMove>(null);
  const [selected, setSelected] = useState<Point | null>(null);
  const [hint, setHint] = useState<Point | null>(null);
  const [thinking, setThinking] = useState(false);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const nextId = useRef(1);

  const targets = selected !== null ? targetsFrom(state, selected) : [];

  /** Joue un coup (humain ou ordinateur). Garde l'identité des pions pour l'animation. */
  const play = useCallback((s: GameState, curIds: PieceIds, curLast: LastMove, m: Move) => {
    if (!isLegal(s, m)) return;
    const n = applyMove(s, m);
    const v = [...curIds];
    if (m.type === 'place') v[m.to] = nextId.current++;
    else { v[m.to] = v[m.from]; v[m.from] = null; }

    setUndoStack((st) => [...st, { state: s, ids: curIds, last: curLast }].slice(-40));
    setIds(v);
    setState(n);
    setLast({ from: m.type === 'move' ? m.from : null, to: m.to });
    setSelected(null);
    setHint(null);
    if (n.status === 'won') success();
    else if (n.status === 'draw') warning();
    else tap();
  }, []);

  const humanTurn = !aiLevel || state.turn !== AI;

  const press = useCallback(
    (p: Point) => {
      if (state.status !== 'playing' || !humanTurn || thinking) return;

      if (state.phase === 'placement') {
        play(state, ids, last, { type: 'place', to: p });
        return;
      }
      if (state.board[p] === state.turn) {
        if (targetsFrom(state, p).length === 0) return; // pion coincé : pas de sélection
        tap();
        setHint(null);
        setSelected(selected === p ? null : p);
        return;
      }
      if (selected !== null) play(state, ids, last, { type: 'move', from: selected, to: p });
    },
    [state, ids, last, selected, humanTurn, thinking, play],
  );

  // Tour de l'ordinateur : petite pause pour qu'on voie le coup arriver.
  useEffect(() => {
    if (!aiLevel || opts.active === false || state.status !== 'playing' || state.turn !== AI) return;
    setThinking(true);
    const t = setTimeout(() => {
      play(state, ids, last, chooseMove(state, aiLevel));
      setThinking(false);
    }, 380);
    return () => { clearTimeout(t); setThinking(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, aiLevel, opts.active, play]);

  /** Annule le dernier coup (contre l'ordi : ton coup et sa réponse). */
  const undo = useCallback(() => {
    if (state.status !== 'playing' || thinking) return;
    let st = [...undoStack];
    let snap = st.pop();
    // Contre l'ordi, on revient jusqu'à ton tour.
    while (aiLevel && snap && snap.state.turn === AI && st.length) snap = st.pop();
    if (!snap || (aiLevel && snap.state.turn === AI)) return;
    setUndoStack(st);
    setState(snap.state);
    setIds(snap.ids);
    setLast(snap.last);
    setSelected(null);
    setHint(null);
    tap();
  }, [state.status, thinking, undoStack, aiLevel]);

  const canUndo =
    state.status === 'playing' && !thinking &&
    (aiLevel ? undoStack.some((u) => u.state.turn !== AI) : undoStack.length > 0);

  /** Indice : le meilleur coup selon l'ordinateur (niveau difficile). */
  const showHint = useCallback(() => {
    if (state.status !== 'playing' || !humanTurn) return;
    const m = chooseMove(state, 'difficile');
    if (m.type === 'move') setSelected(m.from);
    else setSelected(null);
    setHint(m.to);
    tap();
  }, [state, humanTurn]);

  const clear = (f: Player) => {
    setFirst(f);
    setState(newGame(f));
    setIds(Array(9).fill(null));
    setLast(null);
    setSelected(null);
    setHint(null);
    setUndoStack([]);
  };

  /** Reprend une partie sauvegardée (les symboles déjà posés réapparaissent tels quels). */
  const restore = useCallback((s: GameState, f: Player) => {
    setFirst(f);
    setState(s);
    setIds(s.board.map((c) => (c ? nextId.current++ : null)));
    setLast(null);
    setSelected(null);
    setHint(null);
    setUndoStack([]);
  }, []);

  /** Partie suivante : celui qui n'a pas commencé commence. */
  const rematch = useCallback(() => clear(other(first)), [first]);

  const draw = useCallback(() => {
    setState((s) => agreeDraw(s));
    setSelected(null);
    setHint(null);
    warning();
  }, []);

  return {
    state, ids, last, selected, targets, hint, thinking, humanTurn,
    press, rematch, draw, undo, canUndo, showHint, restore, first,
  };
}
