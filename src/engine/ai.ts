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

// Valeur exacte d'une position pour le joueur qui doit jouer : 1 gagne, 0 nul, -1 perd.
// Le morpion n'a que quelques milliers de positions : on les mémorise, c'est instantané.
const solved = new Map<string, number>();
function solve(s: GameState): number {
  if (s.status === 'won') return s.winner === s.turn ? 1 : -1;
  if (s.status === 'draw') return 0;
  const key = s.board.map((c) => c ?? 0).join('') + s.turn;
  const known = solved.get(key);
  if (known !== undefined) return known;
  let best = -1;
  for (const m of legalMoves(s)) {
    const v = -solve(applyMove(s, m));
    if (v > best) best = v;
    if (best === 1) break;
  }
  solved.set(key, best);
  return best;
}

export type MoveAdvice = {
  win: Point[];     // gagne tout de suite
  block: Point[];   // à prendre pour ne pas perdre au coup suivant
  best: Point[];    // coups conseillés
  kind: 'forced' | 'trap' | 'safe' | null; // forced : victoire assurée ; trap : pièges ; safe : évite de perdre
};

/** Conseils pour le joueur dont c'est le tour (mode coach). */
export function analyzeMoves(s: GameState): MoveAdvice {
  const none: MoveAdvice = { win: [], block: [], best: [], kind: null };
  if (s.status !== 'playing') return none;
  const me = s.turn;
  const opp: Player = me === 1 ? 2 : 1;
  const moves = legalMoves(s);
  const win = moves.filter((m) => {
    const n = applyMove(s, m);
    return n.status === 'won' && n.winner === me;
  }).map((m) => m.to);
  if (win.length) return { ...none, win };

  const block = WIN_LINES.flatMap((line) => {
    const theirs = line.filter((i) => s.board[i] === opp).length;
    const empty = line.filter((i) => s.board[i] === null);
    return theirs === 2 && empty.length === 1 ? empty : [];
  }).filter((p, i, a) => a.indexOf(p) === i) as Point[];

  const scored = moves.map((m) => {
    const after = applyMove(s, m);
    const value = -solve(after);
    // Pièges : nombre de réponses de l'adversaire qui le font perdre à coup sûr.
    let traps = 0;
    if (value === 0 && after.status === 'playing') {
      for (const r of legalMoves(after)) if (solve(applyMove(after, r)) === 1) traps++;
    }
    return { to: m.to, value, traps };
  });

  const forced = scored.filter((x) => x.value === 1).map((x) => x.to);
  if (forced.length) return { ...none, block, best: forced, kind: 'forced' };

  const safe = scored.filter((x) => x.value === 0);
  const maxTraps = Math.max(0, ...safe.map((x) => x.traps));
  if (maxTraps > 0) {
    return { ...none, block, best: safe.filter((x) => x.traps === maxTraps).map((x) => x.to), kind: 'trap' };
  }
  // Pas de piège possible : on montre les coups qui évitent de perdre, s'il y en a de mauvais.
  if (safe.length && safe.length < scored.length) return { ...none, block, best: safe.map((x) => x.to), kind: 'safe' };
  return { ...none, block };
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
