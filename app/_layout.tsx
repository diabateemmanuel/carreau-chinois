import { useEffect } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from '@expo-google-fonts/bricolage-grotesque/useFonts';
import { BricolageGrotesque_400Regular } from '@expo-google-fonts/bricolage-grotesque/400Regular';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { initAudio } from '../src/audio/audioManager';
import { loadSettings } from '../src/store/settings';
import { loadHistory } from '../src/store/history';
import { fonts, useColors, useScheme } from '../src/constants/theme';
import { HeaderBack, HeaderHome } from '../src/components/HeaderButtons';

export default function RootLayout() {
  const colors = useColors();
  const scheme = useScheme();
  // Web : fond de la page et couleur de la barre du navigateur suivent le thème.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const d: any = (globalThis as any).document;
    if (!d) return;
    d.documentElement.style.backgroundColor = colors.bg;
    d.documentElement.style.colorScheme = scheme;
    if (d.body) d.body.style.backgroundColor = colors.bg;
    d.querySelectorAll('meta[name="theme-color"]').forEach((m: any) => m.setAttribute('content', colors.bg));
  }, [scheme, colors.bg]);
  const [loaded, error] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  useEffect(() => {
    initAudio().catch(() => {});
    loadSettings();
    loadHistory();
    // Web : langue de la page (lecteurs d'écran, traduction automatique).
    if (Platform.OS === 'web') {
      const d: any = (globalThis as any).document;
      if (d?.documentElement) d.documentElement.lang = 'fr';
    }
  }, []);

  // On attend la police (une fraction de seconde) pour éviter un saut d'affichage.
  if (!loaded && !error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <>
    <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    <Stack
      screenOptions={{
        // Barre du haut sobre : fond crème, filet fin, titre en encre.
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.heavy, fontSize: 18, color: colors.text },
        contentStyle: { backgroundColor: colors.bg },
        // Toujours un bouton retour et un bouton Accueil visibles, même après un lien direct ou une actualisation.
        headerLeft: () => <HeaderBack />,
        headerRight: () => <HeaderHome />,
        headerBackVisible: false,
        headerTitleAlign: 'center',
        ...({ headerStyle: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.border } } as any),
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Carreau Chinois' }} />
      <Stack.Screen name="ai" options={{ title: 'Contre l’ordi' }} />
      <Stack.Screen name="lobby" options={{ title: 'En ligne' }} />
      <Stack.Screen name="create-room" options={{ title: 'Créer une salle' }} />
      <Stack.Screen name="join-room" options={{ title: 'Rejoindre une salle' }} />
      <Stack.Screen name="game/[id]" options={{ title: 'Partie' }} />
      <Stack.Screen name="stats" options={{ title: 'Statistiques' }} />
      <Stack.Screen name="rules" options={{ title: 'Comment jouer' }} />
      <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      <Stack.Screen name="legal" options={{ title: 'Confidentialité et mentions' }} />
    </Stack>
    </>
  );
}
