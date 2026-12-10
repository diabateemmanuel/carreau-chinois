// Mode « coach » secret : certains noms affichent les meilleurs coups au joueur qui les porte.
// Le nom n'apparaît pas en clair dans le code publié (seulement son empreinte).
const SECRETS = new Set(['65e0ed70']);

function fingerprint(s: string) {
  let x = 0x811c9dc5;
  for (const c of s) {
    x ^= c.codePointAt(0)!;
    x = Math.imul(x, 0x01000193) >>> 0;
  }
  return x.toString(16);
}

/** Vrai si ce nom active les conseils (majuscules, accents et espaces ignorés). */
export function isCoachName(name: string | null | undefined) {
  if (!name) return false;
  const n = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '').toLowerCase();
  return SECRETS.has(fingerprint('carreau:' + n));
}
