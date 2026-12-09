// Jetons de design : couleurs (identité inchangée), police, tailles.
export const colors = {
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
};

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
