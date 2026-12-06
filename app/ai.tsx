// Choix du niveau de l'ordinateur.
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { colors, radius } from '../src/constants/theme';

const LEVELS = [
  { id: 'facile', title: 'Facile', sub: 'Pour découvrir le jeu' },
  { id: 'moyen', title: 'Moyen', sub: 'Il voit venir les coups simples' },
  { id: 'difficile', title: 'Difficile', sub: 'Il ne laisse rien passer' },
] as const;

export default function ChooseLevel() {
  return (
    <Screen>
      <Text style={s.h}>Tu joues les pions noirs.</Text>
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

const s = StyleSheet.create({
  h: { textAlign: 'center', color: colors.muted, fontSize: 15, marginBottom: 16 },
  list: { gap: 10 },
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 2, borderColor: colors.border,
    paddingVertical: 16, paddingHorizontal: 18,
  },
  title: { fontSize: 19, fontWeight: '900', color: colors.text },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2 },
});
