// Retour à l'accueil, qui marche toujours : même si on est arrivé par un lien partagé
// ou après avoir actualisé la page (pas d'historique).
import { router } from 'expo-router';

export function goHome() {
  const r: any = router;
  if (typeof r.canDismiss === 'function' && r.canDismiss()) r.dismissAll();
  else r.replace('/');
}

/** Retour à l'écran précédent, ou à l'accueil s'il n'y en a pas. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else goHome();
}
