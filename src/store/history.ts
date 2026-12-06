// Historique des matchs joués sur cet appareil.
import { useEffect, useState } from 'react';
import { loadList, save } from './storage';

export type MatchRecord = {
  id: string;
  date: number;          // horodatage
  mode: 'local' | 'ai' | 'online';
  level?: string;        // niveau de l'ordinateur
  name1: string;
  name2: string;
  wins1: number;
  wins2: number;
  draws: number;
  games: number;
};

const KEY = 'cc.history.v1';
const MAX = 100;

let list: MatchRecord[] = [];
let loaded = false;
const listeners = new Set<(l: MatchRecord[]) => void>();
const emit = () => listeners.forEach((l) => l(list));

// Ignore toute entrée abîmée ou modifiée à la main dans le stockage du navigateur.
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000 ? v : null);
const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 20) : null);
function valid(x: any): MatchRecord | null {
  if (!x || typeof x !== 'object') return null;
  const r = {
    id: str(x.id), date: typeof x.date === 'number' && Number.isFinite(x.date) ? x.date : null,
    mode: x.mode === 'ai' || x.mode === 'local' || x.mode === 'online' ? x.mode : null,
    level: x.level == null ? undefined : str(x.level) ?? undefined,
    name1: str(x.name1), name2: str(x.name2),
    wins1: n(x.wins1), wins2: n(x.wins2), draws: n(x.draws), games: n(x.games),
  };
  if (!r.id || typeof r.date !== 'number' || !r.mode || r.name1 === null || r.name2 === null ||
      r.wins1 === null || r.wins2 === null || r.draws === null || r.games === null) return null;
  return r as MatchRecord;
}

export async function loadHistory() {
  const raw = await loadList<unknown>(KEY);
  list = raw.map(valid).filter((x): x is MatchRecord => x !== null).slice(0, MAX);
  loaded = true;
  emit();
}

export function addMatch(m: Omit<MatchRecord, 'id' | 'date'>) {
  const rec: MatchRecord = { ...m, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: Date.now() };
  list = [rec, ...list].slice(0, MAX);
  emit();
  save(KEY, list);
}

export function clearHistory() {
  list = [];
  emit();
  save(KEY, list);
}

export function useHistory(): { list: MatchRecord[]; loaded: boolean } {
  const [l, setL] = useState(list);
  useEffect(() => {
    listeners.add(setL);
    setL(list);
    return () => { listeners.delete(setL); };
  }, []);
  return { list: l, loaded };
}
