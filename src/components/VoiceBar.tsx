// Barre du chat vocal (parties en ligne) : micro, son de l'adversaire, vumètres animés.
import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Platform } from 'react-native';
import { Icon } from './Icon';
import { radius, fonts, makeStyles, useColors } from '../constants/theme';
import type { VoiceLevels, VoiceState } from '../services/voice';

type Props = VoiceState & {
  supported: boolean;
  opponentOnline: boolean;
  relay: boolean;
  toggleMic: () => void;
  toggleRemote: () => void;
  unlock: () => void;
  subscribeLevels: (fn: (l: VoiceLevels) => void) => () => void;
};

const NATIVE = Platform.OS !== 'web';
const web = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;

/** 4 petites barres qui montent avec le volume. */
function Bars({ level, color }: { level: Animated.Value; color: string }) {
  const s = useS();
  return (
    <View style={s.bars}>
      {[0.45, 1, 0.7, 0.35].map((k, i) => (
        <Animated.View
          key={i}
          style={[
            s.bar,
            {
              backgroundColor: color,
              transform: [{ scaleY: level.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.18 + 0.82 * k] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}

export function VoiceBar(v: Props) {
  const s = useS();
  const colors = useColors();
  const me = useRef(new Animated.Value(0)).current;
  const them = useRef(new Animated.Value(0)).current;
  const [talking, setTalking] = useState(false);

  useEffect(() => {
    if (!v.supported) return;
    return v.subscribeLevels((l) => {
      Animated.timing(me, { toValue: v.micOn ? l.me : 0, duration: 100, useNativeDriver: NATIVE }).start();
      Animated.timing(them, { toValue: l.them, duration: 100, useNativeDriver: NATIVE }).start();
      setTalking(l.them > 0.12);
    });
  }, [v.supported, v.micOn]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v.supported) {
    return <Text style={s.note}>Chat vocal disponible dans la version navigateur.</Text>;
  }

  const label = v.error
    ? v.error
    : v.micOn
      ? v.status === 'connected' ? 'Micro ouvert, en direct' : 'Micro ouvert, connexion…'
      : v.remoteActive
        ? talking ? 'L’adversaire parle…' : 'L’adversaire a ouvert son micro'
        : 'Appuie sur le micro pour parler';

  return (
    <View style={[s.wrap, v.status === 'connected' && s.live]}>
      <View style={s.row}>
        <Bars level={them} color={v.remoteActive ? colors.secondary : colors.switchOff} />
        <Text style={[s.label, v.error && { color: colors.danger }]} numberOfLines={3}>{label}</Text>
        <Pressable
          onPress={v.toggleRemote}
          disabled={!v.remoteActive}
          accessibilityRole="button"
          accessibilityLabel={v.remoteMuted ? 'Remettre le son de l’adversaire' : 'Couper le son de l’adversaire'}
          style={(st: any) => [s.btn, web, !v.remoteActive && { opacity: 0.35 }, st.hovered && s.btnHover, st.pressed && s.pressed]}
        >
          <Icon name={v.remoteMuted ? 'speakerOff' : 'speaker'} size={16} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={v.toggleMic}
          accessibilityRole="button"
          accessibilityLabel={v.micOn ? 'Fermer mon micro' : 'Ouvrir mon micro'}
          style={(st: any) => [s.btn, s.main, web, v.micOn && { backgroundColor: colors.success }, st.pressed && s.pressed]}
        >
          <Icon name={v.micOn ? 'mic' : 'micOff'} size={18} color={colors.onPrimary} />
        </Pressable>
        {v.micOn && <Bars level={me} color={colors.success} />}
      </View>

      {v.needsUnlock && (
        <Pressable onPress={v.unlock} style={(st: any) => [s.unlock, web, st.pressed && s.pressed]} accessibilityRole="button">
          <Icon name="speaker" size={15} color={colors.onPrimary} />
          <Text style={s.unlockTxt}>Touche ici pour entendre l’adversaire</Text>
        </Pressable>
      )}
    </View>
  );
}

const useS = makeStyles((colors) => ({
  wrap: {
    backgroundColor: colors.card, borderRadius: radius, paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.border, gap: 8,
  },
  live: { borderColor: colors.success },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 22, width: 22 },
  bar: { width: 4, height: 22, borderRadius: 2 },
  label: { flex: 1, fontSize: 13, fontFamily: fonts.semi, color: colors.text },
  btn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand },
  btnHover: { backgroundColor: colors.border },
  main: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary },
  pressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  unlock: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.secondary, borderRadius: 10, paddingVertical: 8,
  },
  unlockTxt: { color: colors.onPrimary, fontFamily: fonts.heavy, fontSize: 13 },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, textAlign: 'center' },
}));
