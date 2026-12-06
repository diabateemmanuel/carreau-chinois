// Connexion à Supabase. La clé utilisée est la clé PUBLIQUE ("publishable" / "anon") :
// elle peut être dans l'appli, c'est la sécurité RLS de la base qui protège les données.
// Ne jamais mettre la clé secrète ("service_role" / "secret") ici.
import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://lbekkewfpdktriirloga.supabase.co';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_A390dwu1qRvot2qv5q2u4Q_Qvfp_KjX';

export const supabase = createClient(URL, KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Sur téléphone : rafraîchir la session seulement quand l'appli est au premier plan.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (s: string) => {
    if (s === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Garantit une session : connexion en invité (anonyme) si besoin. Renvoie l'id du joueur. */
export async function ensureSession(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const { data: d, error } = await supabase.auth.signInAnonymously();
  if (error || !d.user) {
    throw new Error(
      error?.message?.toLowerCase().includes('anonymous')
        ? 'Connexion invité désactivée : active « Anonymous sign-ins » dans Supabase.'
        : 'Connexion impossible. Vérifie ta connexion Internet.',
    );
  }
  return d.user.id;
}

/** Message d'erreur lisible à partir d'une erreur Supabase. */
export function errorText(e: unknown): string {
  const m = (e as any)?.message ?? String(e);
  if (/fetch|network|Failed to fetch/i.test(m)) return 'Pas de connexion Internet.';
  return m;
}
