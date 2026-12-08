// Paramètres : noms, audio, vibrations. Tout est sauvegardé sur l'appareil.
import { View, Text, Switch, Pressable, TextInput, StyleSheet, Platform } from 'react-native';
import { useSettings, updateSettings } from '../src/store/settings';
import { Screen } from '../src/components/Screen';
import { Icon } from '../src/components/Icon';
import { colors, radius } from '../src/constants/theme';

export default function Settings() {
  const st = useSettings();

  return (
    <Screen center={false} maxWidth={560}>
      <Text style={s.section}>Joueurs</Text>
      <View style={s.list}>
        <NameRow label="Pions noirs" value={st.name1} onChange={(v) => updateSettings({ name1: v })} />
        <NameRow label="Pions bois" value={st.name2} onChange={(v) => updateSettings({ name2: v })} />
      </View>

      <Text style={s.section}>Son</Text>
      <View style={s.list}>
        <Row label="Musique" value={st.musicEnabled} onChange={(v) => updateSettings({ musicEnabled: v })} />
        <Volume label="Volume musique" value={st.musicVolume} onChange={(v) => updateSettings({ musicVolume: v })} />
        <Row label="Effets sonores" value={st.effectsEnabled} onChange={(v) => updateSettings({ effectsEnabled: v })} />
        <Volume label="Volume effets" value={st.effectsVolume} onChange={(v) => updateSettings({ effectsVolume: v })} />
        <Row label="Son du perdant" value={st.tauntEnabled} onChange={(v) => updateSettings({ tauntEnabled: v })} />
      </View>

      {Platform.OS !== 'web' && (
        <>
          <Text style={s.section}>Toucher</Text>
          <View style={s.list}>
            <Row label="Vibrations" value={st.haptics} onChange={(v) => updateSettings({ haptics: v })} />
          </View>
        </>
      )}
    </Screen>
  );
}

function NameRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.slice(0, 14))}
        style={s.input}
        maxLength={14}
        placeholder="Nom"
        placeholderTextColor="#C9BBA3"
      />
    </View>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: '#D9CFBD' }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as any)}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Volume({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <View style={s.volRow}>
        <Pressable style={s.vb} onPress={() => onChange(value - 0.1)} accessibilityLabel={`Baisser ${label}`}>
          <Icon name="minus" size={14} color={colors.text} />
        </Pressable>
        <Text style={s.pct}>{Math.round(value * 100)}</Text>
        <Pressable style={s.vb} onPress={() => onChange(value + 0.1)} accessibilityLabel={`Monter ${label}`}>
          <Icon name="plus" size={14} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  section: { fontSize: 13, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', marginTop: 18, marginBottom: 8, marginLeft: 4 },
  list: { gap: 8 },
  row: {
    backgroundColor: colors.card, borderRadius: radius, paddingHorizontal: 14, paddingVertical: 10, minHeight: 54,
    borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  label: { flex: 1, marginRight: 10, fontSize: 16, fontWeight: '600', color: colors.text },
  input: {
    width: '48%', maxWidth: 220, textAlign: 'right', fontSize: 16, fontWeight: '700', color: colors.text,
    paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F7F1E6',
  },
  volRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vb: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1E9DA', alignItems: 'center', justifyContent: 'center' },
  pct: { width: 30, textAlign: 'center', color: colors.muted, fontVariant: ['tabular-nums'] },
});
