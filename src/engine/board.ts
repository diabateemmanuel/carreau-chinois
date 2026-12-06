// Plateau du Carreau chinois : 9 points sur une grille 3x3.
//
//   0 ─── 1 ─── 2
//   │ ╲   │   ╱ │
//   3 ─── 4 ─── 5
//   │ ╱   │   ╲ │
//   6 ─── 7 ─── 8
//
// Lignes tracées : le carré, la croix centrale et les 2 grandes diagonales.

export type Point = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const POINTS: Point[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Position (colonne, ligne) de chaque point, de 0 à 2. */
export const COORDS: Record<Point, { x: number; y: number }> = {
  0: { x: 0, y: 0 }, 1: { x: 1, y: 0 }, 2: { x: 2, y: 0 },
  3: { x: 0, y: 1 }, 4: { x: 1, y: 1 }, 5: { x: 2, y: 1 },
  6: { x: 0, y: 2 }, 7: { x: 1, y: 2 }, 8: { x: 2, y: 2 },
};

/** Segments dessinés sur le plateau (et donc déplacements autorisés). */
export const EDGES: [Point, Point][] = [
  // horizontales
  [0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8],
  // verticales
  [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8],
  // diagonales (passent par le centre)
  [0, 4], [4, 8], [2, 4], [4, 6],
];

/** Voisins de chaque point en suivant les lignes. */
export const NEIGHBORS: Record<Point, Point[]> = POINTS.reduce((acc, p) => {
  acc[p] = EDGES.filter(([a, b]) => a === p || b === p).map(([a, b]) => (a === p ? b : a));
  return acc;
}, {} as Record<Point, Point[]>);

/** Les 8 alignements gagnants. */
export const WIN_LINES: [Point, Point, Point][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // lignes
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // colonnes
  [0, 4, 8], [2, 4, 6],            // diagonales
];
