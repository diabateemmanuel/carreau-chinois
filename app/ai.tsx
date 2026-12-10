// Choix du niveau de l'ordinateur.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { radius, fonts, makeStyles } from '../src/constants/theme';

const LEVELS = [
  { id: 'facile', title: 'Facile', sub: 'Pour découvrir le jeu' },
  { id: 'moyen', title: 'Moyen', sub: 'Il voit venir les coups simples' },
  { id: 'difficile', title: 'Difficile', sub: 'Il ne laisse rien passer' },
] as const;

export default function ChooseLevel() {
  const s = useS();
  return (
    <Screen>
      <Text style={s.h}>Tu joues les X. Le premier à jouer change à chaque partie.</Text>
      <View style={s.list}>
        {LEVELS.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => router.push({ pathname: '/game/[id]', params: { id: 'ai', level: l.id } })}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
          >
            <Text style={s.title}>{l.title}</Text>
            <Text style={s.sub}>{l.sub}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const useS = makeStyles((colors) => ({
  h: { textAlign: 'center', color: colors.muted, fontFamily: fonts.regular, fontSize: 15, marginBottom: 16 },
  list: { gap: 10 },
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 2, borderColor: colors.border,
    paddingVertical: 16, paddingHorizontal: 18,
  },
  title: { fontSize: 19, fontFamily: fonts.heavy, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, marginTop: 2 },
}));
