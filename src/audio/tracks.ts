// Liste des sons du jeu.
// Musique de fond : 5 titres de Himra joués à la suite, en boucle.
// Déposer les MP3 dans assets/audio/ avec exactement ces noms de fichiers.
// Ils sont réservés aux tests tant que l'autorisation d'utilisation
// n'a pas été obtenue (cahier des charges, point 14).

export type BackgroundTrack = {
  id: string;
  title: string;
  artist: string;
  source: number; // résultat de require()
};

export const BACKGROUND_PLAYLIST: BackgroundTrack[] = [
  {
    id: 'number-one',
    title: 'NUMBER ONE (feat. Minz)',
    artist: 'Himra',
    source: require('../../assets/audio/himra-number-one.mp3'),
  },
  {
    id: 'banger',
    title: 'BANGER',
    artist: 'Himra',
    source: require('../../assets/audio/himra-banger.mp3'),
  },
  {
    id: 'vetements',
    title: 'VETEMENTS',
    artist: 'Himra',
    source: require('../../assets/audio/himra-vetements.mp3'),
  },
  {
    id: 'yorobo-drill-acte-3',
    title: 'YOROBO DRILL ACTE 3',
    artist: 'Himra',
    source: require('../../assets/audio/himra-yorobo-drill-acte-3.mp3'),
  },
  {
    id: 'djorobite',
    title: 'DJOROBITE',
    artist: 'Himra',
    source: require('../../assets/audio/himra-djorobite.mp3'),
  },
];

export const SOUND_EFFECTS = {
  joinGame: require('../../assets/audio/join-game.mp3'),
  gameOver: require('../../assets/audio/game-over.mp3'),
  loserTaunt: require('../../assets/audio/loser-taunt.mp3'),
} as const;

export type SoundEffectName = keyof typeof SOUND_EFFECTS;
