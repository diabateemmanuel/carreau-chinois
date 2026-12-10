// Moteur du Carreau chinois, indépendant de l'interface (cahier des charges §11, phase 3).
//
// Règles du morpion classique :
// 1. Grille de 9 cases. Le joueur 1 joue les X, le joueur 2 les O.
// 2. Chacun pose son symbole à son tour dans une case libre.
// 3. Le premier qui aligne 3 symboles (ligne, colonne ou diagonale) gagne.
// 4. Si les 9 cases sont remplies sans alignement : match nul.
// (Le code d'une phase de déplacement est gardé, désactivé par RULES.movementPhase.)
import { NEIGHBORS, POINTS, WIN_LINES, type Point } from './board';

export type Player = 1 | 2;
export type Cell = Player | null;

export const RULES = {
  /** Au morpion, on pose jusqu'à remplir la grille (5 X et 4 O au maximum). */
  piecesPerPlayer: 5,
  /** Phase de déplacement après la pose. Désactivée : la partie s'arrête quand les 6 pions sont posés. */
  movementPhase: false,
  /** Interdire le centre pour le tout premier pion posé. Désactivé (pas dans les règles). */
  noCenterOnFirstPlacement: false,
  /** Si true, le joueur bloqué perd. Si false (règle choisie) : match nul 0-0, on passe à la partie suivante. */
  blockedPlayerLoses: false,
  /** Une position qui revient = la partie tourne en rond : match nul. */
  repetitionsForDraw: 2,
  /** Nombre maximum de déplacements avant match nul. */
  maxMovesBeforeDraw: 30,
};

export type Move =
  | { type: 'place'; to: Point }
  | { type: 'move'; from: Point; to: Point };

export type Status = 'playing' | 'won' | 'draw';

export type GameState = {
  board: Cell[];              // 9 cases
  turn: Player;
  placed: Record<Player, number>;
  phase: 'placement' | 'movement';
  status: Status;
  winner: Player | null;
  winLine: Point[] | null;
  reason: 'alignment' | 'full' | 'blocked' | 'repetition' | 'max-moves' | 'agreed' | null;
  moveCount: number;          // déplacements joués (phase 2)
  history: Record<string, number>; // positions vues -> nombre de fois
};

export const other = (p: Player): Player => (p === 1 ? 2 : 1);

const key = (s: Pick<GameState, 'board' | 'turn'>) =>
  s.board.map((c) => c ?? 0).join('') + ':' + s.turn;

export function newGame(first: Player = 1): GameState {
  return {
    board: Array(9).fill(null),
    turn: first,
    placed: { 1: 0, 2: 0 },
    phase: 'placement',
    status: 'playing',
    winner: null,
    winLine: null,
    reason: null,
    moveCount: 0,
    history: {},
  };
}

/** Tous les coups autorisés pour le joueur dont c'est le tour. */
export function legalMoves(s: GameState): Move[] {
  if (s.status !== 'playing') return [];
  if (s.phase === 'placement') {
    const firstOfGame = s.placed[1] + s.placed[2] === 0;
    return POINTS.filter((p) => s.board[p] === null)
      .filter((p) => !(firstOfGame && RULES.noCenterOnFirstPlacement && p === 4))
      .map((to) => ({ type: 'place', to }));
  }
  const moves: Move[] = [];
  for (const from of POINTS) {
    if (s.board[from] !== s.turn) continue;
    for (const to of NEIGHBORS[from]) {
      if (s.board[to] === null) moves.push({ type: 'move', from, to });
    }
  }
  return moves;
}

/** Destinations possibles pour un pion donné (pour l'affichage). */
export function targetsFrom(s: GameState, from: Point): Point[] {
  return legalMoves(s)
    .filter((m): m is Extract<Move, { type: 'move' }> => m.type === 'move' && m.from === from)
    .map((m) => m.to);
}

export function isLegal(s: GameState, m: Move): boolean {
  return legalMoves(s).some((x) =>
    x.type === m.type && x.to === m.to && (x.type === 'place' || (m.type === 'move' && x.from === m.from)),
  );
}

function findLine(board: Cell[], p: Player): Point[] | null {
  const line = WIN_LINES.find((l) => l.every((i) => board[i] === p));
  return line ? [...line] : null;
}

/** Applique un coup et renvoie le nouvel état (l'état d'origine n'est pas modifié). */
export function applyMove(s: GameState, m: Move): GameState {
  if (!isLegal(s, m)) throw new Error('Coup interdit');

  const board = [...s.board];
  const placed = { ...s.placed };
  let moveCount = s.moveCount;

  if (m.type === 'place') {
    board[m.to] = s.turn;
    placed[s.turn] += 1;
  } else {
    board[m.from] = null;
    board[m.to] = s.turn;
    moveCount += 1;
  }

  const phase =
    placed[1] >= RULES.piecesPerPlayer && placed[2] >= RULES.piecesPerPlayer ? 'movement' : 'placement';

  let next: GameState = { ...s, board, placed, phase, moveCount, turn: other(s.turn), history: { ...s.history } };

  // 1. Alignement
  const line = findLine(board, s.turn);
  if (line) return { ...next, status: 'won', winner: s.turn, winLine: line, reason: 'alignment' };

  // Grille pleine sans alignement : match nul.
  if (board.every((c) => c !== null)) return { ...next, status: 'draw', reason: 'full' };
  if (phase === 'movement' && !RULES.movementPhase) return { ...next, status: 'draw', reason: 'full' };

  // 2. Répétition (phase de déplacement seulement)
  if (phase === 'movement') {
    const k = key(next);
    next.history[k] = (next.history[k] ?? 0) + 1;
    if (next.history[k] >= RULES.repetitionsForDraw) return { ...next, status: 'draw', reason: 'repetition' };
    if (moveCount >= RULES.maxMovesBeforeDraw) return { ...next, status: 'draw', reason: 'max-moves' };
  }

  // 3. Blocage : le joueur suivant ne peut plus bouger
  if (legalMoves(next).length === 0) {
    return RULES.blockedPlayerLoses
      ? { ...next, status: 'won', winner: s.turn, reason: 'blocked' }
      : { ...next, status: 'draw', reason: 'blocked' };
  }

  return next;
}

export function loserOf(s: GameState): Player | null {
  return s.status === 'won' && s.winner ? other(s.winner) : null;
}

/** Match nul accepté par les deux joueurs. */
export function agreeDraw(s: GameState): GameState {
  if (s.status !== 'playing') return s;
  return { ...s, status: 'draw', reason: 'agreed' };
}
