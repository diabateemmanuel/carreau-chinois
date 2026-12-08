// Barre du chat vocal (parties en ligne).
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Icon } from './Icon';
import { colors, radius } from '../constants/theme';
import type { VoiceState } from '../services/voice';

type Props = VoiceState & {
  supported: boolean;
  opponentOnline: boolean;
  toggleMic: () => void;
  toggleRemote: () => void;
};

export function VoiceBar(v: Props) {
  if (!v.supported) {
    return <Text style={s.note}>Chat vocal disponible dans la version navigateur.</Text>;
  }

  const label = v.error
    ? v.error
    : v.micOn
      ? v.status === 'connected' ? 'Micro ouvert · en direct' : 'Micro ouvert · connexion…'
      : v.remoteActive ? 'L’adversaire a ouvert son micro' : 'Chat vocal';

  return (
    <View style={s.bar}>
      <View style={[s.dot, { backgroundColor: v.status === 'connected' ? '#2E9E57' : v.micOn ? colors.accent : '#C9BBA3' }]} />
      <Text style={[s.label, v.error && { color: '#A93A18' }]} numberOfLines={2}>{label}</Text>
      <Pressable
        onPress={v.toggleRemote}
        disabled={!v.remoteActive}
        accessibilityLabel={v.remoteMuted ? 'Remettre le son de l’adversaire' : 'Couper le son de l’adversaire'}
        style={({ pressed }) => [s.btn, !v.remoteActive && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
      >
        <Icon name={v.remoteMuted ? 'speakerOff' : 'speaker'} size={16} color={colors.text} />
      </Pressable>
      <Pressable
        onPress={v.toggleMic}
        accessibilityLabel={v.micOn ? 'Fermer mon micro' : 'Ouvrir mon micro'}
        style={({ pressed }) => [s.btn, s.main, v.micOn && { backgroundColor: '#2E9E57' }, pressed && { opacity: 0.8 }]}
      >
        <Icon name={v.micOn ? 'mic' : 'micOff'} size={18} color="#fff" />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.card, borderRadius: radius, paddingVertical: 8, paddingHorizontal: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.text },
  btn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1E9DA' },
  main: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary },
  note: { fontSize: 12, color: colors.muted, textAlign: 'center' },
});
