// Accueil et menu principal.
import { View, Text, Image, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn } from '../src/components/Btn';
import { Screen } from '../src/components/Screen';
import { useLayout } from '../src/hooks/useLayout';
import { colors } from '../src/constants/theme';

export default function Home() {
  const { wide, k, height } = useLayout();
  const insets = useSafeAreaInsets();
  const logo = Math.min(wide ? 160 : 120 * k, height * 0.22);

  const menu = (
    <View style={s.menu}>
      <Btn title="Partie à deux" onPress={() => router.push('/game/local')} />
      <Btn title="Contre l’ordi" variant="dark" onPress={() => router.push('/ai')} />
      <Btn title="En ligne" variant="outline" onPress={() => router.push('/lobby')} />
      <View style={s.small}>
        <Btn title="Règles" variant="outline" onPress={() => router.push('/rules')} style={{ flex: 1 }} />
        <Btn title="Stats" variant="outline" onPress={() => router.push('/stats')} style={{ flex: 1 }} />
        <Btn title="Réglages" variant="outline" onPress={() => router.push('/settings')} style={{ flex: 1, paddingHorizontal: 6 }} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <Screen maxWidth={wide ? 820 : 440}>
        <View style={[wide && s.row]}>
          <View style={[s.brand, wide && { flex: 1 }]}>
            <Image source={require('../assets/images/icon.png')} style={{ width: logo, height: logo, borderRadius: logo * 0.22 }} />
            <Text style={[s.title, { fontSize: 30 * k, marginBottom: wide ? 0 : 32 * k }]}>Carreau Chinois</Text>
          </View>
          <View style={wide && { flex: 1 }}>{menu}</View>
        </View>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  brand: { alignItems: 'center' },
  title: { fontWeight: '900', color: colors.text, textAlign: 'center', marginTop: 14 },
  menu: { gap: 12 },
  small: { flexDirection: 'row', gap: 12 },
});
