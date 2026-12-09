// Respecte le réglage « Réduire les animations » du téléphone / de l'ordinateur.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

let cached = false;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(cached);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v: boolean) => { cached = v; if (alive) setReduced(v); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => { cached = v; setReduced(v); });
    return () => { alive = false; sub?.remove?.(); };
  }, []);
  return reduced;
}
