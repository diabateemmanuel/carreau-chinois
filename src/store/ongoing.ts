// Match en cours, gardé sur l'appareil pour pouvoir le reprendre plus tard
// (après avoir quitté l'écran, fermé l'onglet ou l'appli).
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newGame, type GameState, type Player } from '../engine/game';
import type { Level } from '../engine/ai';

export type Outcome = Player | 'N';

export type Ongoing = {
  mode: 'local' | 'ai' | 'online';
  level?: Level;          // contre l'ordi
  code?: string;          // en ligne : code de la salle
  names: { 1: string; 2: string };
  results: Outcome[];     // parties déjà jouées du match (local / ordi)
  state?: GameState;      // partie en cours (local / ordi)
  first?: Player;         // qui a commencé la partie en cours
  round?: number;
  savedAt: number;
};

const KEY = 'carreau.ongoing.v1';
const LEVELS = ['facile', 'moyen', 'difficile'];
const MAX_AGE = 30 * 24 * 3600 * 1000; // une partie abandonnée depuis 30 jours est oubliée

let current: Ongoing | null = null;
let loaded = false;
const listeners = new Set<(o: Ongoing | null) => void>();
const emit = () => listeners.forEach((l) => l(current));

const cell = (c: unknown) => (c === 1 || c === 2 ? c : null);
const player = (p: unknown): Player => (p === 2 ? 2 : 1);
const name = (n: unknown, d: string) => (typeof n === 'string' && n.trim() ? n.slice(0, 16) : d);

/** Relit une sauvegarde en se méfiant de son contenu (elle a pu être modifiée à la main). */
function sanitize(raw: any): Ongoing | null {
  if (!raw || typeof raw !== 'object') return null;
  const mode = raw.mode;
  if (mode !== 'local' && mode !== 'ai' && mode !== 'online') return null;
  if (typeof raw.savedAt !== 'number' || Date.now() - raw.savedAt > MAX_AGE) return null;
  const o: Ongoing = {
    mode,
    names: { 1: name(raw.names?.[1], 'Joueur X'), 2: name(raw.names?.[2], 'Joueur O') },
    results: Array.isArray(raw.results)
      ? raw.results.slice(0, 10).map((r: unknown) => (r === 1 || r === 2 ? r : 'N'))
      : [],
    savedAt: raw.savedAt,
  };
  if (mode === 'ai') {
    if (!LEVELS.includes(raw.level)) return null;
    o.level = raw.level;
  }
  if (mode === 'online') {
    if (typeof raw.code !== 'string' || !/^[A-Z2-9]{6}$/.test(raw.code)) return null;
    o.code = raw.code;
    return o;
  }
  // Partie locale : on reconstruit un état propre à partir de la grille.
  const s = raw.state;
  if (s && Array.isArray(s.board) && s.board.length === 9) {
    const board = s.board.map(cell);
    const first = player(raw.first);
    const n1 = board.filter((c: unknown) => c === 1).length;
    const n2 = board.filter((c: unknown) => c === 2).length;
    const base = newGame(first);
    o.state = {
      ...base,
      board,
      placed: { 1: n1, 2: n2 },
      turn: n1 + n2 === 0 ? first : player(s.turn),
    };
    o.first = first;
  }
  o.round = Number.isInteger(raw.round) && raw.round > 0 ? raw.round : 1;
  return o;
}

export async function loadOngoing(): Promise<Ongoing | null> {
  if (loaded) return current;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    current = raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    current = null;
  }
  loaded = true;
  emit();
  return current;
}

export function saveOngoing(o: Omit<Ongoing, 'savedAt'>) {
  current = { ...o, savedAt: Date.now() };
  loaded = true;
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
}

export function clearOngoing() {
  current = null;
  loaded = true;
  emit();
  AsyncStorage.removeItem(KEY).catch(() => {});
}

export function getOngoing() {
  return current;
}

export function useOngoing() {
  const [o, setO] = useState<Ongoing | null>(current);
  useEffect(() => {
    listeners.add(setO);
    loadOngoing().then(setO);
    return () => { listeners.delete(setO); };
  }, []);
  return o;
}

/** Libellé court : « Contre l'ordi (moyen) », « Partie à deux », « En ligne, salle ABC234 ». */
export function ongoingLabel(o: Ongoing) {
  if (o.mode === 'ai') return `Contre l’ordi (${o.level})`;
  if (o.mode === 'online') return `En ligne, salle ${o.code}`;
  return 'Partie à deux';
}
