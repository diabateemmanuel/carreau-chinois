import { useEffect, useState } from 'react';
import { getMusicState, subscribeMusic, type MusicState } from '../audio/backgroundMusic';

/** État de la musique de fond, mis à jour en direct. */
export function useMusic(): MusicState {
  const [state, setState] = useState(getMusicState());
  useEffect(() => {
    const unsub = subscribeMusic(setState);
    return () => { unsub(); };
  }, []);
  return state;
}
