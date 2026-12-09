/**
 * Renderer-independent 3x3x3 twisty-cube state.
 *
 * Every piece keeps an integer grid position (-1, 0, 1 on each axis) and an
 * integer 3x3 rotation matrix, so committed state never accumulates float drift.
 */

export type Axis = 0 | 1 | 2; // x, y, z
export type Layer = -1 | 0 | 1;
export type Dir = 1 | -1; // +90deg or -90deg about the positive axis (right-hand rule)

export type Move = { axis: Axis; layer: Layer; dir: Dir };

export type Vec3i = [number, number, number];
/** Row-major 3x3 integer rotation matrix. */
export type Mat3i = [number, number, number, number, number, number, number, number, number];

export type PieceState = {
  /** Index into the flat skill list (0..26). */
  id: number;
  pos: Vec3i;
  rot: Mat3i;
};

const IDENTITY: Mat3i = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Integer rotation matrix for a quarter turn about `axis` in direction `dir`. */
export function quarterTurnMatrix(axis: Axis, dir: Dir): Mat3i {
  const s = dir;
  if (axis === 0) return [1, 0, 0, 0, 0, -s, 0, s, 0];
  if (axis === 1) return [0, 0, s, 0, 1, 0, -s, 0, 0];
  return [0, -s, 0, s, 0, 0, 0, 0, 1];
}

function mulMat(a: Mat3i, b: Mat3i): Mat3i {
  const r = new Array(9).fill(0) as Mat3i;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let v = 0;
      for (let k = 0; k < 3; k++) v += a[i * 3 + k] * b[k * 3 + j];
      r[i * 3 + j] = v;
    }
  return r;
}

function mulVec(m: Mat3i, v: Vec3i): Vec3i {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/**
 * Solved layout: piece `id` = group * 9 + row * 3 + col.
 * Group 0 is the front layer (z = 1), group 1 the middle (z = 0), group 2 the back (z = -1).
 * Inside a layer, data order fills top row first, left to right.
 */
export function solvedPosition(id: number): Vec3i {
  const group = Math.floor(id / 9);
  const i = id % 9;
  const row = Math.floor(i / 3);
  const col = i % 3;
  return [col - 1, 1 - row, 1 - group];
}

export const inverse = (m: Move): Move => ({ ...m, dir: (m.dir === 1 ? -1 : 1) as Dir });

export class CubePuzzle {
  pieces: PieceState[];
  history: Move[] = [];

  constructor() {
    this.pieces = Array.from({ length: 27 }, (_, id) => ({ id, pos: solvedPosition(id), rot: [...IDENTITY] as Mat3i }));
  }

  /** Pieces currently in the given layer. */
  layerPieces(axis: Axis, layer: Layer): PieceState[] {
    return this.pieces.filter((p) => p.pos[axis] === layer);
  }

  pieceAt(pos: Vec3i): PieceState | undefined {
    return this.pieces.find((p) => p.pos[0] === pos[0] && p.pos[1] === pos[1] && p.pos[2] === pos[2]);
  }

  /** Apply a quarter turn. `record` false is used when undoing so history shrinks. */
  turn(axis: Axis, layer: Layer, dir: Dir, record = true) {
    const m = quarterTurnMatrix(axis, dir);
    for (const p of this.layerPieces(axis, layer)) {
      p.pos = mulVec(m, p.pos);
      p.rot = mulMat(m, p.rot);
    }
    if (!record) return;
    const last = this.history[this.history.length - 1];
    // A move followed by its inverse cancels out; keep the history short so Sort stays short.
    if (last && last.axis === axis && last.layer === layer && last.dir === -dir) this.history.pop();
    else this.history.push({ axis, layer, dir });
  }

  apply(move: Move, record = true) {
    this.turn(move.axis, move.layer, move.dir, record);
  }

  isSolved(): boolean {
    return this.pieces.every((p) => {
      const s = solvedPosition(p.id);
      return p.pos[0] === s[0] && p.pos[1] === s[1] && p.pos[2] === s[2] && p.rot.every((v, i) => v === IDENTITY[i]);
    });
  }

  reset() {
    for (const p of this.pieces) {
      p.pos = solvedPosition(p.id);
      p.rot = [...IDENTITY] as Mat3i;
    }
    this.history = [];
  }

  /** Random moves, avoiding a move that immediately undoes the previous one or repeats its layer. */
  static randomMoves(count: number, rand: () => number = Math.random, after?: Move): Move[] {
    const moves: Move[] = [];
    let prev = after;
    while (moves.length < count) {
      const axis = Math.floor(rand() * 3) as Axis;
      const layer = (Math.floor(rand() * 3) - 1) as Layer;
      const dir = (rand() < 0.5 ? 1 : -1) as Dir;
      if (prev && prev.axis === axis && prev.layer === layer) continue;
      const m = { axis, layer, dir };
      moves.push(m);
      prev = m;
    }
    return moves;
  }
}

/**
 * Keyboard notation. Clockwise as seen from the named face.
 * M follows L, E follows D, S follows F.
 */
export const KEY_MOVES: Record<string, Move> = {
  r: { axis: 0, layer: 1, dir: -1 },
  l: { axis: 0, layer: -1, dir: 1 },
  m: { axis: 0, layer: 0, dir: 1 },
  u: { axis: 1, layer: 1, dir: -1 },
  d: { axis: 1, layer: -1, dir: 1 },
  e: { axis: 1, layer: 0, dir: 1 },
  f: { axis: 2, layer: 1, dir: -1 },
  b: { axis: 2, layer: -1, dir: 1 },
  s: { axis: 2, layer: 0, dir: -1 },
};
