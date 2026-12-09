import Svg, { Path, Rect, Line } from 'react-native-svg';

export type IconName = 'play' | 'pause' | 'next' | 'minus' | 'plus' | 'mic' | 'micOff' | 'speaker' | 'speakerOff' | 'undo' | 'bulb' | 'home' | 'back';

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
      {(name === 'mic' || name === 'micOff') && (
        <>
          <Rect x={9} y={3} width={6} height={11} rx={3} fill={color} />
          <Path d="M6 11a6 6 0 0 0 12 0" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
          <Rect x={11} y={17} width={2} height={4} rx={1} fill={color} />
          {name === 'micOff' && <Line x1={4} y1={3} x2={20} y2={21} stroke={color} strokeWidth={2.2} strokeLinecap="round" />}
        </>
      )}
      {(name === 'speaker' || name === 'speakerOff') && (
        <>
          <Path d="M4 9h4l5-4v14l-5-4H4z" fill={color} />
          {name === 'speaker' ? (
            <Path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
          ) : (
            <Path d="M16 9l5 6M21 9l-5 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
          )}
        </>
      )}
      {name === 'undo' && (
        <>
          <Path d="M9 7H15a5 5 0 0 1 0 10H8" stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <Path d="M9 3L5 7l4 4" stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {name === 'bulb' && (
        <>
          <Path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" fill={color} />
          <Rect x={9} y={17.5} width={6} height={2} rx={1} fill={color} />
          <Rect x={10} y={20.5} width={4} height={1.6} rx={0.8} fill={color} />
        </>
      )}
      {name === 'home' && (
        <Path d="M3 11.5L12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill={color} />
      )}
      {name === 'back' && (
        <Path d="M15 5l-7 7 7 7" stroke={color} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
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
