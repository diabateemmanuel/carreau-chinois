// Apparition douce (fondu + léger zoom) pour les bandeaux et fenêtres.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, type ViewStyle } from 'react-native';

export function FadeIn({ children, style, duration = 180 }: { children: ReactNode; style?: ViewStyle; duration?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [v, duration]);
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}
