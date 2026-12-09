// Petite pluie de confettis pour fêter une victoire.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View, Platform, Easing } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

const COLORS = ['#E4572E', '#F2A541', '#FFE066', '#1D1D1F', '#F3E2BF', '#2E86AB'];

export function Confetti({ count = 28, colors = COLORS }: { count?: number; colors?: string[] }) {
  const reduced = useReducedMotion();
  const t = useRef(new Animated.Value(0)).current;
  const parts = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      x: Math.random() * 100,
      drift: (Math.random() - 0.5) * 120,
      size: 6 + Math.random() * 7,
      rot: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
      delay: Math.random() * 0.25,
      color: colors[i % colors.length],
      round: Math.random() > 0.6,
    })),
    [count, colors],
  );
  useEffect(() => {
    if (reduced) return;
    const a = Animated.timing(t, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    a.start();
    return () => a.stop();
  }, [t, reduced]);
  if (reduced) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {parts.map((p, i) => {
        const prog = t.interpolate({ inputRange: [p.delay, 1], outputRange: [0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', left: `${p.x}%` as any, top: -20,
              width: p.size, height: p.round ? p.size : p.size * 0.45, borderRadius: p.round ? p.size / 2 : 2,
              backgroundColor: p.color,
              opacity: prog.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateY: prog.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }) },
                { translateX: prog.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                { rotate: prog.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.rot}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}
