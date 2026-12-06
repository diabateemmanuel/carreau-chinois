// Vibrations légères sur téléphone (rien sur le Web). Désactivables dans les paramètres.
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getSettings } from '../store/settings';

const ok = () => Platform.OS !== 'web' && getSettings().haptics;

export function tap() {
  if (ok()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function success() {
  if (ok()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function warning() {
  if (ok()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
