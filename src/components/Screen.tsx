import { makeStyles } from '../constants/theme';
// Conteneur commun : centre le contenu, limite la largeur sur grand écran,
// respecte les zones sûres (encoche, barre de navigation) et défile si l'écran est trop petit.
import type { ReactNode } from 'react';
import { ScrollView, View, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn } from './FadeIn';

type Props = {
  children: ReactNode;
  maxWidth?: number;
  center?: boolean;
  style?: ViewStyle;
};

export function Screen({ children, maxWidth = 460, center = true, style }: Props) {
  const s = useS();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[
        s.scroll,
        center && { justifyContent: 'center' },
        { paddingBottom: Math.max(insets.bottom, 16), paddingLeft: insets.left, paddingRight: insets.right },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <FadeIn from={14} scale={0.98} style={[s.inner, { maxWidth }, style as any]}>{children}</FadeIn>
    </ScrollView>
  );
}

const useS = makeStyles((colors) => ({
  scroll: { flexGrow: 1, alignItems: 'center', paddingTop: 16 },
  inner: { width: '100%', paddingHorizontal: 20 },
}));
