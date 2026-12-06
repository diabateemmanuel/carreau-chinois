import Svg, { Path, Rect } from 'react-native-svg';

export type IconName = 'play' | 'pause' | 'next' | 'minus' | 'plus';

export function Icon({ name, size = 18, color = '#fff' }: { name: IconName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'play' && <Path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" fill={color} />}
      {name === 'pause' && (
        <>
          <Rect x={5.5} y={4} width={4.5} height={16} rx={1.2} fill={color} />
          <Rect x={14} y={4} width={4.5} height={16} rx={1.2} fill={color} />
        </>
      )}
      {name === 'next' && (
        <>
          <Path d="M4 5.2v13.6a.9.9 0 0 0 1.4.75L15 12.75a.9.9 0 0 0 0-1.5L5.4 4.45A.9.9 0 0 0 4 5.2z" fill={color} />
          <Rect x={16.5} y={4.5} width={3.5} height={15} rx={1} fill={color} />
        </>
      )}
      {name === 'minus' && <Rect x={4} y={10.5} width={16} height={3} rx={1.5} fill={color} />}
      {name === 'plus' && (
        <>
          <Rect x={4} y={10.5} width={16} height={3} rx={1.5} fill={color} />
          <Rect x={10.5} y={4} width={3} height={16} rx={1.5} fill={color} />
        </>
      )}
    </Svg>
  );
}
