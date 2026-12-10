// Symboles du morpion : X (joueur 1, encre) et O (joueur 2, terracotta), dessinés en SVG.
import Svg, { Path, Circle } from 'react-native-svg';
import type { Player } from '../engine/game';
import { useColors } from '../constants/theme';

export const MARK_COLORS: Record<Player, string> = { 1: '#1D1D1F', 2: '#E4572E' };
export const MARK_LABEL: Record<Player, string> = { 1: 'X', 2: 'O' };

export function Mark({ player, size, color }: { player: Player; size: number; color?: string }) {
  const colors = useColors();
  const c = color ?? (player === 1 ? colors.markX : colors.markO);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {player === 1 ? (
        <Path d="M22 22 L78 78 M78 22 L22 78" stroke={c} strokeWidth={15} strokeLinecap="round" fill="none" />
      ) : (
        <Circle cx={50} cy={50} r={29} stroke={c} strokeWidth={14} fill="none" />
      )}
    </Svg>
  );
}
