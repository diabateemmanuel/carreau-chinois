// Jeu en ligne : salles, parties, coups et temps réel (Supabase).
// Toutes les règles sont revérifiées par le serveur (fonctions create_room, join_room, new_game, play_move).
import { supabase, ensureSession } from './supabase';
import { WIN_LINES, type Point } from '../engine/board';
import type { Cell, GameState, Player } from '../engine/game';

export type RoomRow = {
  id: string;
  room_code: string;
  host_id: string;
  guest_id: string | null;
  status: 'waiting' | 'playing' | 'finished';
};

export type GameRow = {
  id: string;
  room_id: string;
  current_turn: 1 | 2;
  board_state: { board: string; placed: [number, number]; moves: number; seen?: string[] };
  game_status: 'playing' | 'won' | 'draw';
  winner_id: string | null;
  updated_at: string;
};

export async function createRoom(): Promise<RoomRow> {
  await ensureSession();
  const { data: code, error } = await supabase.rpc('create_room');
  if (error) throw error;
  const { data, error: e2 } = await supabase.from('rooms').select('*').eq('room_code', code).single();
  if (e2) throw e2;
  return data as RoomRow;
}

/** Rejoint une salle (invité). Renvoie la salle. */
export async function joinRoom(code: string): Promise<RoomRow> {
  await ensureSession();
  const { data, error } = await supabase.rpc('join_room', { p_code: code });
  if (error) throw error;
  // Le serveur renvoie null pour tout code refusé (il ne dit pas si le code existe).
  if (!data) throw new Error('Code invalide ou salle indisponible.');
  return getRoomByCode(code);
}

export async function getRoomByCode(code: string): Promise<RoomRow> {
  const { data, error } = await supabase.from('rooms').select('*').eq('room_code', code.toUpperCase()).single();
  if (error) throw error;
  return data as RoomRow;
}

