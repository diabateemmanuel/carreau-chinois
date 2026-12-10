// Préférences de l'appareil (audio, vibrations, noms). Sauvegardées et appliquées au lancement.
import { useEffect, useState } from 'react';
import { load, save } from './storage';
import { setMusicEnabled, setMusicVolume } from '../audio/backgroundMusic';
import { setEffectsEnabled, setEffectsVolume, setTauntEnabled } from '../audio/soundEffects';

export type Settings = {
  musicEnabled: boolean;
  musicVolume: number;
  effectsEnabled: boolean;
  effectsVolume: number;
  tauntEnabled: boolean;
  haptics: boolean;
  name1: string;
  name2: string;
  myName: string; // ton nom contre l'ordi et en ligne
  theme: 'auto' | 'light' | 'dark'; // apparence
};

const KEY = 'cc.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  musicEnabled: true,
  musicVolume: 0.5,
  effectsEnabled: true,
  effectsVolume: 1,
  tauntEnabled: true,
  haptics: true,
  name1: 'Joueur X',
  name2: 'Joueur O',
  myName: '',
  theme: 'auto',
};

let current: Settings = DEFAULT_SETTINGS;
const listeners = new Set<(s: Settings) => void>();

function applyAudio(s: Settings) {
  setMusicEnabled(s.musicEnabled);
  setMusicVolume(s.musicVolume);
  setEffectsEnabled(s.effectsEnabled);
  setEffectsVolume(s.effectsVolume);
  setTauntEnabled(s.tauntEnabled);
}

function sanitize(s: any): Settings {
  const d = DEFAULT_SETTINGS;
  const b = (v: unknown, f: boolean) => (typeof v === 'boolean' ? v : f);
  const v01 = (v: unknown, f: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : f);
  const name = (v: unknown, f: string) => (typeof v === 'string' ? v.slice(0, 14) : f);
  return {
    musicEnabled: b(s?.musicEnabled, d.musicEnabled),
    musicVolume: v01(s?.musicVolume, d.musicVolume),
    effectsEnabled: b(s?.effectsEnabled, d.effectsEnabled),
    effectsVolume: v01(s?.effectsVolume, d.effectsVolume),
    tauntEnabled: b(s?.tauntEnabled, d.tauntEnabled),
    haptics: b(s?.haptics, d.haptics),
    // Anciens noms par défaut (version à pions) remplacés par les nouveaux.
    name1: s?.name1 === 'Noir' ? d.name1 : name(s?.name1, d.name1),
    name2: s?.name2 === 'Bois' ? d.name2 : name(s?.name2, d.name2),
    myName: name(s?.myName, d.myName),
    theme: s?.theme === 'light' || s?.theme === 'dark' ? s.theme : 'auto',
  };
}

export async function loadSettings() {
  current = sanitize(await load(KEY, DEFAULT_SETTINGS));
  applyAudio(current);
  listeners.forEach((l) => l(current));
}

export function getSettings() {
  return current;
}

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  if (patch.musicVolume !== undefined) current.musicVolume = Math.max(0, Math.min(1, patch.musicVolume));
  if (patch.effectsVolume !== undefined) current.effectsVolume = Math.max(0, Math.min(1, patch.effectsVolume));
  applyAudio(current);
  listeners.forEach((l) => l(current));
  save(KEY, current);
}

export function useSettings(): Settings {
  const [s, setS] = useState(current);
  useEffect(() => {
    listeners.add(setS);
    setS(current);
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}
