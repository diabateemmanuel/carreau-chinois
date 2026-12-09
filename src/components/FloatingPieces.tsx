// Décor animé : quelques pions qui flottent doucement en arrière-plan (accueil).
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, Platform, Easing } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

const PIECES = [
  { x: '8%', y: '12%', s: 46, c: '#1D1D1F', o: 0.10, d: 5200 },
  { x: '82%', y: '8%', s: 34, c: '#E4572E', o: 0.14, d: 6100 },
  { x: '88%', y: '62%', s: 58, c: '#F3E2BF', o: 0.55, d: 7000 },
  { x: '4%', y: '70%', s: 40, c: '#F2A541', o: 0.25, d: 5600 },
  { x: '50%', y: '90%', s: 28, c: '#1D1D1F', o: 0.08, d: 4800 },
  { x: '70%', y: '30%', s: 22, c: '#2E86AB', o: 0.12, d: 6600 },
];

function Piece({ p, i }: { p: (typeof PIECES)[number]; i: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: p.d, delay: i * 250, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(t, { toValue: 0, duration: p.d, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, p.d, i, reduced]);
  return (
    <Animated.View
      style={{
        position: 'absolute', left: p.x as any, top: p.y as any,
        width: p.s, height: p.s, borderRadius: p.s / 2, backgroundColor: p.c, opacity: p.o,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', i % 2 ? '12deg' : '-12deg'] }) },
        ],
      }}
    />
  );
}

export function FloatingPieces() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {PIECES.map((p, i) => <Piece key={i} p={p} i={i} />)}
    </View>
  );
}
