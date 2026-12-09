// Fait "respirer" doucement un élément (ex. la carte du joueur dont c'est le tour).
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Easing, type ViewStyle } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

export function Pulse({ on, children, style, amount = 0.03 }: { on: boolean; children: ReactNode; style?: any; amount?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!on || reduced) { t.stopAnimation(); Animated.timing(t, { toValue: 0, duration: 150, useNativeDriver: Platform.OS !== 'web' }).start(); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(t, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [on, reduced, t]);
  return (
    <Animated.View style={[style as ViewStyle, { transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + amount] }) }] }]}>
      {children}
    </Animated.View>
  );
}
