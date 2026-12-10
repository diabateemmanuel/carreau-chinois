// Commandes de musique toujours visibles pendant la partie.
import { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Easing, Platform } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useMusic } from '../hooks/useMusic';
import { togglePlayPause, next } from '../audio/backgroundMusic';
import { updateSettings } from '../store/settings';
import { Icon, type IconName } from './Icon';
import { radius, fonts, makeStyles, useColors } from '../constants/theme';

/** Petit égaliseur animé pendant la lecture. */
function Equalizer({ playing }: { playing: boolean }) {
  const s = useS();
  const reduced = useReducedMotion();
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (!playing || reduced) { vals.forEach((v) => v.setValue(0.3)); return; }
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 260 + i * 90, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(v, { toValue: 0.25, duration: 300 + i * 70, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [playing, reduced, vals]);
  return (
    <View style={s.eq}>
      {vals.map((v, i) => <Animated.View key={i} style={[s.eqBar, { transform: [{ scaleY: v }] }]} />)}
    </View>
  );
}

/** compact : sans le réglage du volume (téléphone, sous la grille). */
export function MusicControls({ compact = false }: { compact?: boolean }) {
  const s = useS();
  const m = useMusic();

  return (
    <View style={[s.bar, compact && s.compact]}>
      <Equalizer playing={m.playing} />
      <View style={s.info}>
        <Text style={s.title} numberOfLines={1}>{m.current ? m.current.title : 'Musique'}</Text>
        <Text style={s.sub}>{m.current ? m.current.artist : m.enabled ? 'À l’arrêt' : 'Coupée'}</Text>
      </View>
      {!compact && (
        <>
          <Btn icon="minus" onPress={() => updateSettings({ musicVolume: m.volume - 0.1 })} label="Baisser le volume" />
          <Text style={s.vol}>{Math.round(m.volume * 100)}</Text>
          <Btn icon="plus" onPress={() => updateSettings({ musicVolume: m.volume + 0.1 })} label="Monter le volume" />
        </>
      )}
      <Btn icon={m.playing ? 'pause' : 'play'} onPress={togglePlayPause} label={m.playing ? 'Pause' : 'Lecture'} main />
      <Btn icon="next" onPress={next} label="Titre suivant" />
    </View>
  );
}

function Btn({ icon, onPress, label, main }: { icon: IconName; onPress: () => void; label: string; main?: boolean }) {
  const s = useS();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={label}
      style={({ pressed }) => [s.btn, main && s.main, pressed && { opacity: 0.7 }]}
    >
      <Icon name={icon} size={main ? 18 : 14} color={main ? colors.onPrimary : colors.text} />
    </Pressable>
  );
}

const useS = makeStyles((colors) => ({
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 18, width: 16 },
  eqBar: { width: 4, height: 18, borderRadius: 2, backgroundColor: colors.primary },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.card, borderRadius: radius, paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  compact: { paddingVertical: 5, paddingHorizontal: 10, backgroundColor: 'transparent', borderColor: 'transparent' },
  info: { flex: 1, marginRight: 4 },
  title: { fontSize: 14, fontFamily: fonts.bold, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  vol: { width: 26, textAlign: 'center', fontFamily: fonts.regular, fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  btn: {
    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.sand,
  },
  main: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary },
}));
