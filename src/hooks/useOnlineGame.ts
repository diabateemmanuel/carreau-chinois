// Partie en ligne entre 2 appareils. Même interface que useLocalGame pour l'écran de jeu.
// L'état vient TOUJOURS du serveur : un coup n'apparaît qu'une fois validé par play_move.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { newGame as emptyGame, targetsFrom, type Cell, type GameState, type Player } from '../engine/game';
import type { Point } from '../engine/board';
import {
  getRoomByCode, listGames, newGame, playMove, toGameState, watchRoom, sendVoice, watchVoice, getName,
  sendReaction, watchReactions, type ReactionCode,
  type GameRow, type RoomRow,
} from '../services/online';
import { ensureSession, errorText } from '../services/supabase';
import { tap, success, warning } from '../utils/haptics';
import { VoiceChat, voiceSupported, relayConfigured, type VoiceState, type VoiceLevels } from '../services/voice';
import type { LastMove, PieceIds } from './useLocalGame';

export type Outcome = Player | 'N';
const MATCH = 10;

const sortGames = (list: GameRow[]) =>
  [...list].sort((a, b) =>
    a.game_status === 'playing' ? 1 : b.game_status === 'playing' ? -1 : a.updated_at.localeCompare(b.updated_at));

export function useOnlineGame(code: string | null) {
  const [myId, setMyId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [games, setGames] = useState<Record<string, GameRow>>({});
  const [opponentOnline, setOpponentOnline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<Point | null>(null);
  const [ids, setIds] = useState<PieceIds>(() => Array(9).fill(null));
  const [last, setLast] = useState<LastMove>(null);
  const prev = useRef<{ id: string; board: Cell[] } | null>(null);
  const voiceRef = useRef<VoiceChat | null>(null);
  const [opponentName, setOpponentName] = useState<string | null>(null);
  // Réactions rapides : la dernière reçue et la dernière envoyée (affichées en bulle).
  const [theirReaction, setTheirReaction] = useState<{ code: string; at: number } | null>(null);
  const [myReaction, setMyReaction] = useState<{ code: string; at: number } | null>(null);
  const lastSent = useRef(0);
  const sendRef = useRef<((m: unknown) => void) | null>(null);
  const [voice, setVoice] = useState<VoiceState>({
    micOn: false, remoteActive: false, remoteMuted: false, needsUnlock: false, status: 'off', error: null,
  });
  const nextId = useRef(1);

  // ---------- Chargement + écoute en direct ----------
  const reload = useCallback(async (r: RoomRow) => {
    const list = await listGames(r.id);
    setGames(Object.fromEntries(list.map((g) => [g.id, g])));
  }, []);

  useEffect(() => {
    if (!code) return;
    let stop: ((() => void) & { send: (m: unknown) => void }) | null = null;
    let stopVoice: (() => void) | null = null;
    let stopReactions: (() => void) | null = null;
    let poll: any = null;
    let alive = true;
    (async () => {
      try {
        const uid = await ensureSession();
        const r = await getRoomByCode(code);
        if (!alive) return;
        setMyId(uid);
        setRoom(r);
        await reload(r);
        stop = watchRoom(r, uid, {
          room: (nr) => setRoom(nr),
          game: (g) => setGames((m) => ({ ...m, [g.id]: g })),
          presence: setOpponentOnline,
          reconnected: () => { reload(r).catch(() => {}); getRoomByCode(code).then(setRoom).catch(() => {}); },
        });
        stopReactions = watchReactions(r.id, uid, (code) => { setTheirReaction({ code, at: Date.now() }); tap(); });
        // Chat vocal (navigateur) : mise en relation par la base (fiable), envois dans l'ordre.
        // L'invité "cède" en cas d'appels simultanés.
        if (voiceSupported()) {
          let queue: Promise<void> = Promise.resolve();
          sendRef.current = (m) => {
            queue = queue.then(() => sendVoice(r.id, m)).catch(() => {});
          };
          voiceRef.current = new VoiceChat((m) => sendRef.current?.(m), r.host_id !== uid, setVoice);
          stopVoice = watchVoice(r.id, uid, (m) => { voiceRef.current?.handle(m); });
        }
        // Filet de sécurité : si le temps réel est coupé (réseau, pare-feu), on relit l'état toutes les 4 s.
        poll = setInterval(() => {
          reload(r).catch(() => {});
          getRoomByCode(code).then(setRoom).catch(() => {});
        }, 4000);
      } catch (e) {
        if (alive) setError(errorText(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      voiceRef.current?.destroy();
      voiceRef.current = null;
      stopVoice?.();
      stopReactions?.();
      stop?.();
      if (poll) clearInterval(poll);
    };
  }, [code, reload]);

  // ---------- Partie courante et match en cours ----------
  const ordered = useMemo(() => sortGames(Object.values(games)), [games]);
  const current = ordered.length ? ordered[ordered.length - 1] : null;
  const me: Player = room && myId && room.host_id === myId ? 1 : 2;

  // Les parties d'une salle sont regroupées par blocs de 10 = un match.
  const idx = current ? ordered.indexOf(current) : 0;
  const block = ordered.slice(Math.floor(idx / MATCH) * MATCH, Math.floor(idx / MATCH) * MATCH + MATCH);
  const outcomes: Outcome[] = room
    ? block.filter((g) => g.game_status !== 'playing').map((g) =>
        g.game_status === 'draw' ? 'N' : g.winner_id === room.host_id ? 1 : 2)
    : [];

  const state: GameState = useMemo(
    () => (current && room ? toGameState(current, room) : emptyGame(1)),
    [current, room],
  );

  // Identité des pions (animation) : on compare l'ancien et le nouveau plateau.
  useEffect(() => {
    if (!current) return;
    const p = prev.current;
    const nb = state.board;
    if (!p || p.id !== current.id) {
      setIds(nb.map((c) => (c ? nextId.current++ : null)));
      setLast(null);
    } else {
      const vac = nb.map((c, i) => (p.board[i] && !c ? i : -1)).filter((i) => i >= 0) as Point[];
      const fil = nb.map((c, i) => (!p.board[i] && c ? i : -1)).filter((i) => i >= 0) as Point[];
      if (fil.length === 1 && vac.length === 0) {
        setIds((v) => { const n = [...v]; n[fil[0]] = nextId.current++; return n; });
        setLast({ from: null, to: fil[0] });
      } else if (fil.length === 1 && vac.length === 1) {
        setIds((v) => { const n = [...v]; n[fil[0]] = n[vac[0]]; n[vac[0]] = null; return n; });
        setLast({ from: vac[0], to: fil[0] });
      } else if (fil.length || vac.length) {
        setIds(nb.map((c) => (c ? nextId.current++ : null)));
      }
      if (fil.length) {
        if (state.status === 'won') success();
        else if (state.status === 'draw') warning();
        else tap();
      }
    }
    prev.current = { id: current.id, board: nb };
    setSelected(null);
  }, [current?.id, current?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nom de l'adversaire : relu toutes les 5 s (il peut le saisir après nous).
  const otherId = room && myId ? (room.host_id === myId ? room.guest_id : room.host_id) : null;
  useEffect(() => {
    if (!otherId) return;
    let alive = true;
    const load = () => getName(otherId).then((n) => { if (alive && n) setOpponentName(n); }).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [otherId]);

  const ready = !!room?.guest_id && !!current;
  const humanTurn = ready && state.status === 'playing' && state.turn === me;
  const targets = selected !== null ? targetsFrom(state, selected) : [];

  const send = useCallback(async (from: Point | null, to: Point) => {
    if (!current) return;
    setPending(true);
    try {
      await playMove(current.id, from, to);
    } catch (e) {
      setError(errorText(e));
      setTimeout(() => setError(null), 3000);
    } finally {
      setPending(false);
    }
  }, [current]);

  const press = useCallback((p: Point) => {
    if (!humanTurn || pending) return;
    if (state.phase === 'placement') {
      if (state.board[p] === null) send(null, p);
      return;
    }
    if (state.board[p] === me) {
      if (targetsFrom(state, p).length === 0) return;
      tap();
      setSelected(selected === p ? null : p);
      return;
    }
    if (selected !== null && targets.includes(p)) send(selected, p);
  }, [humanTurn, pending, state, me, selected, targets, send]);

  /** Envoie une réaction (1 toutes les 1,5 s au plus ; le serveur limite aussi à 12 par minute). */
  const react = useCallback((code: ReactionCode) => {
    if (!room || Date.now() - lastSent.current < 1500) return;
    lastSent.current = Date.now();
    setMyReaction({ code, at: Date.now() });
    sendReaction(room.id, code).catch((e) => {
      setError(errorText(e));
      setTimeout(() => setError(null), 2500);
    });
  }, [room]);

  /** Partie suivante (ou nouveau match après la 10e). Les 2 joueurs peuvent appuyer. */
  const rematch = useCallback(() => {
    if (!room) return;
    // On recharge tout de suite : pas besoin d'attendre le temps réel.
    newGame(room.id).then(() => reload(room)).catch((e) => setError(errorText(e)));
  }, [room, reload]);

  return {
    // même interface que useLocalGame
    state, ids, last, selected, targets, hint: null as Point | null,
    thinking: pending, humanTurn, press, rematch,
    draw: () => {}, undo: () => {}, canUndo: false, showHint: () => {},
    // propre au jeu en ligne
    me, room, ready, loading, error, opponentOnline, outcomes, opponentName,
    reactions: { theirs: theirReaction, mine: myReaction, send: react },
    voice: {
      ...voice,
      supported: voiceSupported(),
      toggleMic: () => { voiceRef.current?.toggleMic(); },
      toggleRemote: () => { voiceRef.current?.toggleRemote(); },
      unlock: () => { voiceRef.current?.unlock(); },
      subscribeLevels: (fn: (l: VoiceLevels) => void) => voiceRef.current?.subscribeLevels(fn) ?? (() => {}),
      relay: relayConfigured(),
    },
    gameId: current?.id ?? null,
  };
}
