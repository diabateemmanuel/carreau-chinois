// Écran de partie.
// id "local" = 2 joueurs sur le même appareil, id "ai" = contre l'ordinateur (?level=facile|moyen|difficile).
// Tout autre id = code d'une salle en ligne (Supabase, temps réel).
import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Platform, TextInput, ScrollView } from 'react-native';
import { updateSettings } from '../../src/store/settings';
import { cleanName, setMyName } from '../../src/services/online';
import { FadeIn } from '../../src/components/FadeIn';
import { Pulse } from '../../src/components/Pulse';
import { Confetti } from '../../src/components/Confetti';
import { Icon } from '../../src/components/Icon';
import { goHome } from '../../src/utils/nav';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { Board, playerColor } from '../../src/components/Board';
import { Mark, MARK_LABEL } from '../../src/components/Mark';
import { MusicControls } from '../../src/components/MusicControls';
import { VoiceBar } from '../../src/components/VoiceBar';
import { ReactionBar, Bubble } from '../../src/components/Reactions';
import { Btn } from '../../src/components/Btn';
import { useLocalGame } from '../../src/hooks/useLocalGame';
import { useOnlineGame } from '../../src/hooks/useOnlineGame';
import { onPlayerJoined, onGameOver, resetGameAudio } from '../../src/audio/audioEvents';
import { stopMusic } from '../../src/audio/backgroundMusic';
import { loserOf, newGame, other, RULES, type Player } from '../../src/engine/game';
import { radius, fonts, makeStyles, useColors } from '../../src/constants/theme';
import { useLayout } from '../../src/hooks/useLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../../src/store/settings';
import { addMatch } from '../../src/store/history';
import { saveOngoing, clearOngoing, useOngoing } from '../../src/store/ongoing';
import { analyzeMoves, type Level } from '../../src/engine/ai';
import { isCoachName } from '../../src/utils/coach';

const LEVELS: Level[] = ['facile', 'moyen', 'difficile'];

/** Champ de nom avec le symbole du joueur. */
function NameField({ label, value, onChange, placeholder, mark, onSubmit }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; mark: Player; onSubmit?: () => void;
}) {
  const colors = useColors();
  const s = useS();
  return (
    <View style={s.field}>
      <Mark player={mark} size={22} />
      <TextInput
        value={value}
        onChangeText={(v: string) => onChange(v.slice(0, 16))}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        accessibilityLabel={label}
        maxLength={16}
        autoCorrect={false}
        returnKeyType={onSubmit ? 'go' : 'next'}
        onSubmitEditing={onSubmit}
        style={s.input}
      />
    </View>
  );
}

/** Nombre de parties dans un match. */
const MATCH_LENGTH = 10;
type Outcome = Player | 'N';

