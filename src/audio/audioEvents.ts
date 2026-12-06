// Branche les événements de partie sur les sons (cahier des charges §5.2).
// Chaque son n'est joué qu'une fois par partie.
import { playEffect } from './soundEffects';
import { startMusic, stopMusic } from './backgroundMusic';

const played = new Map<string, Set<string>>(); // gameId -> événements déjà joués

function once(gameId: string, event: string, fn: () => void) {
  const set = played.get(gameId) ?? new Set<string>();
  if (set.has(event)) return;
  set.add(event);
  played.set(gameId, set);
  fn();
}

/** Le 2e joueur rejoint, la partie est prête. */
export function onPlayerJoined(gameId: string) {
  once(gameId, 'join', () => {
    playEffect('joinGame');
    startMusic();
  });
}

/** Résultat officiellement confirmé. localPlayerId = joueur sur cet appareil. */
export function onGameOver(gameId: string, localPlayerId: string, loserId: string | null) {
  once(gameId, 'end', () => {
    stopMusic();
    playEffect('gameOver');
    if (loserId && loserId === localPlayerId) {
      // Son provocateur uniquement chez le perdant, après le son de fin.
      setTimeout(() => playEffect('loserTaunt'), 3300);
    }
  });
}

export function resetGameAudio(gameId: string) {
  played.delete(gameId);
}
