// Paramètres : apparence, noms, audio, vibrations. Tout est sauvegardé sur l'appareil.
import { View, Text, Switch, Pressable, TextInput, StyleSheet, Platform } from 'react-native';
import { useSettings, updateSettings } from '../src/store/settings';
import { Screen } from '../src/components/Screen';
import { Icon } from '../src/components/Icon';
import { radius, fonts, makeStyles, useColors } from '../src/constants/theme';

export default function Settings() {
  const s = useS();
  const st = useSettings();

  return (
    <Screen center={false} maxWidth={560}>
      <Text style={s.section}>Apparence</Text>
      <View style={s.seg} accessibilityRole="radiogroup">
        {([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']] as const).map(([v, label]) => {
          const on = st.theme === v;
          return (
            <Pressable
              key={v}
              onPress={() => updateSettings({ theme: v })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={(p: any) => [s.segBtn, on && s.segOn, p.hovered && !on && s.segHover, Platform.OS === 'web' && ({ cursor: 'pointer' } as any)]}
            >
              <Text style={[s.segTxt, on && s.segTxtOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.note}>Automatique suit le réglage de ton téléphone ou de ton ordinateur.</Text>

      <Text style={s.section}>Joueurs</Text>
      <View style={s.list}>
        <NameRow label="Joueur X" value={st.name1} onChange={(v) => updateSettings({ name1: v })} />
        <NameRow label="Joueur O" value={st.name2} onChange={(v) => updateSettings({ name2: v })} />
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
  const colors = useColors();
  const s = useS();
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.slice(0, 14))}
        style={s.input}
        maxLength={14}
        placeholder="Nom"
        placeholderTextColor={colors.faint}
      />
    </View>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const s = useS();
  const colors = useColors();
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: colors.switchOff }}
        thumbColor={colors.onPrimary}
        {...({ activeThumbColor: colors.onPrimary } as any)}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Volume({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const s = useS();
  const colors = useColors();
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

const useS = makeStyles((colors) => ({
  section: { fontSize: 17, fontFamily: fonts.bold, color: colors.text, marginTop: 22, marginBottom: 10, marginLeft: 2 },
  list: { gap: 8 },
  row: {
    backgroundColor: colors.card, borderRadius: radius, paddingHorizontal: 14, paddingVertical: 10, minHeight: 54,
    borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  label: { flex: 1, marginRight: 10, fontSize: 16, fontFamily: fonts.semi, color: colors.text },
  input: {
    width: '48%', maxWidth: 220, textAlign: 'right', fontSize: 16, fontFamily: fonts.bold, color: colors.text,
    paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.sand,
  },
  volRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  seg: { flexDirection: 'row', backgroundColor: colors.sand, borderRadius: radius, padding: 4, gap: 4 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius - 4 },
  segOn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  segHover: { backgroundColor: colors.subtle },
  segTxt: { fontFamily: fonts.semi, fontSize: 15, color: colors.muted },
  segTxtOn: { fontFamily: fonts.bold, color: colors.text },
  note: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 8, marginLeft: 2 },
  vb: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  pct: { width: 30, textAlign: 'center', color: colors.muted, fontVariant: ['tabular-nums'] },
}));
