// Whole-cube views for the two-phase solver: the 24 rotations of the cube, the inverse cube, and the
// mapping of a solution found on a view back to the original cube. Built from the cube's geometry, so
// each rotation is derived rather than typed in; selfTest() checks them against cube.mjs.

import { Cube, FACES } from './cube.mjs';

const NORMALS = [
  [0, 1, 0], // U
  [1, 0, 0], // R
  [0, 0, 1], // F
  [0, -1, 0], // D
  [-1, 0, 0], // L
  [0, 0, -1], // B
];
const faceOfNormal = (n) => NORMALS.findIndex((m) => m[0] === n[0] && m[1] === n[1] && m[2] === n[2]);

// Facelet positions and normals, in cube.txt's order (see cube.mjs's header).
const COORD = [];
const NORMAL = [];
for (let fi = 0; fi < 6; fi++) {
  for (let k = 0; k < 9; k++) {
    const row = (k / 3) | 0;
    const col = k % 3;
    let x, y, z;
    if (fi === 0) { x = -1 + col; y = 1; z = -1 + row; } // U
    else if (fi === 3) { x = -1 + col; y = -1; z = 1 - row; } // D
    else if (fi === 2) { x = -1 + col; y = 1 - row; z = 1; } // F
    else if (fi === 5) { x = 1 - col; y = 1 - row; z = -1; } // B
    else if (fi === 1) { x = 1; y = 1 - row; z = 1 - col; } // R
    else { x = -1; y = 1 - row; z = -1 + col; } // L
    COORD.push([x, y, z]);
    NORMAL.push(NORMALS[fi]);
  }
}
const keyOf = (p, n) => `${p[0]},${p[1]},${p[2]}|${n[0]},${n[1]},${n[2]}`;
const FACEletAt = new Map();
for (let i = 0; i < 54; i++) FACEletAt.set(keyOf(COORD[i], NORMAL[i]), i);

const mul = (a, b) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]));
const vec = (m, v) => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
const transpose = (m) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => m[c][r]));

const ROT_X = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
const ROT_Y = [[0, 0, -1], [0, 1, 0], [1, 0, 0]];
const IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const keyOfMatrix = (m) => m.flat().join(',');

/** The 24 orientations, in a stable order (breadth-first from the identity). */
export const ORIENTATIONS = (() => {
  const seen = new Map([[keyOfMatrix(IDENTITY), IDENTITY]]);
  const queue = [IDENTITY];
  for (let head = 0; head < queue.length; head++) {
    const m = queue[head];
    for (const g of [ROT_X, ROT_Y]) {
      const next = mul(g, m);
      const k = keyOfMatrix(next);
      if (!seen.has(k)) { seen.set(k, next); queue.push(next); }
    }
  }
  return queue;
})();

/** A view: its orientation, the facelet permutation (`source[j]`), and the face map back to the cube. */
export const VIEWS = ORIENTATIONS.map((m) => {
  const inv = transpose(m);
  const source = new Int16Array(54);
  for (let j = 0; j < 54; j++) {
    const p = vec(inv, COORD[j]);
    const n = vec(inv, NORMAL[j]);
    source[j] = FACEletAt.get(keyOf(p, n));
  }
  // A move on the rotated cube names a face after the rotation; `faceBack[f]` is that face before it.
  const faceBack = new Int8Array(6);
  const faceForward = new Int8Array(6);
  for (let f = 0; f < 6; f++) {
    const after = faceOfNormal(vec(m, NORMALS[f]));
    faceBack[after] = f;
    faceForward[f] = after;
  }
  return { m, source, faceBack, faceForward };
});

/** The facelet string of `s` seen through a view: positions are permuted and the face names follow them. */
export function rotateFacelets(s, view) {
  let out = '';
  for (let j = 0; j < 54; j++) out += FACES[view.faceForward[FACES.indexOf(s[view.source[j]])]];
  return out;
}

/** A move list found on a view, as move numbers on the original cube. */
export function movesBack(moves, view) {
  if (moves === null) return null;
  return moves.map((mv) => view.faceBack[(mv / 3) | 0] * 3 + (mv % 3));
}

