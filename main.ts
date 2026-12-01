// rubiks-cube-solver-01: solves each drawn cube with the shortest move list it can find in the time one wall allows.
//
// A cube's solution is never unique, so the search is run over many readings of the same cube: the 24 whole-cube
// rotations, then the 24 of the inverse cube (a solution of the inverse, reversed and mirror-named, solves this one).
// Each reading is Kociemba's two-phase search (twophase.mjs, after cubejs 1.3.2; MIT, NOTICE), bounded by one move
// under the best answer so far. Readings are visited in rounds of growing node counts, so a cheap sweep buys a
// solution first and every later round prunes harder behind the shorter bound. Nodes are counted, never the clock:
// two runs on one input answer the same moves.
//
//   MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './twophase.mjs';
import { fallback, solveCube } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Search nodes each cube may spend on shortening its answer: ten cubes share one wall (see README). */
const NODES_PER_CUBE = Number(process.env.MAKEFUN_NODES_PER_CUBE ?? (process.argv[2] ? Number(process.argv[2]) : 25_000_000));

initTables();

for (const id of readdirSync(I).sort()) {
  const dir = join(O, id);
  mkdirSync(dir, { recursive: true });
  let moves = null;
  try {
    const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
    if (cube !== null) {
      moves = solveCube(cube, NODES_PER_CUBE, { inverse: true }).moves;
      // The views answer on their own; the plain two-phase is the insurance for a cube they leave unsolved.
      if (moves === null) moves = fallback(cube);
      if (moves === null || !cube.clone().apply(moves).isSolved()) moves = null;
    }
  } catch {
    moves = null;
  }
  writeFileSync(join(dir, 'solution.txt'), (moves === null ? '' : moves.map(moveName).join(' ')) + '\n');
}
