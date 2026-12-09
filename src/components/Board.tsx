// Plateau interactif : lignes en SVG, pions animés (ils glissent d'un point à l'autre),
// et une couche de zones tactiles par-dessus.
import { useEffect, useRef, useState } from 'react';
import { View, Pressable, Animated, StyleSheet, Platform, type LayoutChangeEvent } from 'react-native';

// Animations natives sur téléphone, en JavaScript sur le Web (plus fiable).
const NATIVE = Platform.OS !== 'web';
import Svg, { Circle, Line, Rect, Defs, LinearGradient, Stop } from 'react-native-svg';
import { COORDS, EDGES, POINTS, type Point } from '../engine/board';
import type { Cell, Player } from '../engine/game';
import { colors } from '../constants/theme';

export const PLAYER_COLORS: Record<Player, { fill: string; border: string }> = {
  1: { fill: '#1D1D1F', border: '#000000' },   // noir
  2: { fill: '#F3E2BF', border: '#B08A4E' },   // bois clair
};

type Props = {
  board: Cell[];
  ids: (number | null)[];   // identité de chaque pion, pour l'animation de glissement
  selected: Point | null;
  targets: Point[];
  winLine: Point[] | null;
  hint?: Point | null;                          // point conseillé (bouton indice)
  last?: { from: Point | null; to: Point } | null; // dernier coup joué
  disabled?: boolean;
  onPressPoint: (p: Point) => void;
};

