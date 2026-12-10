// Adversaire ordinateur.
// facile : joue surtout au hasard, prend parfois une victoire évidente.
// moyen  : voit 2 coups à l'avance, se trompe de temps en temps.
// difficile : calcule la partie jusqu'au bout (négamax + élagage alpha-bêta) : il ne perd jamais.
import { applyMove, legalMoves, type GameState, type Move, type Player } from './game';
import { WIN_LINES, type Point } from './board';

export type Level = 'facile' | 'moyen' | 'difficile';

const WIN = 1000;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Évaluation rapide : lignes encore jouables pour chaque joueur. */
function evaluate(s: GameState, me: Player): number {
  let score = 0;
  for (const line of WIN_LINES) {
    const mine = line.filter((i) => s.board[i] === me).length;
    const theirs = line.filter((i) => s.board[i] !== null && s.board[i] !== me).length;
    if (theirs === 0) score += mine * mine;
    if (mine === 0) score -= theirs * theirs;
  }
  if (s.board[4] === me) score += 2;
  else if (s.board[4] !== null) score -= 2;
  return score;
}

function negamax(s: GameState, depth: number, alpha: number, beta: number, me: Player): number {
  if (s.status === 'won') return s.winner === me ? WIN + depth : -(WIN + depth);
  if (s.status === 'draw') return 0;
  if (depth === 0) return evaluate(s, me);

  const opp: Player = me === 1 ? 2 : 1;
  let best = -Infinity;
  for (const m of legalMoves(s)) {
    const v = -negamax(applyMove(s, m), depth - 1, -beta, -alpha, opp);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

function bestMoves(s: GameState, depth: number): Move[] {
  const me = s.turn;
  const opp: Player = me === 1 ? 2 : 1;
  let best = -Infinity;
  let moves: Move[] = [];
  for (const m of legalMoves(s)) {
    const v = -negamax(applyMove(s, m), depth - 1, -Infinity, Infinity, opp);
    if (v > best) { best = v; moves = [m]; }
    else if (v === best) moves.push(m);
  }
  return moves;
}

function winningMove(s: GameState): Move | null {
  return legalMoves(s).find((m) => {
    const n = applyMove(s, m);
    return n.status === 'won' && n.winner === s.turn;
  }) ?? null;
}

/**
 * Analyse pour le joueur dont c'est le tour :
 * win   = cases qui gagnent tout de suite,
 * block = cases à prendre pour empêcher l'adversaire de gagner au coup suivant,
 * best  = meilleurs coups d'après le calcul complet (mènent à la victoire si elle est possible).
 */
export function analyzeMoves(s: GameState): { win: Point[]; block: Point[]; best: Point[]; canForceWin: boolean } {
  if (s.status !== 'playing') return { win: [], block: [], best: [], canForceWin: false };
  const me = s.turn;
  const opp: Player = me === 1 ? 2 : 1;
  const win = legalMoves(s).filter((m) => {
    const n = applyMove(s, m);
    return n.status === 'won' && n.winner === me;
  }).map((m) => m.to);
  const block = win.length ? [] : WIN_LINES.flatMap((line) => {
    const theirs = line.filter((i) => s.board[i] === opp).length;
    const empty = line.filter((i) => s.board[i] === null);
    return theirs === 2 && empty.length === 1 ? empty : [];
  }).filter((p, i, a) => a.indexOf(p) === i) as Point[];
  // Valeur exacte de la position pour savoir si la victoire est forcée.
  let bestVal = -Infinity;
  let best: Point[] = [];
  for (const m of legalMoves(s)) {
    const v = -negamax(applyMove(s, m), 8, -Infinity, Infinity, opp);
    if (v > bestVal) { bestVal = v; best = [m.to]; }
    else if (v === bestVal) best.push(m.to);
  }
  return { win, block, best, canForceWin: bestVal > 0 };
}

/** Choisit le coup de l'ordinateur pour le joueur dont c'est le tour. */
export function chooseMove(s: GameState, level: Level): Move {
  const all = legalMoves(s);
  if (all.length === 0) throw new Error('Aucun coup');

  if (level === 'facile') {
    const w = winningMove(s);
    if (w && Math.random() < 0.5) return w;
    return pick(all);
  }
  if (level === 'moyen') {
    if (Math.random() < 0.2) return pick(all);
    return pick(bestMoves(s, 2));
  }
  return pick(bestMoves(s, 9));
}
