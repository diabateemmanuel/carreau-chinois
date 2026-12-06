import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { initAudio } from '../src/audio/audioManager';
import { loadSettings } from '../src/store/settings';
import { loadHistory } from '../src/store/history';
import { colors } from '../src/constants/theme';

export default function RootLayout() {
  useEffect(() => {
    initAudio().catch(() => {});
    loadSettings();
    loadHistory();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="ai" options={{ title: 'Contre l’ordi' }} />
      <Stack.Screen name="lobby" options={{ title: 'En ligne' }} />
      <Stack.Screen name="create-room" options={{ title: 'Créer une salle' }} />
      <Stack.Screen name="join-room" options={{ title: 'Rejoindre' }} />
      <Stack.Screen name="game/[id]" options={{ title: 'Partie' }} />
      <Stack.Screen name="stats" options={{ title: 'Statistiques' }} />
      <Stack.Screen name="rules" options={{ title: 'Comment jouer' }} />
      <Stack.Screen name="settings" options={{ title: 'Paramètres' }} />
    </Stack>
  );
}
