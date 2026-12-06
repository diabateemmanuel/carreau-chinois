// Effets sonores : indépendants de la musique de fond.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { SOUND_EFFECTS, type SoundEffectName } from './tracks';

let enabled = true;
let tauntEnabled = true;
let volume = 1;
const players: Partial<Record<SoundEffectName, AudioPlayer>> = {};

function getPlayer(name: SoundEffectName) {
  if (!players[name]) players[name] = createAudioPlayer(SOUND_EFFECTS[name]);
  return players[name]!;
}

export function playEffect(name: SoundEffectName) {
  if (!enabled) return;
  if (name === 'loserTaunt' && !tauntEnabled) return;
  const p = getPlayer(name);
  p.volume = volume;
  p.seekTo(0);
  p.play();
}

export const setEffectsEnabled = (v: boolean) => { enabled = v; };
export const setTauntEnabled = (v: boolean) => { tauntEnabled = v; };
export const setEffectsVolume = (v: number) => { volume = Math.max(0, Math.min(1, v)); };
