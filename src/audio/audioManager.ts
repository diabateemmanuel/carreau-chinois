// Configuration globale de l'audio (à appeler une fois au lancement de l'appli).
import { setAudioModeAsync } from 'expo-audio';

export async function initAudio() {
  await setAudioModeAsync({
    playsInSilentMode: true,          // iOS : les sons jouent même en mode silencieux
    shouldPlayInBackground: false,    // la musique s'arrête quand on quitte l'appli
    interruptionMode: 'duckOthers',   // baisse les autres applis audio au lieu de les couper
  });
}

export * from './backgroundMusic';
export * from './soundEffects';
export * from './audioEvents';
