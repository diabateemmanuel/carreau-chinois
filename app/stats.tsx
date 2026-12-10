// Statistiques et historique des matchs joués sur cet appareil.
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useHistory, clearHistory, type MatchRecord } from '../src/store/history';
import { Screen } from '../src/components/Screen';
import { radius, fonts, makeStyles } from '../src/constants/theme';

function fmtDate(t: number) {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} à ${p(d.getHours())}h${p(d.getMinutes())}`;
}

export default function Stats() {
  const s = useS();
  const { list } = useHistory();
  const ai = list.filter((m) => m.mode === 'ai');
  // Contre l'ordinateur, le joueur humain a toujours les X (joueur 1).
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
  const s = useS();
  return (
    <View style={s.tile}>
      <Text style={s.tileVal} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      <Text style={s.tileLbl} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function Item({ m }: { m: MatchRecord }) {
  const s = useS();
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
          {fmtDate(m.date)}, {m.mode === 'ai' ? `contre l’ordi (${m.level ?? ''})` : m.mode === 'online' ? 'en ligne' : 'à deux'}, {m.draws} nul{m.draws > 1 ? 's' : ''}
        </Text>
      </View>
    </View>
  );
}

const useS = makeStyles((colors) => ({
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center',
  },
  tileVal: { fontSize: 28, fontFamily: fonts.heavy, color: colors.text, fontVariant: ['tabular-nums'] },
  tileLbl: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 2 },
  sub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, marginTop: 10, textAlign: 'center' },
  section: { fontSize: 17, fontFamily: fonts.bold, color: colors.text, marginTop: 26, marginBottom: 10, marginLeft: 2 },
  empty: { color: colors.muted, fontFamily: fonts.regular, fontSize: 15, textAlign: 'center', marginTop: 20 },
  list: { gap: 8 },
  item: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center',
  },
  itemTitle: { fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  bold: { fontFamily: fonts.heavy },
  vs: { fontFamily: fonts.heavy, color: colors.primary, fontVariant: ['tabular-nums'] },
  itemSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 2 },
  clear: { alignSelf: 'center', marginTop: 20, padding: 10 },
  clearTxt: { color: colors.primary, fontFamily: fonts.bold },
}));
