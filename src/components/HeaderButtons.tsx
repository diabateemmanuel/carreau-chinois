// Boutons de la barre du haut, bien visibles : retour (à gauche) et Accueil (à droite).
import { fonts } from '../constants/theme';
import { Pressable, Text, StyleSheet, Platform } from 'react-native';
import { Icon } from './Icon';
import { goBack, goHome } from '../utils/nav';

const web = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

export function HeaderBack() {
  return (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Retour"
      hitSlop={8}
      style={(st: any) => [s.back, web, st.hovered && s.hover, st.pressed && s.pressed]}
    >
      <Icon name="back" size={20} color="#1D1D1F" />
    </Pressable>
  );
}

export function HeaderHome() {
  return (
    <Pressable
      onPress={goHome}
      accessibilityRole="button"
      accessibilityLabel="Retour à l'accueil"
      hitSlop={6}
      style={(st: any) => [s.home, web, st.hovered && s.homeHover, st.pressed && s.pressed]}
    >
      <Icon name="home" size={16} color="#FFFFFF" />
      <Text style={s.homeTxt}>Accueil</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  back: {
    width: 40, height: 40, borderRadius: 20, marginLeft: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4E9D6',
  },
  hover: { backgroundColor: '#EADFCB' },
  home: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 12,
    backgroundColor: '#E4572E', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20,
  },
  homeHover: { backgroundColor: '#C9481F' },
  homeTxt: { color: '#FFFFFF', fontFamily: fonts.heavy, fontSize: 14 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
});