export default function Game() {
  const s = useS();
  const colors = useColors();
  const { id, level: lv, reprendre } = useLocalSearchParams<{ id: string; level?: string; reprendre?: string }>();
  // Un lien ne peut afficher qu'un vrai code de salle (6 caractères A-Z, 2-9) : pas de texte arbitraire.
  const rawId = String(id ?? 'local');
  const badLink = rawId !== 'ai' && rawId !== 'local' && !/^[A-Z2-9]{6}$/.test(rawId);
  const roomId = badLink ? 'local' : rawId;
  const isAI = roomId === 'ai';
  const isOnline = !badLink && !isAI && roomId !== 'local';
  const level: Level = LEVELS.includes(lv as Level) ? (lv as Level) : 'moyen';
  const settings = useSettings();
  const online = useOnlineGame(isOnline ? roomId : null);
  // Joueur qui tient cet appareil (null en partie à deux sur le même appareil).
  const myPlayer: Player | null = isAI ? 1 : isOnline ? online.me : null;
  const me = settings.myName.trim() || 'Toi';
  const them = online.opponentName || 'Adversaire';
  const names: Record<Player, string> = isAI
    ? { 1: me, 2: `Ordi (${level})` }
    : isOnline
      ? (online.me === 1 ? { 1: me, 2: them } : { 1: them, 2: me })
      : { 1: settings.name1.trim() || 'Joueur X', 2: settings.name2.trim() || 'Joueur O' };

  // Noms saisis avant chaque match (pré-remplis avec les derniers utilisés).
  const [nameX, setNameX] = useState(settings.name1 === 'Joueur X' ? '' : settings.name1);
  const [nameO, setNameO] = useState(settings.name2 === 'Joueur O' ? '' : settings.name2);
  const [myNameInput, setMyNameInput] = useState(settings.myName);
  const saveNames = () => {
    if (isAI || isOnline) {
      const n = cleanName(myNameInput);
      updateSettings({ myName: n });
      if (isOnline && n.length >= 2) setMyName(n).catch(() => {});
    } else {
      updateSettings({ name1: cleanName(nameX) || 'Joueur X', name2: cleanName(nameO) || 'Joueur O' });
    }
  };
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

  // ---------- Match en cours sauvegardé (pour le reprendre plus tard) ----------
  const saved = useOngoing();
  const savedHere =
    saved && !isOnline && !badLink && saved.mode === (isAI ? 'ai' : 'local') && (!isAI || saved.level === level) && saved.results.length < MATCH_LENGTH
      ? saved : null;
  const resume = () => {
    if (!savedHere) return;
    const f = savedHere.first ?? 1;
    setResults(savedHere.results);
    setRound(savedHere.round ?? 1);
    local.restore(savedHere.state ?? newGame(f), f);
    setStarted(true);
    onPlayerJoined(`${roomId}#resume`);
  };
  // Lien « Reprendre » de l'accueil : on reprend directement.
  const autoResumed = useRef(false);
  useEffect(() => {
    if (reprendre === '1' && savedHere && !started && !autoResumed.current) {
      autoResumed.current = true;
      resume();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reprendre, savedHere, started]);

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

  // Sauvegarde après chaque coup (local et contre l'ordi) ; en ligne, on retient la salle.
  useEffect(() => {
    if (!started || badLink) return;
    if (isOnline) {
      if (!online.ready) return;
      const over = online.outcomes.length >= MATCH_LENGTH && state.status !== 'playing';
      if (over) clearOngoing();
      else saveOngoing({ mode: 'online', code: roomId, names: { 1: names[1], 2: names[2] }, results: [] });
      return;
    }
    if (localResults.length >= MATCH_LENGTH) { clearOngoing(); return; }
    const isPlaying = state.status === 'playing';
    if (localResults.length === 0 && isPlaying && state.placed[1] + state.placed[2] === 0) return; // rien à garder encore
    saveOngoing({
      mode: isAI ? 'ai' : 'local',
      level: isAI ? level : undefined,
      names: { 1: names[1], 2: names[2] },
      results: localResults,
      // Partie terminée mais pas encore enchaînée : on reprendra à la suivante.
      state: isPlaying ? state : undefined,
      first: isPlaying ? local.first : other(local.first),
      round: isPlaying ? round : round + 1,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, localResults, started, online.ready, online.outcomes.length]);

  // Salle fermée ou introuvable : on oublie le rappel « partie en cours ».
  useEffect(() => {
    if (isOnline && !online.loading && online.error && !online.room && saved?.code === roomId) clearOngoing();
  }, [isOnline, online.loading, online.error, online.room, saved?.code, roomId]);

  // Quitter un match commencé : on demande ce qu'il faut faire (reprendre plus tard ou abandonner).
  const navigation = useNavigation();
  const [leaveAction, setLeaveAction] = useState<any>(null);
  const allowLeave = useRef(false);
  const inProgress = isOnline
    ? started && online.ready && !(results.length >= MATCH_LENGTH && state.status !== 'playing')
    : started && results.length < MATCH_LENGTH && (results.length > 0 || state.placed[1] + state.placed[2] > 0);
  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', (e: any) => {
      if (allowLeave.current || !inProgress) return;
      e.preventDefault();
      setLeaveAction(e.data.action);
    });
    return unsub;
  }, [navigation, inProgress]);
  const leave = (abandon = false) => {
    if (abandon) clearOngoing();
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
    if (isOnline && !online.ready) return;
    saveNames();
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
    nextGame(false); // en ligne : la 11e partie ouvre un nouveau match
    setStarted(false); // on redemande les noms avant le nouveau match
  };

  const matchWinner: Player | null = wins(1) > wins(2) ? 1 : wins(2) > wins(1) ? 2 : null;

  const left = (p: Player) => RULES.piecesPerPlayer - state.placed[p];
  const phaseTxt =
    state.phase === 'placement'
      ? `place ton ${MARK_LABEL[state.turn]}`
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
    state.reason === 'alignment' ? `Trois ${state.winner ? MARK_LABEL[state.winner] : ''} alignés.`
    : state.reason === 'full' ? 'La grille est pleine, personne n’a aligné.'
    : state.reason === 'blocked' ? (state.status === 'draw' ? `${names[state.turn]} ne peut plus bouger.` : 'L’adversaire est bloqué.')
    : state.reason === 'repetition' ? 'Ça tourne en rond, personne ne peut gagner.'
    : state.reason === 'agreed' ? 'Nul accepté.'
    : state.reason === 'max-moves' ? `${RULES.maxMovesBeforeDraw} déplacements sans vainqueur.`
    : '';

  const playing = state.status === 'playing';
  const gameNo = Math.min(played + (playing ? 1 : 0), MATCH_LENGTH);

  // Tableau des scores : les 2 joueurs de part et d'autre du score, la progression du match dessous.
  const side = (p: Player) => {
    const active = started && playing && state.turn === p;
    return (
      <Pulse key={p} on={active} amount={0.02} style={[s.side, p === 2 && s.sideRight, active && s.sideActive]}>
        <Mark player={p} size={small ? 20 : 24} />
        <Text style={[s.pname, { fontSize: 15 * k }, p === 2 && { textAlign: 'right' }]} numberOfLines={1}>{names[p]}</Text>
        {isOnline && (
          <Bubble reaction={p === online.me ? online.reactions.mine : online.reactions.theirs} align={p === 1 ? 'left' : 'right'} />
        )}
      </Pulse>
    );
  };
  const scoreboard = (
    <View style={s.board}>
      <View style={s.scoreRow}>
        {side(1)}
        <View style={s.scoreMid} accessibilityLabel={`Score ${wins(1)} à ${wins(2)}, ${draws} nul${draws > 1 ? 's' : ''}`}>
          <Text style={[s.scoreBig, { fontSize: 26 * k }]}>{wins(1)}<Text style={s.scoreSep}>{' – '}</Text>{wins(2)}</Text>
          <Text style={s.scoreSmall}>{draws} nul{draws > 1 ? 's' : ''}</Text>
        </View>
        {side(2)}
      </View>
      <View style={s.track}>
        <View style={s.dots}>
          {Array.from({ length: MATCH_LENGTH }, (_, i) => {
            const r = results[i];
            const bg = r === 1 ? colors.markX : r === 2 ? colors.markO : r === 'N' ? colors.faint : 'transparent';
            const current = !r && i === played && playing && started;
            return <View key={i} style={[s.dot, { backgroundColor: bg, borderColor: r ? bg : current ? colors.text : colors.border }]} />;
          })}
        </View>
        <Text style={s.progressTxt}>Partie {gameNo} sur {MATCH_LENGTH}</Text>
      </View>
    </View>
  );

  // Ligne d'état : à qui de jouer, ou résultat de la partie (sans jamais couvrir la grille).
  const status = playing ? (
    <FadeIn key={hintTxt} duration={200} from={6} scale={1} style={s.status}>
      <Text style={[s.hint, { fontSize: 17 * k }, wide && { textAlign: 'left' }]}>{hintTxt}</Text>
    </FadeIn>
  ) : (
    <FadeIn key={`r-${gameKey}`} duration={220} from={8} scale={0.98} style={s.status}>
      <Pressable
        onPress={matchOver ? undefined : () => nextGame(false)}
        disabled={matchOver}
        accessibilityRole="button"
        accessibilityLabel={`${resultTitle}. Partie suivante`}
        style={(st: any) => [s.result, state.status === 'draw' && s.resultDraw, st.pressed && { opacity: 0.85 }]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.resultTitle} numberOfLines={1}>{resultTitle}</Text>
          <Text style={s.resultWhy} numberOfLines={1}>{resultWhy}</Text>
        </View>
        {!matchOver && (
          <View style={s.nextPill}>
            <Text style={s.nextTxt}>Suivante</Text>
            <Icon name="next" size={12} color={colors.onHighlight} />
          </View>
        )}
      </Pressable>
    </FadeIn>
  );

  const tools = !isOnline && started && playing ? (
    <View style={[s.tools, wide && { justifyContent: 'flex-start' }]}>
      <Btn title="Annuler" size="sm" variant="outline" icon={<Icon name="undo" size={16} color={colors.text} />} disabled={!canUndo} onPress={undo} />
      {isAI && (
        <Btn title="Indice" size="sm" variant="outline" icon={<Icon name="bulb" size={16} color={colors.text} />} disabled={!humanTurn} onPress={showHint} />
      )}
      {Platform.OS === 'web' && wide && <Text style={s.keys}>Clavier : touches 1 à 9</Text>}
    </View>
  ) : !isOnline && !wide ? <View style={s.toolsSpacer} /> : null;

  const onlineBox = isOnline && started && online.ready ? (
    <View style={s.onlineBox}>
      <VoiceBar {...online.voice} opponentOnline={online.opponentOnline} />
      <ReactionBar onSend={online.reactions.send} />
      {!online.opponentOnline && <Text style={s.offline}>Adversaire déconnecté, la partie reprendra à son retour.</Text>}
    </View>
  ) : null;

  // Mode coach (nom secret) : seulement contre l'ordi et en ligne, sur l'appareil du joueur concerné.
  const coachOn = (isAI || isOnline) && started && isCoachName(settings.myName);
  const coachTurn = coachOn && playing && humanTurn && !thinking;
  const tips = useMemo(() => {
    if (!coachTurn) return null;
    const a = analyzeMoves(state);
    const free = state.board.filter((c) => c === null).length;
    // Si tous les coups se valent, on n'affiche pas de point « meilleur coup ».
    const best = a.canForceWin || a.best.length < free ? a.best : [];
    return { win: a.win, block: a.block, best, forced: a.canForceWin };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachTurn, state.board.join(','), state.turn]);

  const celebrate = started && state.status === 'won' && (!myPlayer || state.winner === myPlayer);
  const board = (
    <View style={{ flex: 1 }}>
      <Board
        ids={ids}
        last={last}
        hint={hint}
        tips={tips}
        turn={state.turn}
        board={state.board}
        selected={selected}
        targets={targets}
        winLine={state.winLine}
        disabled={!started || !playing || !humanTurn}
        onPressPoint={press}
      />
      {celebrate && (
        <Confetti key={gameKey} colors={[playerColor(colors, state.winner as Player), colors.highlight, colors.primary, colors.board, colors.secondary]} />
      )}
    </View>
  );

  // Grand écran : la grille prend toute la hauteur disponible, le panneau a la même hauteur.
  const [area, setArea] = useState({ w: 0, h: 0 });
  const PANEL = 360;
  const GAP = 40;
  const boardSize = Math.max(0, Math.floor(Math.min(area.h, area.w - PANEL - GAP, 660)));

  if (badLink) {
    return (
      <View style={[s.wrap, { justifyContent: 'center', padding: 24, gap: 14 }]}>
        <Stack.Screen options={{ title: 'Lien invalide' }} />
        <Text style={[s.cardTitle, { fontSize: 22 * k }]}>Ce lien de salle n’est pas valide</Text>
        <Text style={s.cardTxt}>Un code de salle compte 6 caractères. Demande un nouveau lien à ton adversaire.</Text>
        <Btn title="Retour à l’accueil" onPress={() => { allowLeave.current = true; goHome(); }} />
      </View>
    );
  }

  return (
    <View
      style={[
        s.wrap,
        { paddingTop: small ? 8 : wide ? 24 : 12, paddingBottom: Math.max(insets.bottom, small ? 6 : wide ? 24 : 10),
          paddingLeft: Math.max(insets.left, small ? 10 : wide ? 32 : 14), paddingRight: Math.max(insets.right, small ? 10 : wide ? 32 : 14) },
      ]}
    >
      <Stack.Screen
        options={{ title: isAI ? `Contre l’ordi (${level})` : isOnline ? `Salle ${roomId}` : 'Partie à deux' }}
      />
      {wide ? (
        // Ordinateur / tablette / paysage : grille à gauche, panneau à droite, les deux de même hauteur.
        <View style={s.wideArea} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {boardSize > 0 && (
            <View style={s.row}>
              <View style={{ width: boardSize, height: boardSize }}>{board}</View>
              <ScrollView style={{ width: PANEL, height: boardSize, flexGrow: 0 }} contentContainerStyle={s.panel} showsVerticalScrollIndicator={false}>
                {scoreboard}
                {status}
                {tools}
                {onlineBox}
                <View style={{ flex: 1, minHeight: 12 }} />
                <MusicControls />
              </ScrollView>
            </View>
          )}
        </View>
      ) : (
        // Téléphone : scores, état, grille au centre, actions et musique en bas.
        <View style={[s.col, { maxWidth: 520 }]}>
          {scoreboard}
          {status}
          <View style={s.boardArea}>{board}</View>
          {tools}
          {onlineBox}
          <MusicControls compact />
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
                      ? `Ton adversaire est là. Tu joues les ${MARK_LABEL[online.me]}.`
                      : 'Chacun place son symbole à son tour. Trois X ou trois O alignés, c’est gagné. Grille pleine sans ligne : match nul.'}
                </Text>
                {/* Noms des participants */}
                <View style={s.names}>
                  {isAI || isOnline ? (
                    <NameField label="Ton nom" value={myNameInput} onChange={setMyNameInput} placeholder="Toi" mark={isOnline ? online.me : 1} onSubmit={start} />
                  ) : (
                    <>
                      <NameField label="Joueur X" value={nameX} onChange={setNameX} placeholder="Joueur X" mark={1} />
                      <NameField label="Joueur O" value={nameO} onChange={setNameO} placeholder="Joueur O" mark={2} onSubmit={start} />
                    </>
                  )}
                  {isOnline && online.ready && (
                    <Text style={s.vs}>contre {online.opponentName || 'ton adversaire'}</Text>
                  )}
                </View>
                {savedHere && (
                  <View style={s.resumeBox}>
                    <Text style={s.resumeTitle}>Match en cours</Text>
                    <Text style={s.resumeTxt}>
                      {savedHere.names[1]} {savedHere.results.filter((r) => r === 1).length} – {savedHere.results.filter((r) => r === 2).length} {savedHere.names[2]}, partie {Math.min(savedHere.results.length + 1, MATCH_LENGTH)} sur {MATCH_LENGTH}
                    </Text>
                    <Btn title="Reprendre ce match" variant="dark" onPress={resume} />
                  </View>
                )}
                <Btn
                  title={savedHere ? 'Nouveau match' : 'Commencer'}
                  variant={savedHere ? 'outline' : 'solid'}
                  disabled={isOnline && !online.ready}
                  onPress={() => { if (savedHere) clearOngoing(); start(); }}
                />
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

      {/* Quitter pendant un match : continuer, mettre en pause ou abandonner */}
      <Modal transparent visible={!!leaveAction} animationType="fade" supportedOrientations={['portrait', 'landscape']}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={[s.cardTitle, { fontSize: 22 * k }]}>Une partie est en cours</Text>
            <Text style={s.cardTxt}>
              {isOnline
                ? `Tu es dans la salle ${roomId} contre ${names[online.me === 1 ? 2 : 1]}. Si tu sors, tu pourras revenir depuis l’accueil tant que la salle est ouverte.`
                : `Partie ${Math.min(played + 1, MATCH_LENGTH)} sur ${MATCH_LENGTH}, score ${wins(1)} – ${wins(2)}. Le match est sauvegardé : tu pourras le reprendre depuis l’accueil.`}
            </Text>
            <Btn title="Continuer la partie" onPress={() => setLeaveAction(null)} />
            <Btn title="Sortir, reprendre plus tard" variant="outline" onPress={() => leave(false)} />
            <Btn title={isOnline ? 'Quitter la salle' : 'Abandonner le match'} variant="ghost" size="sm" onPress={() => leave(true)} />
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
                <View key={p} style={[s.tr, matchWinner === p && { backgroundColor: colors.activeBg }]}>
                  <View style={{ flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Mark player={p} size={20} />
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

const useS = makeStyles((colors) => ({
  wrap: { flex: 1, alignItems: 'center' },
  col: { flex: 1, width: '100%', gap: 10 },
  wideArea: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 40, alignItems: 'flex-start' },
  boardArea: { flex: 1, minHeight: 180 },
  panel: { flexGrow: 1, gap: 14 },
  // Tableau des scores
  board: {
    backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10, gap: 8,
  },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  side: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, borderWidth: 2, borderColor: 'transparent',
  },
  sideRight: { flexDirection: 'row-reverse' },
  sideActive: { borderColor: colors.primary, backgroundColor: colors.activeBg },
  pname: { flex: 1, minWidth: 0, fontFamily: fonts.heavy, color: colors.text },
  scoreMid: { alignItems: 'center', paddingHorizontal: 4 },
  scoreBig: { fontFamily: fonts.heavy, color: colors.text, fontVariant: ['tabular-nums'], lineHeight: 30 },
  scoreSep: { color: colors.faint },
  scoreSmall: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  track: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, gap: 10 },
  dots: { flexDirection: 'row', gap: 5, flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  progressTxt: { fontSize: 12, fontFamily: fonts.semi, color: colors.muted },
  // Ligne d'état / résultat
  status: { minHeight: 52, justifyContent: 'center' },
  hint: { textAlign: 'center', fontFamily: fonts.bold, color: colors.text },
  result: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.inverse, borderRadius: 14, paddingVertical: 8, paddingLeft: 16, paddingRight: 8,
  },
  resultDraw: { backgroundColor: colors.muted },
  resultTitle: { color: colors.onInverse, fontSize: 17, fontFamily: fonts.heavy },
  resultWhy: { color: colors.onInverseMuted, fontSize: 13, fontFamily: fonts.regular },
  nextPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.highlight, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12,
  },
  nextTxt: { fontFamily: fonts.heavy, fontSize: 14, color: colors.onHighlight },
  tools: { flexDirection: 'row', gap: 10, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', minHeight: 40 },
  toolsSpacer: { height: 40 },
  keys: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  onlineBox: { gap: 8 },
  offline: { textAlign: 'center', fontSize: 13, fontFamily: fonts.bold, color: colors.danger },
  // Fenêtres
  resumeBox: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 2, borderColor: colors.text, padding: 12, gap: 6 },
  resumeTitle: { fontFamily: fonts.heavy, fontSize: 15, color: colors.text },
  resumeTxt: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  overlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { width: '100%', maxWidth: 400, maxHeight: '100%', backgroundColor: colors.bg, borderRadius: 20, padding: 22, gap: 12 },
  cardTitle: { fontSize: 24, fontFamily: fonts.heavy, textAlign: 'center', color: colors.primary },
  cardTxt: { fontFamily: fonts.regular, fontSize: 15, textAlign: 'center', color: colors.text },
  cardSub: { fontSize: 13, textAlign: 'center', color: colors.muted, fontFamily: fonts.semi },
  names: { gap: 10 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.card, borderRadius: 12, borderWidth: 2, borderColor: colors.border, paddingHorizontal: 12,
  },
  input: { flex: 1, paddingVertical: 12, fontFamily: fonts.semi, fontSize: 17, color: colors.text, minWidth: 0 },
  vs: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, textAlign: 'center' },
  table: { borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.card },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  td: { flex: 1, textAlign: 'center', fontFamily: fonts.regular, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  th: { fontSize: 13, fontFamily: fonts.heavy, color: colors.muted },
}));