/** The inverse cube: g^-1, from g's cubie permutation and orientations. */
export function inverseCube(cube) {
  const cp = new Array(8);
  const co = new Array(8);
  for (let i = 0; i < 8; i++) {
    cp[cube.cp[i]] = i;
    co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 12; i++) {
    ep[cube.ep[i]] = i;
    eo[cube.ep[i]] = cube.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** Throws unless the geometry, the rotations and the inverse match cube.mjs. */
export function selfTest() {
  if (ORIENTATIONS.length !== 24) throw new Error('orientations: ' + ORIENTATIONS.length);
  const s = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
  if (rotateFacelets(s, VIEWS[0]) !== s) throw new Error('identity view changed the solved cube');
  for (const v of VIEWS) {
    const chars = new Set(v.source);
    if (chars.size !== 54) throw new Error('view is not a permutation');
    // The inverse of the face map undoes the face map.
    for (let f = 0; f < 6; f++) {
      const after = faceOfNormal(vec(v.m, NORMALS[f]));
      if (v.faceBack[after] !== f) throw new Error('face map does not invert');
    }
  }
  // Four quarter turns of a view are the identity.
  let m = IDENTITY;
  for (let i = 0; i < 4; i++) m = mul(ROT_X, m);
  if (keyOfMatrix(m) !== keyOfMatrix(IDENTITY)) throw new Error('four quarter turns are not the identity');

  // A random scramble, its inverse cube and the inverse of its move list agree.
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 18;
  for (let trial = 0; trial < 5; trial++) {
    const scramble = [];
    let last = -1;
    for (let i = 0; i < 18; i++) {
      let mv = rnd();
      while (((mv / 3) | 0) === ((last / 3) | 0)) mv = rnd();
      scramble.push(mv);
      last = mv;
    }
    const c = new Cube().apply(scramble);
    const inverse = inverseCube(c);
    const byMoves = new Cube().apply(scramble.slice().reverse().map((mv) => ((mv / 3) | 0) * 3 + (2 - (mv % 3))));
    if (inverse.toFacelets() !== byMoves.toFacelets()) throw new Error('inverseCube disagrees with the inverse move list');
    if (!inverse.clone().apply(scramble).isSolved()) throw new Error('inverse cube then the scramble is not solved');
  }
  // A solution on a view, mapped back, solves the original cube.
  const scramble = [0, 13, 5, 7, 11, 2, 16, 3];
  const c = new Cube().apply(scramble);
  const view = VIEWS[7];
  const seen = Cube.fromFacelets(rotateFacelets(c.toFacelets(), view));
  if (seen === null) throw new Error('a view of a cube is not a cube');
  const inverseMoves = scramble.slice().reverse().map((mv) => ((mv / 3) | 0) * 3 + (2 - (mv % 3)));
  // The same solution, in the rotated cube's coordinates: faces are renamed by the rotation.
  const fakeSolution = inverseMoves.map((mv) => view.faceForward[(mv / 3) | 0] * 3 + (mv % 3));
  if (!seen.clone().apply(fakeSolution).isSolved()) throw new Error('view cube does not solve on its view');
  const back = movesBack(fakeSolution, view);
  if (!c.clone().apply(back).isSolved()) throw new Error('moves mapped back do not solve the original');

  // Every view commutes with every face turn: turning then looking equals looking then turning.
  for (const v of VIEWS) {
    for (let mv = 0; mv < 18; mv++) {
      const turned = rotateFacelets(c.clone().apply([mv]).toFacelets(), v);
      const seenCube = Cube.fromFacelets(rotateFacelets(c.toFacelets(), v));
      if (seenCube === null) throw new Error('a view of a cube is not a cube');
      const seenTurned = seenCube.apply([v.faceForward[(mv / 3) | 0] * 3 + (mv % 3)]).toFacelets();
      if (turned !== seenTurned) throw new Error('a view does not commute with a face turn');
    }
  }
  return true;
}