/** Toutes les parties de la salle, de la plus ancienne à la plus récente. */
export async function listGames(roomId: string): Promise<GameRow[]> {
  const { data, error } = await supabase
    .from('games').select('*').eq('room_id', roomId).order('updated_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as GameRow[];
}

export async function newGame(roomId: string): Promise<string> {
  const { data, error } = await supabase.rpc('new_game', { p_room: roomId });
  if (error) throw error;
  return data as string;
}

export async function playMove(gameId: string, from: Point | null, to: Point): Promise<void> {
  const { error } = await supabase.rpc('play_move', { p_game: gameId, p_from: from, p_to: to });
  if (error) throw error;
}

/**
 * Écoute en direct la salle et ses parties. Signale aussi la présence de l'adversaire.
 * Renvoie une fonction pour arrêter l'écoute.
 */
export function watchRoom(
  room: RoomRow,
  myId: string,
  on: {
    room?: (r: RoomRow) => void;
    game?: (g: GameRow) => void;
    presence?: (opponentOnline: boolean) => void;
    reconnected?: () => void;
    voice?: (msg: unknown) => void; // signaux du chat vocal (WebRTC)
  },
): (() => void) & { send: (msg: unknown) => void } {
  // Canal PRIVÉ : Supabase vérifie que l'on est bien un des 2 joueurs de la salle (voir 003_securite.sql).
  // Son nom doit rester exactement "room:<id>" (c'est ce que vérifie la règle de sécurité).
  const topic = `room:${room.id}`;
  let ch: any = null;
  let closed = false;

  const open = async () => {
    // Un ancien canal du même nom (écran quitté puis rouvert, reconnexion) est d'abord fermé
    // pour de bon : sinon Supabase renverrait l'ancien, déjà actif, et refuserait de le configurer.
    for (const old of supabase.getChannels()) {
      if (old.topic === `realtime:${topic}`) await supabase.removeChannel(old).catch(() => {});
    }
    await Promise.resolve(supabase.realtime.setAuth?.()).catch(() => {}); // jeton requis pour un canal privé
    if (closed) return;

    const c = supabase.channel(topic, {
      config: { private: true, presence: { key: myId }, broadcast: { self: false } },
    });
    c.on('postgres_changes', { event: '*', schema: 'public', table: 'games', filter: `room_id=eq.${room.id}` },
      (p: any) => { if (p.new && p.new.id) on.game?.(p.new as GameRow); });
    c.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${room.id}` },
      (p: any) => { if (p.new) on.room?.(p.new as RoomRow); });
    // Chat vocal : la mise en relation passe par ce canal privé, la voix elle-même va directement
    // d'un joueur à l'autre (pair à pair, chiffrée).
    c.on('broadcast', { event: 'voice' }, (m: any) => on.voice?.(m?.payload));
    c.on('presence', { event: 'sync' }, () => {
      const ids = Object.keys(c.presenceState());
      on.presence?.(ids.some((k) => k !== myId));
    });
    ch = c;
    c.subscribe(async (status: string) => {
      if (status === 'SUBSCRIBED') {
        await c.track({ at: Date.now() });
        on.reconnected?.(); // (re)connexion : on recharge l'état depuis le serveur
      }
    });
  };
  // Une erreur de temps réel ne bloque pas la partie : la relecture régulière prend le relais.
  open().catch(() => {});

  const stop = () => {
    closed = true;
    if (ch) supabase.removeChannel(ch).catch(() => {});
  };
  const send = (msg: unknown) => {
    if (closed || !ch) return;
    Promise.resolve(ch.send({ type: 'broadcast', event: 'voice', payload: msg })).catch(() => {});
  };
  return Object.assign(stop, { send });
}

/** Convertit une partie du serveur en état utilisable par le plateau. */
export function toGameState(g: GameRow, room: RoomRow): GameState {
  const bs = g.board_state;
  const board: Cell[] = bs.board.split('').map((c) => (c === '1' ? 1 : c === '2' ? 2 : null));
  const placed = { 1: bs.placed[0], 2: bs.placed[1] } as Record<Player, number>;
  const winner: Player | null =
    g.game_status === 'won' && g.winner_id ? (g.winner_id === room.host_id ? 1 : 2) : null;
  const winLine = winner ? (WIN_LINES.find((l) => l.every((i) => board[i] === winner)) ?? null) : null;
  return {
    board,
    turn: g.current_turn,
    placed,
    phase: 'placement', // morpion : on ne fait que placer des symboles
    status: g.game_status,
    winner,
    winLine: winLine ? [...winLine] : null,
    reason: g.game_status === 'won' ? 'alignment' : g.game_status === 'draw' ? 'full' : null,
    moveCount: bs.moves,
    history: {},
  };
}

// ---------------- Chat vocal : mise en relation par la base ----------------
// Fiable même si les canaux temps réel privés sont indisponibles :
// temps réel sur la table voice_signals (protégée par RLS) + lecture régulière de secours.

export async function sendVoice(roomId: string, payload: unknown): Promise<void> {
  const { error } = await supabase.rpc('send_voice', { p_room: roomId, p_payload: payload });
  if (error) throw error;
}

/**
 * Écoute les nouvelles lignes d'une table liée à la salle (signaux vocaux, réactions) :
 * temps réel + relecture régulière de secours, sans doublons, en ignorant ses propres envois.
 */
function watchInserts(table: string, roomId: string, myId: string, onRow: (row: any) => void) {
  let lastId = 0;
  let closed = false;
  const seen = new Set<number>();

  const deliver = (row: any) => {
    if (!row || seen.has(row.id) || row.sender === myId || row.room_id !== roomId) return;
    seen.add(row.id);
    if (row.id > lastId) lastId = row.id;
    onRow(row);
  };

  // On ignore ce qui existait déjà avant d'arriver.
  const ready = supabase
    .from(table).select('id').eq('room_id', roomId).order('id', { ascending: false }).limit(1)
    .then(({ data }: any) => { if (data?.[0]) lastId = data[0].id; })
    .catch(() => {});

  // Le projet n'accepte que les canaux privés : on relit simplement les nouvelles lignes chaque seconde
  // (requête légère, protégée par les règles de sécurité de la table).
  let busy = false;
  const poll = setInterval(async () => {
    if (closed || busy) return;
    busy = true;
    try {
      await ready;
      const { data } = await supabase
        .from(table).select('*').eq('room_id', roomId).gt('id', lastId).order('id', { ascending: true }).limit(50);
      (data ?? []).forEach(deliver);
    } catch {
      // réseau coupé : on réessaie à la seconde suivante
    } finally {
      busy = false;
    }
  }, 1000);
  return () => { closed = true; clearInterval(poll); };
}

export function watchVoice(roomId: string, myId: string, onSignal: (payload: unknown) => void) {
  return watchInserts('voice_signals', roomId, myId, (row) => onSignal(row.payload));
}

// ---------------- Réactions rapides ----------------
export const REACTIONS = [
  { code: 'hello', text: 'Salut !' },
  { code: 'gg', text: 'Bien joué !' },
  { code: 'nice', text: 'Joli coup' },
  { code: 'think', text: 'Je réfléchis…' },
  { code: 'oops', text: 'Oups !' },
  { code: 'laugh', text: '😂' },
  { code: 'fire', text: '🔥' },
  { code: 'again', text: 'Revanche ?' },
] as const;
export type ReactionCode = (typeof REACTIONS)[number]['code'];
export const reactionText = (code: string) => REACTIONS.find((r) => r.code === code)?.text ?? null;

export async function sendReaction(roomId: string, code: ReactionCode): Promise<void> {
  const { error } = await supabase.rpc('send_reaction', { p_room: roomId, p_code: code });
  if ((error as any)?.code === 'PGRST202') throw new Error('Réactions indisponibles : lance supabase/007_reactions.sql dans Supabase.');
  if (error) throw error;
}

export function watchReactions(roomId: string, myId: string, onReaction: (code: string) => void) {
  return watchInserts('reactions', roomId, myId, (row) => { if (reactionText(row.code)) onReaction(row.code); });
}

// ---------------- Noms des joueurs en ligne ----------------
/** Nettoie un nom : espaces, caractères invisibles, longueur (2 à 16 caractères). */
export function cleanName(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

/** Enregistre ton nom pour que l'adversaire le voie. */
export async function setMyName(name: string): Promise<void> {
  const n = cleanName(name);
  if (n.length < 2) return;
  const uid = await ensureSession();
  const { error } = await supabase.from('profiles').upsert({ id: uid, username: n });
  if (error) throw error;
}

/** Nom choisi par un joueur (ou null s'il n'en a pas). */
export async function getName(userId: string): Promise<string | null> {
  const { data } = await supabase.from('profiles').select('username').eq('id', userId).maybeSingle();
  const n = cleanName(String((data as any)?.username ?? ''));
  return n.length >= 2 ? n : null;
}
