// Infos d'écran pour adapter la mise en page (téléphone, tablette, ordinateur, paysage).
import { useWindowDimensions } from 'react-native';

export function useLayout() {
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  // Écran large : tablette/ordinateur, ou téléphone en paysage.
  const wide = width >= 900 || (landscape && width >= 560);
  const small = width < 360 || height < 600;
  // Facteur pour les tailles de texte et d'espacement (0.85 sur petits écrans, jusqu'à 1.15 sur grands).
  const k = Math.max(0.85, Math.min(1.15, Math.min(width, height) / 420));
  return { width, height, landscape, wide, small, k };
}
