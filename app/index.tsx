// Accueil : le plateau joue en direct (élément fort), accroche, actions, liens.
import { View, Text, Image, StyleSheet, Pressable, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn } from '../src/components/Btn';
import { FadeIn } from '../src/components/FadeIn';
import { DemoBoard } from '../src/components/DemoBoard';
import { useLayout } from '../src/hooks/useLayout';
import { fonts, makeStyles } from '../src/constants/theme';
import { useState } from 'react';
import { useOngoing, clearOngoing, ongoingLabel, type Ongoing } from '../src/store/ongoing';
import { Mark } from '../src/components/Mark';

const web = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const s = useS();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      hitSlop={6}
      style={(st: any) => [s.link, web, st.hovered && s.linkHover, st.pressed && { opacity: 0.7 }]}
    >
      <Text style={s.linkTxt}>{label}</Text>
    </Pressable>
  );
}

/** Rappel d'un match en cours, avec Reprendre / Abandonner (confirmation en 2 temps). */
function OngoingBanner({ o }: { o: Ongoing }) {
  const s = useS();
  const [sure, setSure] = useState(false);
  const w1 = o.results.filter((r) => r === 1).length;
  const w2 = o.results.filter((r) => r === 2).length;
  const resume = () =>
    o.mode === 'online'
      ? router.push(`/game/${o.code}`)
      : router.push({ pathname: '/game/[id]', params: o.mode === 'ai' ? { id: 'ai', level: o.level!, reprendre: '1' } : { id: 'local', reprendre: '1' } });
  return (
    <View style={s.ongoing} accessibilityRole="summary">
      <View style={s.ongoingHead}>
        <View style={s.ongoingDot} />
        <Text style={s.ongoingTitle}>Partie en cours</Text>
      </View>
      <Text style={s.ongoingWhat}>{ongoingLabel(o)}</Text>
      {o.mode !== 'online' && (
        <View style={s.ongoingScore}>
          <Mark player={1} size={14} />
          <Text style={s.ongoingTxt} numberOfLines={1}>{o.names[1]} {w1} – {w2} {o.names[2]}</Text>
          <Mark player={2} size={14} />
          <Text style={s.ongoingMuted}>· partie {Math.min(o.results.length + 1, 10)} sur 10</Text>
        </View>
      )}
      {sure ? (
        <View style={s.ongoingBtns}>
          <Text style={[s.ongoingTxt, { flexBasis: '100%' }]}>Abandonner ce match ? Il ne sera pas enregistré.</Text>
          <Btn title="Oui, abandonner" size="sm" variant="dark" onPress={clearOngoing} />
          <Btn title="Non" size="sm" variant="ghost" onPress={() => setSure(false)} />
        </View>
      ) : (
        <View style={s.ongoingBtns}>
          <Btn title="Reprendre" size="sm" onPress={resume} />
          <Btn title={o.mode === 'online' ? 'Oublier' : 'Abandonner'} size="sm" variant="ghost" onPress={() => setSure(true)} />
        </View>
      )}
    </View>
  );
}

