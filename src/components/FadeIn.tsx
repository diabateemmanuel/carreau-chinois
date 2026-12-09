// Apparition douce (fondu + glissement + léger zoom), avec délai possible pour les entrées en cascade.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, type ViewStyle } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

type Props = {
  children: ReactNode;
  style?: ViewStyle | ViewStyle[];
  duration?: number;
  delay?: number;
  from?: number;    // décalage vertical de départ (px)
  scale?: number;   // échelle de départ
};

export function FadeIn({ children, style, duration = 260, delay = 0, from = 0, scale = 0.94 }: Props) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { v.setValue(1); return; }
    const a = Animated.timing(v, { toValue: 1, duration, delay, useNativeDriver: Platform.OS !== 'web' });
    a.start();
    return () => a.stop();
  }, [v, duration, delay, reduced]);
  return (
    <Animated.View
      style={[
        style as any,
        {
          opacity: v,
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [scale, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
