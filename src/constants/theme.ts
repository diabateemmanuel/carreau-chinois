// Jetons de design : 2 palettes (clair / sombre), police, tailles.
import { StyleSheet, useColorScheme } from 'react-native';
import { useSettings } from '../store/settings';

const light = {
  bg: '#FFF7E8',        // crème
  sand: '#F4E9D6',      // crème plus soutenu (fonds secondaires)
  card: '#FFFFFF',
  primary: '#E4572E',   // terracotta (actions principales)
  primaryDark: '#A93A18',
  secondary: '#2E86AB', // bleu (information)
  accent: '#F3A712',    // ambre
  board: '#F2A541',
  wood: '#9A5B2E',
  text: '#1D1D1F',      // encre
  muted: '#6B6358',
  border: '#EADFCB',
  success: '#2E9E57',
  danger: '#A93A18',
  // Rôles précis
  onPrimary: '#FFFFFF',     // texte sur fond terracotta
  inverse: '#1D1D1F',       // fond sombre (boutons « dark », bandeau de résultat)
  onInverse: '#FFFFFF',     // texte sur ce fond
  onInverseMuted: '#E8DCC6',
  faint: '#B9AE9B',         // textes très discrets, nuls
  activeBg: '#FFE9DF',      // fond du joueur dont c'est le tour
  highlight: '#FFE066',     // jaune (bouton Suivante)
  onHighlight: '#1D1D1F',
  overlay: 'rgba(0,0,0,0.55)',
  boardInner: '#FFF7E8',    // intérieur de la grille
  boardFrom: '#F6B85A',     // dégradé du cadre
  boardTo: '#E9962F',
  gridLine: '#9A5B2E',
  markX: '#1D1D1F',
  markO: '#E4572E',
  hover: 'rgba(242,165,65,0.16)',
  lastMove: 'rgba(242,165,65,0.12)',
  hint: 'rgba(255,224,102,0.35)',
  subtle: 'rgba(29,29,31,0.06)',
  switchOff: '#D9CFBD',
};

export type Palette = typeof light;
export type Scheme = 'light' | 'dark';

const dark: Palette = {
  bg: '#16130F',        // brun très sombre, chaud (pas un noir bleuté)
  sand: '#231E18',
  card: '#2A241D',
  primary: '#F0663B',
  primaryDark: '#FF9B73',
  secondary: '#5BAFD6',
  accent: '#F3A712',
  board: '#D88E36',
  wood: '#C9A27A',
  text: '#F4EBDD',
  muted: '#AFA391',
  border: '#3B332A',
  success: '#4CC47A',
  danger: '#FF8F6B',
  onPrimary: '#FFFFFF',
  inverse: '#F4EBDD',
  onInverse: '#16130F',
  onInverseMuted: '#5C5245',
  faint: '#6F6556',
  activeBg: '#3A2419',
  highlight: '#FFE066',
  onHighlight: '#1D1D1F',
  overlay: 'rgba(0,0,0,0.7)',
  boardInner: '#211C16',
  boardFrom: '#D99A45',
  boardTo: '#B8701F',
  gridLine: '#C9A27A',
  markX: '#F4EBDD',
  markO: '#F0663B',
  hover: 'rgba(242,165,65,0.14)',
  lastMove: 'rgba(242,165,65,0.12)',
  hint: 'rgba(255,224,102,0.22)',
  subtle: 'rgba(255,255,255,0.06)',
  switchOff: '#4A4137',
};

export const palettes: Record<Scheme, Palette> = { light, dark };

/** Thème affiché : choix de l'utilisateur, ou celui de l'appareil en mode automatique. */
export function useScheme(): Scheme {
  const pref = useSettings().theme;
  const system = useColorScheme();
  if (pref === 'light' || pref === 'dark') return pref;
  return system === 'dark' ? 'dark' : 'light';
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

/** Feuille de styles qui suit le thème : const useS = makeStyles((colors) => ({ ... })); puis const s = useS(); */
export function makeStyles<T extends Record<string, any>>(fn: (c: Palette) => T) {
  const cache: Partial<Record<Scheme, T>> = {};
  return function useStyles(): T {
    const scheme = useScheme();
    return (cache[scheme] ??= StyleSheet.create(fn(palettes[scheme])) as T);
  };
}

export const radius = 14;

// Bricolage Grotesque (Google Fonts, licence OFL : usage commercial libre).
export const fonts = {
  regular: 'BricolageGrotesque_400Regular',
  semi: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
  heavy: 'BricolageGrotesque_800ExtraBold',
};

// Échelle typographique (rapport ~1,25).
export const type = {
  display: { fontFamily: fonts.heavy, fontSize: 40, letterSpacing: -1.2, lineHeight: 42 },
  title: { fontFamily: fonts.heavy, fontSize: 26, letterSpacing: -0.6, lineHeight: 30 },
  heading: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
};
