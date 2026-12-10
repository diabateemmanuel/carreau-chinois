// Réactions rapides (parties en ligne) : barre de choix + message qui s'affiche au-dessus de la grille.
import { useEffect, useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet, Platform, View } from 'react-native';
import { FadeIn } from './FadeIn';
import { Mark } from './Mark';
import type { Player } from '../engine/game';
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

type Sent = { code: string; at: number } | null;

/**
 * Message de réaction, affiché 3,5 s par-dessus la ligne « À toi de jouer » :
 * toujours dans la zone visible (une bulle au-dessus des cartes était coupée par le bord).
 * On montre la plus récente des deux (la mienne ou celle de l'adversaire).
 */
export function ReactionToast({ mine, theirs, me, names }: {
  mine: Sent; theirs: Sent; me: Player; names: Record<Player, string>;
}) {
  const s = useS();
  const latest = !mine ? theirs : !theirs ? mine : mine.at > theirs.at ? mine : theirs;
  const fromMe = !!latest && latest === mine;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!latest) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3500);
    return () => clearTimeout(t);
  }, [latest?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = latest ? reactionText(latest.code) : null;
  if (!visible || !text || !latest) return null;
  const who: Player = fromMe ? me : me === 1 ? 2 : 1;
  return (
    <View pointerEvents="none" style={s.toastWrap}>
      <FadeIn key={latest.at} from={6} scale={0.96} duration={180} style={[s.toast, fromMe && s.toastMine]}>
        <Mark player={who} size={18} />
        <Text style={s.toastName} numberOfLines={1}>{fromMe ? 'Toi' : names[who]}</Text>
        <Text style={s.toastTxt} numberOfLines={1} accessibilityLiveRegion="polite">{text}</Text>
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
  toastWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', zIndex: 10 },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch',
    backgroundColor: colors.card, borderRadius: 14, borderWidth: 2, borderColor: colors.secondary,
    paddingVertical: 9, paddingHorizontal: 14,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  toastMine: { borderColor: colors.border },
  toastName: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted, flexShrink: 1, maxWidth: '40%' },
  toastTxt: { fontFamily: fonts.heavy, fontSize: 17, color: colors.text, flexShrink: 1 },
}));
