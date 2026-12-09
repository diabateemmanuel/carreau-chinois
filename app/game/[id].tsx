// Écran de partie.
// id "local" = 2 joueurs sur le même appareil, id "ai" = contre l'ordinateur (?level=facile|moyen|difficile).
// Tout autre id = code d'une salle en ligne (Supabase, temps réel).
import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Platform } from 'react-native';
import { FadeIn } from '../../src/components/FadeIn';
import { Pulse } from '../../src/components/Pulse';
import { Confetti } from '../../src/components/Confetti';
import { Icon } from '../../src/components/Icon';
import { goHome } from '../../src/utils/nav';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { Board, PLAYER_COLORS } from '../../src/components/Board';
import { MusicControls } from '../../src/components/MusicControls';
import { VoiceBar } from '../../src/components/VoiceBar';
import { Btn } from '../../src/components/Btn';
import { useLocalGame } from '../../src/hooks/useLocalGame';
import { useOnlineGame } from '../../src/hooks/useOnlineGame';
import { onPlayerJoined, onGameOver, resetGameAudio } from '../../src/audio/audioEvents';
import { stopMusic } from '../../src/audio/backgroundMusic';
import { loserOf, RULES, type Player } from '../../src/engine/game';
import { colors, radius, fonts } from '../../src/constants/theme';
import { useLayout } from '../../src/hooks/useLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../../src/store/settings';
import { addMatch } from '../../src/store/history';
import type { Level } from '../../src/engine/ai';

const LEVELS: Level[] = ['facile', 'moyen', 'difficile'];

/** Nombre de parties dans un match. */
const MATCH_LENGTH = 10;
type Outcome = Player | 'N';

