import { makeStyles, useColors, type Palette } from '../constants/theme';
// Grille du morpion : 9 cases, X et O qui apparaissent avec un petit rebond,
// ligne gagnante tracée par-dessus. Interface identique à l'ancien plateau.
import { useEffect, useRef, useState } from 'react';
import { View, Pressable, Animated, StyleSheet, Platform, Easing, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { COORDS, POINTS, type Point } from '../engine/board';
import type { Cell, Player } from '../engine/game';
import { Mark, MARK_COLORS, MARK_LABEL } from './Mark';
import { useReducedMotion } from '../hooks/useReducedMotion';

const NATIVE = Platform.OS !== 'web';

/** Couleurs des joueurs (utilisées aussi par les cartes et les confettis). */
/** Couleur de chaque joueur dans le thème affiché. */
export const playerColor = (c: Palette, p: Player) => (p === 1 ? c.markX : c.markO);
export const PLAYER_COLORS: Record<Player, { fill: string; border: string }> = {
  1: { fill: MARK_COLORS[1], border: MARK_COLORS[1] },
  2: { fill: MARK_COLORS[2], border: MARK_COLORS[2] },
};

type Props = {
  board: Cell[];
  ids: (number | null)[];   // identité de chaque symbole (pour l'animation d'apparition)
  selected: Point | null;
  targets: Point[];
  winLine: Point[] | null;
  hint?: Point | null;       // case conseillée (bouton indice)
  tips?: { win: Point[]; block: Point[]; best: Point[]; kind: 'forced' | 'trap' | 'safe' | null } | null; // conseils discrets (mode coach)
  turn?: Player;             // joueur dont c'est le tour (pour l'aperçu de l'indice)
  last?: { from: Point | null; to: Point } | null; // dernier coup joué
  disabled?: boolean;
  onPressPoint: (p: Point) => void;
};

export function Board({ board, ids, winLine, hint = null, tips = null, last = null, turn = 1, disabled, onPressPoint }: Props) {
  const colors = useColors();
  const s = useS();
  const [size, setSize] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(Math.floor(Math.min(width, height, 640)));
  };

  const pad = size * 0.06;            // cadre
  const cell = (size - pad * 2) / 3;  // taille d'une case
  const line = Math.max(4, size * 0.022);
  const origin = (p: Point) => ({ x: pad + COORDS[p].x * cell, y: pad + COORDS[p].y * cell });
  const center = (p: Point) => ({ x: pad + (COORDS[p].x + 0.5) * cell, y: pad + (COORDS[p].y + 0.5) * cell });

  return (
    <View style={s.outer} onLayout={onLayout}>
      {size > 0 && (
        <View style={{ width: size, height: size }}>
          {/* Cadre ambre et grille en bois */}
          <Svg width={size} height={size} style={StyleSheet.absoluteFill as any}>
            <Defs>
              <LinearGradient id="cadre" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.boardFrom} />
                <Stop offset="1" stopColor={colors.boardTo} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={size} height={size} rx={size * 0.06} fill="url(#cadre)" />
            <Rect x={pad * 0.45} y={pad * 0.45} width={size - pad * 0.9} height={size - pad * 0.9} rx={size * 0.045} fill={colors.boardInner} />
            {[1, 2].map((i) => (
              <Line key={`v${i}`} x1={pad + cell * i} y1={pad + cell * 0.12} x2={pad + cell * i} y2={size - pad - cell * 0.12}
                stroke={colors.gridLine} strokeWidth={line} strokeLinecap="round" />
            ))}
            {[1, 2].map((i) => (
              <Line key={`h${i}`} x1={pad + cell * 0.12} y1={pad + cell * i} x2={size - pad - cell * 0.12} y2={pad + cell * i}
                stroke={colors.gridLine} strokeWidth={line} strokeLinecap="round" />
            ))}
          </Svg>

          {/* Cases */}
          {POINTS.map((p) => {
            const o = origin(p);
            const owner = board[p];
            const isLast = last?.to === p;
            return (
              <Pressable
                key={p}
                disabled={disabled || owner !== null}
                onPress={() => onPressPoint(p)}
                accessibilityRole="button"
                accessibilityLabel={`Case ${p + 1}${owner ? `, ${MARK_LABEL[owner]}` : ', libre'}`}
                style={(st: any) => [
                  s.cell,
                  { left: o.x + line, top: o.y + line, width: cell - line * 2, height: cell - line * 2, borderRadius: cell * 0.14 },
                  Platform.OS === 'web' && ({ cursor: disabled || owner ? 'default' : 'pointer' } as any),
                  st.hovered && !disabled && !owner && s.hover,
                  isLast && s.last,
                  hint === p && s.hint,
                ]}
              >
                {owner ? (
                  <MarkView key={ids[p] ?? p} player={owner} size={cell * 0.78} win={!!winLine?.includes(p)} />
                ) : hint === p ? (
                  <View style={{ opacity: 0.35 }}><Mark player={turn} size={cell * 0.6} color="#B8860B" /></View>
                ) : tips && (tips.win.includes(p) || tips.block.includes(p) || tips.best.includes(p)) ? (
                  // Point discret : vert = gagne tout de suite, rouge = à bloquer, or = victoire assurée,
                  // bleu = tend le plus de pièges à l'adversaire, gris = évite de perdre.
                  <View
                    style={[
                      s.tip,
                      { width: cell * 0.17, height: cell * 0.17, borderRadius: cell * 0.085, borderWidth: Math.max(2, cell * 0.025) },
                      tips.win.includes(p) ? s.tipWin : tips.block.includes(p) ? s.tipBlock : tips.kind === 'forced' ? s.tipForced : tips.kind === 'trap' ? s.tipTrap : s.tipBest,
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}

          {/* Ligne gagnante */}
          {winLine && winLine.length === 3 && <WinStroke from={center(winLine[0])} to={center(winLine[2])} size={size} width={line * 2.2} />}
        </View>
      )}
    </View>
  );
}

/** Symbole qui apparaît avec un rebond, puis pulse s'il fait partie de la ligne gagnante. */
function MarkView({ player, size, win }: { player: Player; size: number; win: boolean }) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;     // apparition 0 -> 1
  const beat = useRef(new Animated.Value(1)).current;                // pulsation 1 <-> 1.1
  useEffect(() => {
    if (reduced) { v.setValue(1); return; }
    const intro = Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: NATIVE });
    intro.start();
    return () => intro.stop();
  }, [v, reduced]);
  useEffect(() => {
    if (!win || reduced) { beat.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 1.1, duration: 380, useNativeDriver: NATIVE }),
      Animated.timing(beat, { toValue: 1, duration: 380, useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [beat, win, reduced]);
  return (
    <Animated.View
      style={{
        transform: [
          { scale: Animated.multiply(v, beat) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [player === 1 ? '-45deg' : '0deg', '0deg'], extrapolate: 'clamp' }) },
        ],
        opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
      }}
    >
      <Mark player={player} size={size} />
    </Animated.View>
  );
}

/** Trait qui barre les 3 symboles alignés, tracé de gauche à droite. */
function WinStroke({ from, to, size, width }: { from: { x: number; y: number }; to: { x: number; y: number }; size: number; width: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const p = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const [k, setK] = useState(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    const id = p.addListener(({ value }) => setK(value));
    Animated.timing(p, { toValue: 1, duration: 420, delay: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => p.removeListener(id);
  }, [p, reduced]);
  // On prolonge un peu le trait au-delà des centres.
  const dx = to.x - from.x, dy = to.y - from.y;
  const ext = 0.18;
  const a = { x: from.x - dx * ext, y: from.y - dy * ext };
  const b = { x: to.x + dx * ext, y: to.y + dy * ext };
  const end = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill as any} pointerEvents="none">
      <Line x1={a.x} y1={a.y} x2={end.x} y2={end.y} stroke={colors.accent} strokeOpacity={0.75} strokeWidth={width} strokeLinecap="round" />
    </Svg>
  );
}

const useS = makeStyles((colors) => ({
  outer: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%' },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  hover: { backgroundColor: colors.hover },
  last: { backgroundColor: colors.lastMove },
  hint: { backgroundColor: colors.hint },
  tip: { position: 'absolute', right: '10%', bottom: '10%', borderColor: colors.boardInner },
  tipWin: { backgroundColor: colors.success },
  tipBlock: { backgroundColor: colors.danger },
  tipBest: { backgroundColor: colors.muted },
  tipForced: { backgroundColor: '#D4A017' },
  tipTrap: { backgroundColor: colors.secondary },
}));
