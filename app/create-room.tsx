// Créer une salle en ligne : le serveur donne un code, on le partage, on attend l'adversaire.
import { useCallback, useEffect, useState } from 'react';
import { Text, StyleSheet, Share, Platform, ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { Btn } from '../src/components/Btn';
import { Screen } from '../src/components/Screen';
import { useLayout } from '../src/hooks/useLayout';
import { colors, fonts } from '../src/constants/theme';
import { createRoom, getRoomByCode, watchRoom, type RoomRow } from '../src/services/online';
import { ensureSession, errorText } from '../src/services/supabase';

export default function CreateRoom() {
  const { k } = useLayout();
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Création de la salle sur le serveur
  useEffect(() => {
    let alive = true;
    setError(null);
    createRoom()
      .then((r) => { if (alive) setRoom(r); })
      .catch((e) => { if (alive) setError(errorText(e)); });
    return () => { alive = false; };
  }, [attempt]);

  // L'adversaire arrive -> on ouvre la partie
  const go = useCallback((code: string) => router.replace(`/game/${code}`), []);
  useEffect(() => {
    if (!room) return;
    let stop: (() => void) | null = null;
    ensureSession().then((uid) => {
      stop = watchRoom(room, uid, { room: (r) => { if (r.guest_id) go(r.room_code); } });
    });
    // Filet de sécurité si le temps réel est coupé : on vérifie toutes les 4 s.
    const poll = setInterval(() => {
      getRoomByCode(room.room_code).then((r) => { if (r.guest_id) go(r.room_code); }).catch(() => {});
    }, 4000);
    return () => { stop?.(); clearInterval(poll); };
  }, [room, go]);

  const share = async () => {
    if (!room) return;
    const link = Linking.createURL('/join-room', { queryParams: { code: room.room_code } });
    const message = `On joue au Carreau Chinois ? Code de la salle : ${room.room_code}\n${link}`;
    try {
      if (Platform.OS === 'web') {
        const nav: any = (globalThis as any).navigator;
        if (nav?.share) await nav.share({ text: message });
        else if (nav?.clipboard) await nav.clipboard.writeText(message);
      } else {
        await Share.share({ message });
      }
    } catch {
      // partage annulé
    }
  };

  if (error) {
    return (
      <Screen>
        <Text style={s.err}>{error}</Text>
        <Btn title="Réessayer" onPress={() => setAttempt((a) => a + 1)} style={{ marginTop: 16 }} />
      </Screen>
    );
  }

  if (!room) {
    return (
      <Screen>
        <ActivityIndicator color={colors.primary} />
        <Text style={[s.info, { marginTop: 12 }]}>Création de la salle…</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={s.label}>Code de la salle</Text>
      <Text style={[s.code, { fontSize: 44 * k, letterSpacing: 6 * k }]} selectable adjustsFontSizeToFit numberOfLines={1}>
        {room.room_code}
      </Text>
      <Text style={s.info}>Envoie-le à ton adversaire. La partie s’ouvre dès qu’il arrive.</Text>
      <View style={s.wait}>
        <ActivityIndicator color={colors.muted} size="small" />
        <Text style={s.waitTxt}>En attente…</Text>
      </View>
      <Btn title="Partager le code" onPress={share} style={{ marginTop: 20 }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { textAlign: 'center', color: colors.muted, fontFamily: fonts.regular, fontSize: 15 },
  code: { textAlign: 'center', fontFamily: fonts.heavy, color: colors.text, marginVertical: 6 },
  info: { textAlign: 'center', fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  wait: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 18 },
  waitTxt: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14 },
  err: { textAlign: 'center', fontSize: 16, color: '#A93A18', fontFamily: fonts.bold },
});