export default function Game() {
  const { id, level: lv } = useLocalSearchParams<{ id: string; level?: string }>();
  const roomId = String(id ?? 'local');
  const isAI = roomId === 'ai';
  const isOnline = !isAI && roomId !== 'local';
  const level: Level = LEVELS.includes(lv as Level) ? (lv as Level) : 'moyen';
  const settings = useSettings();
  const online = useOnlineGame(isOnline ? roomId : null);
  // Joueur qui tient cet appareil (null en partie à deux sur le même appareil).
  const myPlayer: Player | null = isAI ? 1 : isOnline ? online.me : null;
  const names: Record<Player, string> = isAI
    ? { 1: 'Toi', 2: `Ordi (${level})` }
    : isOnline
      ? (online.me === 1 ? { 1: 'Toi', 2: 'Adversaire' } : { 1: 'Adversaire', 2: 'Toi' })
      : { 1: settings.name1.trim() || 'Noir', 2: settings.name2.trim() || 'Bois' };
  const { wide, small, k, width } = useLayout();
  const insets = useSafeAreaInsets();
  const [round, setRound] = useState(1);
  const [localResults, setResults] = useState<Outcome[]>([]); // résultat de chaque partie du match
  const [started, setStarted] = useState(false);
  const local = useLocalGame({
    ai: isAI ? level : null,
    active: !isOnline && started && localResults.length < MATCH_LENGTH,
  });
  // En ligne, les résultats du match viennent du serveur (identiques sur les 2 appareils).
  const results: Outcome[] = isOnline ? online.outcomes : localResults;
  const {
    state, ids, last, selected, targets, hint, press, rematch, draw, thinking, humanTurn, undo, canUndo, showHint,
  } = isOnline ? online : local;
  const gameKey = isOnline ? `online#${online.gameId}` : `${roomId}#${round}`;
  const counted = useRef<string | null>(null);

  // Arrêt de la musique en quittant l'écran.
  useEffect(() => () => { stopMusic(); }, []);

  // PC : touches 1 à 9 pour jouer (1 = en haut à gauche, 9 = en bas à droite).
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const doc: any = (globalThis as any).document;
    if (!doc) return;
    const onKey = (e: any) => {
      const tag = String(e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9) pressRef.current((n - 1) as any);
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, []);

  // Quitter un match commencé : on demande confirmation.
  const navigation = useNavigation();
  const [leaveAction, setLeaveAction] = useState<any>(null);
  const allowLeave = useRef(false);
  const inProgress = !isOnline && started && results.length < MATCH_LENGTH && (results.length > 0 || state.placed[1] + state.placed[2] > 0);
  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', (e: any) => {
      if (allowLeave.current || !inProgress) return;
      e.preventDefault();
      setLeaveAction(e.data.action);
    });
    return unsub;
  }, [navigation, inProgress]);
  const leave = () => {
    allowLeave.current = true;
    const a = leaveAction;
    setLeaveAction(null);
    if (a) navigation.dispatch(a);
    else goHome();
  };

  // Bilan du match
  const wins = (p: Player) => results.filter((r) => r === p).length;
  const draws = results.filter((r) => r === 'N').length;
  const losses = (p: Player) => wins(p === 1 ? 2 : 1);
  const played = results.length;
  const matchOver = played >= MATCH_LENGTH && state.status !== 'playing';

  // Fin d'une partie : on enregistre le résultat, puis sons / enchaînement.
  useEffect(() => {
    if (state.status === 'playing' || counted.current === gameKey) return;
    counted.current = gameKey;

    const outcome: Outcome = state.status === 'won' && state.winner ? state.winner : 'N';
    const all = isOnline ? results : [...results, outcome];
    const nowPlayed = all.length;
    if (!isOnline) setResults(all);

    // Dernière partie : le match est enregistré dans l'historique.
    if (nowPlayed === MATCH_LENGTH) {
      addMatch({
        mode: isAI ? 'ai' : isOnline ? 'online' : 'local',
        level: isAI ? level : undefined,
        name1: names[1],
        name2: names[2],
        wins1: all.filter((r) => r === 1).length,
        wins2: all.filter((r) => r === 2).length,
        draws: all.filter((r) => r === 'N').length,
        games: MATCH_LENGTH,
      });
    }

    const lastGame = nowPlayed >= MATCH_LENGTH;
    const loser = loserOf(state);
    // En local, les 2 joueurs sont sur cet appareil : le son provocateur vise le perdant.
    // Contre l'ordi ou en ligne, il ne sonne que si c'est toi qui perds.
    const me = myPlayer ? String(myPlayer) : loser ? String(loser) : 'aucun';
    if (outcome !== 'N' || lastGame) onGameOver(gameKey, me, loser ? String(loser) : null, lastGame);

    // Enchaînement automatique et rapide (la musique continue). Touche l'écran pour passer tout de suite.
    if (!lastGame) {
      const t = setTimeout(() => nextGame(false), outcome === 'N' ? 1200 : 1800);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, gameKey]);

  const start = () => {
    setStarted(true);
    if (isOnline) online.voice.unlock(); // appui = autorisation de jouer la voix de l'adversaire (iPhone)
    onPlayerJoined(gameKey); // son d'arrivée + musique (lancés par un appui : OK sur le Web)
  };

  /** Partie suivante. withJoinSound : relance le son d'arrivée et la musique. */
  const advancedFrom = useRef<string | null>(null);
  const nextGame = (withJoinSound: boolean) => {
    if (advancedFrom.current === gameKey) return; // déjà lancé (minuterie + appui)
    advancedFrom.current = gameKey;
    resetGameAudio(gameKey);
    const next = round + 1;
    setRound(next);
    rematch();
    if (withJoinSound) onPlayerJoined(`${roomId}#${next}`);
  };

  const newMatch = () => {
    if (!isOnline) setResults([]);
    nextGame(true); // en ligne : la 11e partie ouvre un nouveau match
  };

  const matchWinner: Player | null = wins(1) > wins(2) ? 1 : wins(2) > wins(1) ? 2 : null;

  const left = (p: Player) => RULES.piecesPerPlayer - state.placed[p];
  const phaseTxt =
    state.phase === 'placement'
      ? 'pose un pion'
      : selected !== null
        ? 'où tu vas ?'
        : 'déplace un pion';
  const hintTxt =
    isOnline && online.error ? online.error
    : isOnline && !online.ready ? 'En attente de l’adversaire…'
    : isOnline ? (humanTurn ? (thinking ? 'Envoi…' : `À toi, ${phaseTxt}`) : 'Tour de l’adversaire')
    : isAI && !humanTurn
      ? (thinking ? 'L’ordi réfléchit…' : 'Tour de l’ordi')
      : isAI
        ? `À toi, ${phaseTxt}`
        : `${names[state.turn]}, ${phaseTxt}`;
  const otherLabel = isAI ? 'L’ordi' : 'L’adversaire';

  const resultTitle =
    state.status === 'draw' ? 'Match nul'
    : state.winner && myPlayer ? (state.winner === myPlayer ? 'Tu gagnes' : `${otherLabel} gagne`)
    : state.winner ? `${names[state.winner]} gagne` : '';
  const resultWhy =
    state.reason === 'alignment' ? 'Trois pions alignés.'
    : state.reason === 'full' ? 'Les 6 pions sont posés, personne n’a aligné.'
    : state.reason === 'blocked' ? (state.status === 'draw' ? `${names[state.turn]} ne peut plus bouger.` : 'L’adversaire est bloqué.')
    : state.reason === 'repetition' ? 'Ça tourne en rond, personne ne peut gagner.'
    : state.reason === 'agreed' ? 'Nul accepté.'
    : state.reason === 'max-moves' ? `${RULES.maxMovesBeforeDraw} déplacements sans vainqueur.`
    : '';

  const panel = (
    <>
      <View style={s.progress}>
        <Text style={s.progressTxt}>Partie {Math.min(played + (state.status === 'playing' ? 1 : 0), MATCH_LENGTH)}/{MATCH_LENGTH}</Text>
        <View style={s.dots}>
          {Array.from({ length: MATCH_LENGTH }, (_, i) => {
            const r = results[i];
            const bg = r === 1 ? PLAYER_COLORS[1].fill : r === 2 ? PLAYER_COLORS[2].fill : r === 'N' ? '#B9AE9B' : 'transparent';
            const bd = r === 2 ? PLAYER_COLORS[2].border : r ? bg : colors.border;
            return <View key={i} style={[s.dot, { backgroundColor: bg, borderColor: bd }]} />;
          })}
        </View>
      </View>
      <View style={[s.players, wide && { flexDirection: 'column' }]}>
        {([1, 2] as Player[]).map((p) => (
          <Pulse
            key={p}
            on={started && state.turn === p && state.status === 'playing'}
            amount={0.025}
            style={[s.player, small && { padding: 7 }, state.turn === p && state.status === 'playing' && s.active]}
          >
            <View style={[s.chip, { backgroundColor: PLAYER_COLORS[p].fill, borderColor: PLAYER_COLORS[p].border }]} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={s.nameRow}>
                <Text style={[s.pname, { fontSize: 15 * k, flex: 1 }]} numberOfLines={1}>{names[p]}</Text>
                {/* Pions qui restent à poser */}
                <View style={s.stock} accessibilityLabel={`${left(p)} pions à poser`}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[
                    s.stockDot,
                    i < left(p)
                      ? { backgroundColor: PLAYER_COLORS[p].fill, borderColor: PLAYER_COLORS[p].border }
                      : { backgroundColor: 'transparent', borderColor: colors.border },
                  ]}
                />
              ))}
                </View>
              </View>
              <Text style={s.pinfo} numberOfLines={1}>{wins(p)} V   {draws} N   {losses(p)} D</Text>
            </View>
          </Pulse>
        ))}
      </View>

      <FadeIn key={state.status === 'playing' ? hintTxt : resultTitle} duration={200} from={6} scale={1}>
        <Text style={[s.hint, { fontSize: 16 * k }, wide && { textAlign: 'left' }]}>
          {state.status === 'playing' ? hintTxt : resultTitle}
        </Text>
      </FadeIn>

      {isOnline && started && online.ready && (
        <VoiceBar {...online.voice} opponentOnline={online.opponentOnline} />
      )}

      {isOnline && started && online.ready && !online.opponentOnline && (
        <Text style={s.offline}>Adversaire déconnecté, la partie reprendra à son retour.</Text>
      )}

      {!isOnline && started && state.status === 'playing' && (
        <View style={[s.tools, wide && { justifyContent: 'flex-start' }]}>
          <Btn
            title="Annuler"
            size="sm"
            variant="outline"
            icon={<Icon name="undo" size={16} color={colors.text} />}
            disabled={!canUndo}
            onPress={undo}
          />
          {isAI && (
            <Btn
              title="Indice"
              size="sm"
              variant="outline"
              icon={<Icon name="bulb" size={16} color={colors.text} />}
              disabled={!humanTurn}
              onPress={showHint}
            />
          )}
          {Platform.OS === 'web' && wide && <Text style={s.keys}>Clavier : touches 1 à 9</Text>}
        </View>
      )}
    </>
  );

  const celebrate = started && state.status === 'won' && (!myPlayer || state.winner === myPlayer);
  const board = (
    <View style={{ flex: 1 }}>
    <Board
      ids={ids}
      last={last}
      hint={hint}
      board={state.board}
      selected={selected}
      targets={targets}
      winLine={state.winLine}
      disabled={!started || state.status !== 'playing' || !humanTurn}
      onPressPoint={press}
    />
      {celebrate && (
        <Confetti
          key={gameKey}
          colors={[PLAYER_COLORS[state.winner as Player].fill, '#FFE066', '#E4572E', '#F2A541', '#2E86AB']}
        />
      )}
    </View>
  );

  return (
    <View
      style={[
        s.wrap,
        { padding: small ? 8 : 12, paddingBottom: Math.max(insets.bottom, small ? 8 : 12),
          paddingLeft: Math.max(insets.left, small ? 8 : 12), paddingRight: Math.max(insets.right, small ? 8 : 12) },
      ]}
    >
      <Stack.Screen
        options={{ title: isAI ? `Contre l’ordi (${level})` : isOnline ? `Salle ${roomId}` : 'Partie à deux' }}
      />
      {wide ? (
        // Paysage / tablette / ordinateur : plateau à gauche, infos à droite.
        <View style={s.row}>
          <View style={s.boardArea}>{board}</View>
          <View style={[s.side, { width: Math.min(340, width * 0.36) }]}>
            <MusicControls />
            {panel}
          </View>
        </View>
      ) : (
        // Portrait : tout en colonne, le plateau prend la place restante.
        <View style={[s.col, { maxWidth: 560 }]}>
          <MusicControls />
          {panel}
          <View style={s.boardArea}>{board}</View>
        </View>
      )}

      {/* Écran de démarrage : un appui est nécessaire pour autoriser le son (navigateurs). */}
      <Modal transparent visible={!started} animationType="fade" supportedOrientations={['portrait', 'landscape']}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={[s.cardTitle, { fontSize: 24 * k }]}>{isAI ? `Contre l’ordi (${level})` : roomId === 'local' ? 'Partie à deux' : `Salle ${roomId}`}</Text>
            {isOnline && online.error && !online.room ? (
              <>
                <Text style={s.cardTxt}>{online.error}</Text>
                <Btn title="Retour à l’accueil" onPress={() => { allowLeave.current = true; goHome(); }} />
              </>
            ) : (
              <>
                <Text style={s.cardTxt}>
                  {isOnline && !online.ready
                    ? online.loading ? 'Connexion…' : 'En attente de ton adversaire…'
                    : isOnline
                      ? `Ton adversaire est là. Tu joues les pions ${online.me === 1 ? 'noirs' : 'bois'}.`
                      : 'Chacun pose ses 3 pions à son tour. Trois pions alignés, c’est gagné. Sinon, match nul.'}
                </Text>
                <Btn title="Commencer" disabled={isOnline && !online.ready} onPress={start} />
                <Btn
                  title="Accueil"
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="home" size={16} color={colors.text} />}
                  onPress={() => { allowLeave.current = true; goHome(); }}
                />
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Résultat */}
      {/* Match nul : bandeau, puis partie suivante automatiquement */}
      {/* Fin d'une partie (hors dernière du match) : bandeau court, la suivante démarre toute seule */}
      {started && state.status !== 'playing' && !matchOver && (
        <Pressable style={s.drawWrap} onPress={() => nextGame(false)} accessibilityLabel="Partie suivante">
          <FadeIn style={s.drawBox}>
            <Text style={s.drawTitle}>{resultTitle}</Text>
            <Text style={s.drawTxt}>{resultWhy}</Text>
            <Text style={s.drawScore}>{wins(1)} – {wins(2)}, partie {played} sur {MATCH_LENGTH}</Text>
            <Text style={s.drawSkip}>{Platform.OS === 'web' ? 'Clique pour continuer' : 'Touche pour continuer'}</Text>
          </FadeIn>
        </Pressable>
      )}

      {/* Confirmation pour quitter */}
      <Modal transparent visible={!!leaveAction} animationType="fade" supportedOrientations={['portrait', 'landscape']}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={[s.cardTitle, { fontSize: 22 * k }]}>Quitter le match ?</Text>
            <Text style={s.cardTxt}>Le match en cours ({played}/{MATCH_LENGTH}) ne sera pas enregistré.</Text>
            <Btn title="Continuer à jouer" onPress={() => setLeaveAction(null)} />
            <Btn title="Quitter" variant="outline" onPress={leave} />
          </View>
        </View>
      </Modal>

      {/* Fin du match : bilan des 10 parties */}
      <Modal transparent visible={started && matchOver} animationType="slide" supportedOrientations={['portrait', 'landscape']}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.cardSub}>Fin du match, {MATCH_LENGTH} parties jouées</Text>
            <Text style={[s.cardTitle, { fontSize: 26 * k }]}>
              {matchWinner
                ? myPlayer ? (matchWinner === myPlayer ? 'Tu remportes le match' : `${otherLabel} remporte le match`) : `${names[matchWinner]} remporte le match`
                : 'Match nul'}
            </Text>
            <View style={s.table}>
              <View style={s.tr}>
                <Text style={[s.td, s.th, { flex: 1.4, textAlign: 'left' }]} />
                <Text style={[s.td, s.th]}>V</Text>
                <Text style={[s.td, s.th]}>N</Text>
                <Text style={[s.td, s.th]}>D</Text>
              </View>
              {([1, 2] as Player[]).map((p) => (
                <View key={p} style={[s.tr, matchWinner === p && { backgroundColor: '#FFE9DF' }]}>
                  <View style={{ flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={[s.chip, { width: 18, height: 18, backgroundColor: PLAYER_COLORS[p].fill, borderColor: PLAYER_COLORS[p].border }]} />
                    <Text style={[s.td, { textAlign: 'left', fontFamily: fonts.heavy }]}>{names[p]}</Text>
                  </View>
                  <Text style={s.td}>{wins(p)}</Text>
                  <Text style={s.td}>{draws}</Text>
                  <Text style={s.td}>{losses(p)}</Text>
                </View>
              ))}
            </View>
            <Btn title="Nouveau match" onPress={newMatch} />
            <Btn
              title="Accueil"
              variant="outline"
              icon={<Icon name="home" size={17} color={colors.text} />}
              onPress={() => { allowLeave.current = true; goHome(); }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center' },
  col: { flex: 1, width: '100%', gap: 10 },
  row: { flex: 1, width: '100%', maxWidth: 1200, flexDirection: 'row', gap: 20, alignItems: 'stretch' },
  boardArea: { flex: 1, minHeight: 200, maxHeight: 720 },
  side: { justifyContent: 'center', gap: 12 },
  players: { flexDirection: 'row', gap: 10 },
  player: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10,
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 2, borderColor: colors.border,
  },
  active: { borderColor: colors.primary, backgroundColor: '#FFE9DF' },
  chip: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
  pname: { fontFamily: fonts.heavy, color: colors.text },
  pinfo: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  hint: { textAlign: 'center', fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 400, maxHeight: '100%', backgroundColor: colors.bg, borderRadius: 20, padding: 22, gap: 12 },
  cardTitle: { fontSize: 24, fontFamily: fonts.heavy, textAlign: 'center', color: colors.primary },
  cardTxt: { fontFamily: fonts.regular, fontSize: 15, textAlign: 'center', color: colors.text },
  drawWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  drawBox: {
    backgroundColor: 'rgba(29,29,31,0.92)', paddingVertical: 16, paddingHorizontal: 22,
    borderRadius: 16, maxWidth: 360, gap: 4,
  },
  drawTitle: { color: '#fff', fontSize: 22, fontFamily: fonts.heavy, textAlign: 'center' },
  drawScore: { color: '#FFE066', fontSize: 15, fontFamily: fonts.heavy, textAlign: 'center', marginTop: 4, fontVariant: ['tabular-nums'] },
  drawSkip: { color: '#B9AE9B', fontFamily: fonts.regular, fontSize: 12, textAlign: 'center', marginTop: 2 },
  drawTxt: { color: '#E8DCC6', fontFamily: fonts.regular, fontSize: 15, textAlign: 'center' },
  offline: { textAlign: 'center', fontSize: 13, fontFamily: fonts.bold, color: '#A93A18' },
  tools: { flexDirection: 'row', gap: 10, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' },
  keys: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  stock: { flexDirection: 'row', gap: 3, marginLeft: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  stockDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  cardSub: { fontSize: 13, textAlign: 'center', color: colors.muted, fontFamily: fonts.semi },
  progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  progressTxt: { fontSize: 13, fontFamily: fonts.bold, color: colors.muted },
  dots: { flexDirection: 'row', gap: 5, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  table: { borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: '#fff' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  td: { flex: 1, textAlign: 'center', fontFamily: fonts.regular, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  th: { fontSize: 13, fontFamily: fonts.heavy, color: colors.muted },
  score: { fontSize: 34, fontFamily: fonts.heavy, textAlign: 'center', color: colors.text, fontVariant: ['tabular-nums'] },
});
