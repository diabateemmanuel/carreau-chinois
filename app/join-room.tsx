import { useState } from 'react';
import { Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Btn } from '../src/components/Btn';
import { Screen } from '../src/components/Screen';
import { useLayout } from '../src/hooks/useLayout';
import { radius, fonts, makeStyles, useColors } from '../src/constants/theme';
import { joinRoom } from '../src/services/online';
import { errorText } from '../src/services/supabase';

// Un code de salle ne contient que ces caractères (pas de 0, O, 1, I pour éviter les confusions).
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);

export default function JoinRoom() {
  const colors = useColors();
  const s = useS();
  const params = useLocalSearchParams<{ code?: string }>();
  // Code pré-rempli quand on arrive par un lien partagé.
  const [code, setCode] = useState(() => clean(String(params.code ?? '')));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = code.length === 6 && !busy;
  const { k } = useLayout();

  const join = async () => {
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await joinRoom(code);
      router.replace(`/game/${code}`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <TextInput
          value={code}
          onChangeText={(t: string) => { setCode(clean(t)); setError(null); }}
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          placeholder="CODE"
          placeholderTextColor={colors.faint}
          style={[s.input, { fontSize: 30 * k, letterSpacing: 6 * k }]}
          onSubmitEditing={join}
        />
        {error && <Text style={s.err}>{error}</Text>}
        <Btn title={busy ? 'Connexion…' : 'Rejoindre'} disabled={!ok} onPress={join} style={{ marginTop: 14 }} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const useS = makeStyles((colors) => ({
  input: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 2, borderColor: colors.border,
    textAlign: 'center', paddingVertical: 12, fontFamily: fonts.heavy, color: colors.text,
  },
  err: { textAlign: 'center', color: colors.danger, fontFamily: fonts.bold, marginTop: 10 },
}));
