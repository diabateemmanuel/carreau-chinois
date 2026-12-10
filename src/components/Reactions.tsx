// Réactions rapides (parties en ligne) : barre de choix + bulle qui s'affiche sur la carte du joueur.
import { useEffect, useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet, Platform, View } from 'react-native';
import { FadeIn } from './FadeIn';
import { REACTIONS, reactionText, type ReactionCode } from '../services/online';
import { fonts, makeStyles } from '../constants/theme';

const web = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

export function ReactionBar({ onSend }: { onSend: (c: ReactionCode) => void }) {
  const s = useS();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bar} accessibilityLabel="Réactions rapides">
      {REACTIONS.map((r) => (
        <Pressable
          key={r.code}
          onPress={() => onSend(r.code)}
          accessibilityRole="button"
          accessibilityLabel={`Envoyer : ${r.text}`}
          style={(st: any) => [s.chip, web, st.hovered && s.chipHover, st.pressed && s.pressed]}
        >
          <Text style={s.chipTxt}>{r.text}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Bulle visible 2,6 s. `at` change à chaque nouvelle réaction. */
export function Bubble({ reaction, align = 'right' }: { reaction: { code: string; at: number } | null; align?: 'left' | 'right' }) {
  const s = useS();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!reaction) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [reaction?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = reaction ? reactionText(reaction.code) : null;
  if (!visible || !text) return null;
  return (
    <View pointerEvents="none" style={[s.bubbleWrap, align === 'right' ? { right: 8 } : { left: 8 }]}>
      <FadeIn key={reaction!.at} from={8} scale={0.8} duration={180}>
        <View style={s.bubble} accessibilityLiveRegion="polite">
          <Text style={s.bubbleTxt}>{text}</Text>
        </View>
      </FadeIn>
    </View>
  );
}

const useS = makeStyles((colors) => ({
  bar: { gap: 8, paddingVertical: 2, paddingHorizontal: 2 },
  chip: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18,
    backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.border,
  },
  chipHover: { borderColor: colors.primary },
  pressed: { transform: [{ scale: 0.95 }], opacity: 0.85 },
  chipTxt: { fontFamily: fonts.semi, fontSize: 14, color: colors.text },
  bubbleWrap: { position: 'absolute', top: -30, zIndex: 10 },
  bubble: {
    backgroundColor: colors.inverse, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  bubbleTxt: { fontFamily: fonts.bold, fontSize: 14, color: colors.onInverse },
}));