export default function Home() {
  const s = useS();
  const ongoing = useOngoing();
  const { wide, width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const boardSize = wide ? Math.min(480, width * 0.42, height * 0.72) : Math.min(width - 48, 300, height * 0.36);

  const intro = (
    <View style={[s.intro, wide && { maxWidth: 440 }]}>
      <Text style={[s.headline, wide && s.headlineWide]} accessibilityRole="header">
        Trois X ou trois O alignés, et c’est gagné.
      </Text>
      <Text style={[s.lead, !wide && { textAlign: 'center' }]}>
        Le morpion, en mieux : à deux sur le même écran, contre l’ordi en trois niveaux, ou en ligne avec un ami et le chat vocal.
      </Text>
    </View>
  );

  const actions = (
    <View style={[s.actions, wide && { maxWidth: 400 }]}>
      {ongoing && <OngoingBanner o={ongoing} />}
      <Btn title="Jouer à deux" onPress={() => router.push('/game/local')} />
      <Btn title="Jouer contre l’ordi" variant="dark" onPress={() => router.push('/ai')} />
      <Btn title="Jouer en ligne" variant="outline" onPress={() => router.push('/lobby')} />
      <View style={[s.links, !wide && { justifyContent: 'center' }]}>
        <TextLink label="Règles" onPress={() => router.push('/rules')} />
        <TextLink label="Statistiques" onPress={() => router.push('/stats')} />
        <TextLink label="Réglages" onPress={() => router.push('/settings')} />
      </View>
    </View>
  );

  return (
    <View style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Marque */}
      <View style={[s.brandBar, wide && { paddingHorizontal: 40 }]}>
        <Image source={require('../assets/images/icon.png')} style={s.logo} accessibilityLabel="" />
        <Text style={s.brand}>Carreau Chinois</Text>
      </View>

      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <View style={[s.main, wide ? s.mainWide : s.mainNarrow]}>
        {wide ? (
          <>
            <View style={s.col}>
              <FadeIn from={12}>{intro}</FadeIn>
              <FadeIn delay={120} from={12}>{actions}</FadeIn>
            </View>
            <FadeIn delay={60} scale={0.96}>
              <View style={s.stage}><DemoBoard size={boardSize} /></View>
            </FadeIn>
          </>
        ) : (
          <>
            <FadeIn from={10}>{intro}</FadeIn>
            <FadeIn delay={60} scale={0.96}><View style={s.stage}><DemoBoard size={boardSize} /></View></FadeIn>
            <FadeIn delay={120} from={10}>{actions}</FadeIn>
          </>
        )}
      </View>

      {/* Pied de page */}
      <View style={[s.footer, wide && { paddingHorizontal: 40, justifyContent: 'space-between' }]}>
        <Text style={s.footTxt}>© {new Date().getFullYear()} Carreau Chinois</Text>
        <Pressable onPress={() => router.push('/legal')} accessibilityRole="link" style={(st: any) => [s.footLink, web, st.hovered && s.linkHover]}>
          <Text style={s.footLinkTxt}>Confidentialité et mentions</Text>
        </Pressable>
      </View>
      </ScrollView>
    </View>
  );
}

const useS = makeStyles((colors) => ({
  ongoing: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 2, borderColor: colors.text, padding: 14, gap: 6, marginBottom: 6 },
  ongoingHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ongoingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary },
  ongoingTitle: { fontFamily: fonts.heavy, fontSize: 16, color: colors.text },
  ongoingWhat: { fontFamily: fonts.semi, fontSize: 14, color: colors.text },
  ongoingScore: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  ongoingTxt: { fontFamily: fonts.regular, fontSize: 14, color: colors.text, flexShrink: 1 },
  ongoingMuted: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  ongoingBtns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  page: { flex: 1, backgroundColor: colors.bg },
  brandBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 14 },
  logo: { width: 34, height: 34, borderRadius: 9 },
  brand: { fontFamily: fonts.heavy, fontSize: 18, color: colors.text, letterSpacing: -0.3 },
  main: { flex: 1, alignSelf: 'center', width: '100%' },
  mainWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 64, maxWidth: 1120, paddingHorizontal: 40 },
  mainNarrow: { alignItems: 'center', justifyContent: 'center', gap: 22, paddingHorizontal: 24, paddingVertical: 12, maxWidth: 480 },
  col: { gap: 28, flexShrink: 1 },
  intro: { gap: 12, alignItems: 'stretch' },
  headline: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 33, letterSpacing: -1, color: colors.text, textAlign: 'center' },
  headlineWide: { fontSize: 52, lineHeight: 54, letterSpacing: -2, textAlign: 'left' },
  lead: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.muted },
  actions: { gap: 12, width: '100%' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  link: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8 },
  linkHover: { backgroundColor: colors.sand },
  linkTxt: { fontFamily: fonts.semi, fontSize: 15, color: colors.text, textDecorationLine: 'underline', textDecorationColor: colors.border },
  stage: {
    padding: 10, borderRadius: 26, backgroundColor: colors.sand,
    shadowColor: colors.wood, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 },
  },
  footer: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12,
    paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border,
  },
  footTxt: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  footLink: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 6, borderRadius: 6 },
  footLinkTxt: { fontFamily: fonts.semi, fontSize: 13, color: colors.text, textDecorationLine: 'underline' },
}));
