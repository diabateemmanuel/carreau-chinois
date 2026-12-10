// Boutons de la barre du haut, bien visibles : retour (à gauche) et Accueil (à droite).
import { fonts, makeStyles, useColors } from '../constants/theme';
import { Pressable, Text, StyleSheet, Platform } from 'react-native';
import { Icon } from './Icon';
import { goBack, goHome } from '../utils/nav';

const web = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

export function HeaderBack() {
  const colors = useColors();
  const s = useS();
  return (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Retour"
      hitSlop={8}
      style={(st: any) => [s.back, web, st.hovered && s.hover, st.pressed && s.pressed]}
    >
      <Icon name="back" size={20} color={colors.text} />
    </Pressable>
  );
}

export function HeaderHome() {
  const colors = useColors();
  const s = useS();
  return (
    <Pressable
      onPress={goHome}
      accessibilityRole="button"
      accessibilityLabel="Retour à l'accueil"
      hitSlop={6}
      style={(st: any) => [s.home, web, st.hovered && s.homeHover, st.pressed && s.pressed]}
    >
      <Icon name="home" size={16} color={colors.onPrimary} />
      <Text style={s.homeTxt}>Accueil</Text>
    </Pressable>
  );
}

const useS = makeStyles((colors) => ({
  back: {
    width: 40, height: 40, borderRadius: 20, marginLeft: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand,
  },
  hover: { backgroundColor: colors.border },
  home: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 12,
    backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20,
  },
  homeHover: { backgroundColor: colors.primaryDark },
  homeTxt: { color: colors.onPrimary, fontFamily: fonts.heavy, fontSize: 14 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
}));