export function Board({ board, ids, selected, targets, winLine, hint = null, last = null, disabled, onPressPoint }: Props) {
  const [size, setSize] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize(Math.floor(Math.min(width, height, 680)));
  };

  const pad = size * 0.13;
  const step = (size - 2 * pad) / 2;
  const pos = (p: Point) => ({ x: pad + COORDS[p].x * step, y: pad + COORDS[p].y * step });
  const piece = size * 0.15;
  const dot = size * 0.055;
  const onWin = (p: Point) => !!winLine?.includes(p);

  // Liste des pions présents : id -> point
  const pieces = POINTS.filter((p) => board[p] !== null && ids[p] !== null).map((p) => ({
    id: ids[p] as number,
    point: p,
    player: board[p] as Player,
  }));

  return (
    <View style={s.outer} onLayout={onLayout}>
      {size > 0 && (
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size}>
            {/* Cadre ambre et plateau en bois, avec un léger relief */}
            <Defs>
              <LinearGradient id="cadre" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#F6B85A" />
                <Stop offset="1" stopColor="#E9962F" />
              </LinearGradient>
              <LinearGradient id="bois" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#A9653A" />
                <Stop offset="1" stopColor="#8A4F26" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={size} height={size} rx={size * 0.05} fill="url(#cadre)" />
            <Rect x={size * 0.012} y={size * 0.012} width={size * 0.976} height={size * 0.976} rx={size * 0.045}
              fill="none" stroke="#FFFFFF" strokeOpacity={0.25} strokeWidth={size * 0.006} />
            <Rect x={pad} y={pad} width={step * 2} height={step * 2} fill="url(#bois)" stroke="#5A3218" strokeWidth={size * 0.012} />
            {EDGES.map(([a, b]) => {
              const A = pos(a), B = pos(b);
              const win = onWin(a) && onWin(b);
              return (
                <Line
                  key={`${a}-${b}`}
                  x1={A.x} y1={A.y} x2={B.x} y2={B.y}
                  stroke={win ? '#FFE066' : '#3B1F0D'}
                  strokeWidth={win ? size * 0.022 : size * 0.01}
                  strokeLinecap="round"
                />
              );
            })}
            {/* Dernier coup : cercle discret au départ et sous le pion arrivé */}
            {last?.from != null && (
              <Circle cx={pos(last.from).x} cy={pos(last.from).y} r={piece * 0.42}
                fill="none" stroke="#F3D9A4" strokeOpacity={0.7} strokeWidth={size * 0.006} strokeDasharray={`${size * 0.012},${size * 0.012}`} />
            )}
            {last && (
              <Circle cx={pos(last.to).x} cy={pos(last.to).y} r={piece * 0.66}
                fill="#FFE9B0" fillOpacity={0.28} />
            )}
          </Svg>

          {/* Points vides et destinations possibles */}
          {POINTS.map((p) => {
            if (board[p] !== null) return null;
            const { x, y } = pos(p);
            const t = targets.includes(p) || hint === p;
            const d = t ? dot * 1.9 : dot;
            return (
              <View
                key={`dot-${p}`}
                pointerEvents="none"
                style={{
                  position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2,
                  backgroundColor: hint === p ? '#FFE066' : t ? '#7BE07B' : '#2A1608',
                  borderWidth: t ? 3 : 0, borderColor: hint === p ? '#B8860B' : '#2E7D32',
                }}
              />
            );
          })}

          {/* Pions */}
          {pieces.map((pc) => (
            <PieceView
              key={pc.id}
              player={pc.player}
              size={piece}
              at={pos(pc.point)}
              selected={selected === pc.point}
              win={onWin(pc.point)}
              boardSize={size}
            />
          ))}

          {/* Zones tactiles */}
          {POINTS.map((p) => {
            const { x, y } = pos(p);
            const hit = piece * 1.25;
            const owner = board[p];
            return (
              <Pressable
                key={`hit-${p}`}
                disabled={disabled}
                onPress={() => onPressPoint(p)}
                accessibilityRole="button"
                accessibilityLabel={`Point ${p + 1}${owner ? `, pion ${owner === 1 ? 'noir' : 'bois'}` : ', libre'}`}
                style={(st: any) => [
                  s.hit,
                  { left: x - hit / 2, top: y - hit / 2, width: hit, height: hit, borderRadius: hit / 2 },
                  Platform.OS === 'web' && ({ cursor: disabled ? 'default' : 'pointer' } as any),
                  st.hovered && !disabled && !owner && s.hover,
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

type PieceProps = {
  player: Player;
  size: number;
  at: { x: number; y: number };
  selected: boolean;
  win: boolean;
  boardSize: number;
};

function PieceView({ player, size, at, selected, win, boardSize }: PieceProps) {
  const xy = useRef(new Animated.ValueXY({ x: at.x - size / 2, y: at.y - size / 2 })).current;
  // Chute : le pion arrive d'au-dessus et rebondit en se posant.
  const drop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(drop, { toValue: 0, friction: 5, tension: 90, useNativeDriver: NATIVE }).start();
  }, [drop]);
  const scale = useRef(new Animated.Value(0.7)).current;
  const lastBoard = useRef(boardSize);


  // Glissement vers le nouveau point (saut direct si le plateau a changé de taille)
  useEffect(() => {
    const to = { x: at.x - size / 2, y: at.y - size / 2 };
    if (lastBoard.current !== boardSize) {
      lastBoard.current = boardSize;
      xy.setValue(to);
      return;
    }
    Animated.spring(xy, { toValue: to, friction: 7, tension: 70, useNativeDriver: NATIVE }).start();
  }, [at.x, at.y, size, boardSize, xy]);

  // Apparition, sélection et pulsation de la ligne gagnante : une seule animation à la fois.
  useEffect(() => {
    const settle = Animated.spring(scale, { toValue: selected ? 1.15 : 1, friction: 5, useNativeDriver: NATIVE });
    if (!win) {
      settle.start();
      return () => settle.stop();
    }
    const pulse = Animated.sequence([
      settle,
      Animated.loop(
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.12, duration: 420, useNativeDriver: NATIVE }),
          Animated.timing(scale, { toValue: 1, duration: 420, useNativeDriver: NATIVE }),
        ]),
      ),
    ]);
    pulse.start();
    return () => pulse.stop();
  }, [selected, win, scale]);

  const c = PLAYER_COLORS[player];
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: 0, top: 0,
        width: size, height: size, borderRadius: size / 2,
        backgroundColor: c.fill,
        borderWidth: win || selected ? 4 : 2,
        borderColor: win ? '#FFE066' : selected ? colors.secondary : c.border,
        transform: [
          { translateX: xy.x },
          { translateY: xy.y },
          { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 1.3] }) },
          { scale },
        ],
        opacity: drop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
        shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      }}
    />
  );
}

const s = StyleSheet.create({
  outer: { flex: 1, alignItems: 'center', justifyContent: 'center', width: '100%' },
  hit: { position: 'absolute' },
  hover: { backgroundColor: 'rgba(255,233,176,0.28)', borderWidth: 3, borderColor: 'rgba(255,233,176,0.85)' },
});
