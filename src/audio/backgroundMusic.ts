// Musique de fond : playlist Himra jouée en boucle pendant la partie.
// Indépendante des effets sonores, préférences locales à l'appareil.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { BACKGROUND_PLAYLIST, type BackgroundTrack } from './tracks';

type Listener = (state: MusicState) => void;

export type MusicState = {
  playing: boolean;
  enabled: boolean;
  volume: number; // 0..1
  current: BackgroundTrack | null;
};

let player: AudioPlayer | null = null;
let index = 0;
let order: number[] = [];
let state: MusicState = { playing: false, enabled: true, volume: 0.5, current: null };
const listeners = new Set<Listener>();

function emit(patch: Partial<MusicState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

function shuffledOrder(): number[] {
  const arr = BACKGROUND_PLAYLIST.map((_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function loadTrack(i: number) {
  const track = BACKGROUND_PLAYLIST[order[i]];
  if (!player) {
    player = createAudioPlayer(track.source);
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) next();
    });
  } else {
    player.replace(track.source);
  }
  player.loop = false; // on enchaîne les titres au lieu de boucler sur un seul
  player.volume = state.volume;
  emit({ current: track });
}

/** Démarre la playlist (à appeler au début de la partie, après une action du joueur sur le Web). */
export function startMusic() {
  if (!state.enabled) return;
  // Déjà chargée : on ne recharge pas le fichier (démarrage instantané).
  if (player && state.current) {
    if (!state.playing) { player.play(); emit({ playing: true }); }
    return;
  }
  order = shuffledOrder();
  index = 0;
  loadTrack(index);
  player?.play();
  emit({ playing: true });
}

/** Titre suivant ; revient au premier après le 5e (boucle infinie). */
export function next() {
  if (!player || order.length === 0) return;
  index = (index + 1) % order.length;
  loadTrack(index);
  if (state.playing) player.play();
}

export function pauseMusic() {
  player?.pause();
  emit({ playing: false });
}

export function resumeMusic() {
  if (!state.enabled) return;
  if (!player) return startMusic();
  player.play();
  emit({ playing: true });
}

export function togglePlayPause() {
  state.playing ? pauseMusic() : resumeMusic();
}

export function setMusicVolume(v: number) {
  const volume = Math.max(0, Math.min(1, v));
  if (player) player.volume = volume;
  emit({ volume });
}

export function setMusicEnabled(enabled: boolean) {
  emit({ enabled });
  if (!enabled) pauseMusic();
}

/** Arrêt complet (fin de partie). */
export function stopMusic() {
  if (player) {
    player.pause();
    player.remove();
    player = null;
  }
  emit({ playing: false, current: null });
}

export function getMusicState() {
  return state;
}

export function subscribeMusic(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
