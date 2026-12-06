// Statistiques et historique des matchs joués sur cet appareil.
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useHistory, clearHistory, type MatchRecord } from '../src/store/history';
import { Screen } from '../src/components/Screen';
import { colors, radius } from '../src/constants/theme';

function fmtDate(t: number) {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}h${p(d.getMinutes())}`;
}

export default function Stats() {
  const { list } = useHistory();
  const ai = list.filter((m) => m.mode === 'ai');
  // Contre l'ordinateur, le joueur humain a toujours les pions noirs (joueur 1).
  const aiWon = ai.filter((m) => m.wins1 > m.wins2).length;
  const aiLost = ai.filter((m) => m.wins2 > m.wins1).length;
  const games = list.reduce((n, m) => n + m.games, 0);

  return (
    <Screen center={false} maxWidth={620}>
      <View style={s.tiles}>
        <Tile value={list.length} label="Matchs" />
        <Tile value={games} label="Parties" />
        <Tile value={ai.length ? `${Math.round((aiWon / ai.length) * 100)}%` : '–'} label="Gagnés contre l’ordi" />
      </View>
      {ai.length > 0 && (
        <Text style={s.sub}>Contre l’ordinateur : {aiWon} gagné{aiWon > 1 ? 's' : ''}, {aiLost} perdu{aiLost > 1 ? 's' : ''}, {ai.length - aiWon - aiLost} nul{ai.length - aiWon - aiLost > 1 ? 's' : ''}</Text>
      )}

      <Text style={s.section}>Derniers matchs</Text>
      {list.length === 0 ? (
        <Text style={s.empty}>Aucun match terminé pour l’instant.</Text>
      ) : (
        <View style={s.list}>
          {list.slice(0, 30).map((m) => <Item key={m.id} m={m} />)}
        </View>
      )}

      {list.length > 0 && (
        <Pressable onPress={clearHistory} style={s.clear}>
          <Text style={s.clearTxt}>Effacer l’historique</Text>
        </Pressable>
      )}
    </Screen>
  );
}

function Tile({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={s.tile}>
      <Text style={s.tileVal} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      <Text style={s.tileLbl} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function Item({ m }: { m: MatchRecord }) {
  const w = m.wins1 > m.wins2 ? 1 : m.wins2 > m.wins1 ? 2 : 0;
  return (
    <View style={s.item}>
      <View style={{ flex: 1 }}>
        <Text style={s.itemTitle} numberOfLines={1}>
          <Text style={w === 1 && s.bold}>{m.name1}</Text>
          <Text style={s.vs}>  {m.wins1} – {m.wins2}  </Text>
          <Text style={w === 2 && s.bold}>{m.name2}</Text>
        </Text>
        <Text style={s.itemSub}>
          {fmtDate(m.date)} · {m.mode === 'ai' ? `Ordi ${m.level ?? ''}` : m.mode === 'online' ? 'En ligne' : 'Local'} · {m.draws} nul{m.draws > 1 ? 's' : ''}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center',
  },
  tileVal: { fontSize: 28, fontWeight: '900', color: colors.text, fontVariant: ['tabular-nums'] },
  tileLbl: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 2 },
  sub: { fontSize: 14, color: colors.muted, marginTop: 10, textAlign: 'center' },
  section: { fontSize: 13, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', marginTop: 22, marginBottom: 8, marginLeft: 4 },
  empty: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: 20 },
  list: { gap: 8 },
  item: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center',
  },
  itemTitle: { fontSize: 16, color: colors.text },
  bold: { fontWeight: '900' },
  vs: { fontWeight: '800', color: colors.primary, fontVariant: ['tabular-nums'] },
  itemSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  clear: { alignSelf: 'center', marginTop: 20, padding: 10 },
  clearTxt: { color: colors.primary, fontWeight: '700' },
});
