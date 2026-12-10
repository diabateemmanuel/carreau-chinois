// Adresse publique du site, pour les liens à partager (WhatsApp, SMS…).
// Sur le Web : on la retrouve à partir de la page elle-même (domaine + dossier du dépôt GitHub,
// ex. https://diabateemmanuel.github.io/carreau-chinois). Sur téléphone : EXPO_PUBLIC_SITE_URL.
import { Platform } from 'react-native';

const FALLBACK = 'https://diabateemmanuel.github.io/carreau-chinois';

export function siteUrl(): string {
  if (Platform.OS === 'web') {
    const w: any = globalThis as any;
    const origin: string = w.location?.origin ?? '';
    // Le script principal est servi depuis <dossier>/_expo/static/js/web/… : on garde <dossier>.
    const script = w.document?.querySelector?.('script[src*="/_expo/static/js/web/"]');
    const src: string = script?.getAttribute?.('src') ?? '';
    const i = src.indexOf('/_expo/');
    let base = i >= 0 ? src.slice(0, i) : '';
    base = base.replace(/^https?:\/\/[^/]+/, '');
    if (origin) return origin + base.replace(/\/$/, '');
  }
  const env = process.env.EXPO_PUBLIC_SITE_URL;
  return (env && /^https:\/\//.test(env) ? env : FALLBACK).replace(/\/$/, '');
}

/** Lien qui ouvre directement l'écran « Rejoindre » avec le code déjà rempli. */
export function roomLink(code: string) {
  return `${siteUrl()}/join-room?code=${encodeURIComponent(code)}`;
}
