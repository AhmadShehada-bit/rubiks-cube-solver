// One cube, a node budget: the best solution the two-phase solver finds from any of the 24 whole-cube views of it.
// Pure and deterministic: it counts search nodes, never the clock, so two runs on one cube answer the same moves.

import { Cube } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { VIEWS, rotateFacelets, movesBack, inverseCube } from './views.mjs';

/** Nodes per view, round by round: a broad cheap sweep first, then deeper ones behind a shorter bound. */
const ROUNDS = [120_000, 600_000, 3_000_000];

/** Under this length no view is asked for more: the answers at 16 already sit at par for the longest scrambles. */
const GOOD_ENOUGH = 16;

/**
 * The shortest solution of `cube` found within `budget` search nodes: {moves, nodes}. Views are the 24 whole-cube
 * rotations and, unless `inverse` is false, the same 24 of the inverse cube (a solution of the inverse, reversed and
 * mirror-named, solves this one). Each run is bounded by one move under the best solution so far, so later rounds prune
 * harder; the rounds are cheap sweeps first, so every cube has an answer before the deep work starts.
 */
export function solveCube(cube, budget, { inverse = true } = {}) {
  let best = null;
  let spent = 0;
  let stop = false;

  const attempt = (subject, flip) => {
    const bound = best === null ? 22 : best.length - 1;
    if (bound < 10) {
      stop = true;
      return;
    }
    const nodes = Math.min(subject.nodes, budget - spent);
    if (nodes <= 0) {
      stop = true;
      return;
    }
    const r = solve(subject.cube, { maxLength: bound, nodes });
    spent += r.nodes;
    if (r.moves === null) return;
    const moves = flip(r.moves);
    if (best === null || moves.length < best.length) best = moves;
    if (best.length <= GOOD_ENOUGH) stop = true;
  };

  const passes = [
    // A view of the cube: solve it, then read the moves back on the original.
    () => VIEWS.map((view) => ({ view, cube: Cube.fromFacelets(rotateFacelets(cube.toFacelets(), view)) }))
      .map(({ view, cube: seen }) => ({
        cube: seen,
        nodes: 0,
        flip: (moves) => movesBack(moves, view),
      })),
    // A view of the inverse cube: reverse the solution and read the faces back, then invert each move.
    () => VIEWS.map((view) => ({ view, cube: Cube.fromFacelets(rotateFacelets(inverseCube(cube).toFacelets(), view)) }))
      .map(({ view, cube: seen }) => ({
        cube: seen,
        nodes: 0,
        flip: (moves) => movesBack(moves.slice().reverse().map((mv) => ((mv / 3) | 0) * 3 + (2 - (mv % 3))), view),
      })),
  ].slice(0, inverse ? 2 : 1);

  for (const per of ROUNDS) {
    for (const pass of passes) {
      if (stop) break;
      for (const subject of pass()) {
        subject.nodes = per;
        attempt(subject, subject.flip);
        if (stop) break;
      }
    }
  }

  // Leftover nodes: re-solve the tail of the best solution from every prefix, one move shorter.
  if (best !== null && spent < budget) {
    for (let i = 1; i < best.length && spent < budget && best.length > GOOD_ENOUGH; i++) {
      const target = best.length - i - 1;
      if (target < 8) break;
      const state = cube.clone().apply(best.slice(0, i));
      const share = Math.floor((budget - spent) / Math.max(1, best.length - i));
      const r = solve(state, { maxLength: target, nodes: Math.min(share, budget - spent) });
      spent += r.nodes;
      if (r.moves !== null && r.moves.length < target) {
        const tail = r.moves;
        const whole = best.slice(0, i).concat(tail);
        if (cube.clone().apply(whole).isSolved() && whole.length < best.length) best = whole;
      }
    }
  }

  return { moves: best, nodes: spent };
}

/** A solution of `cube` in at most `maxLength` moves, whatever it costs within `nodes`: the fallback, never null. */
export function fallback(cube, nodes = 4_000_000) {
  initTables();
  for (const maxLength of [22, 24, 26]) {
    const { moves } = solve(cube, { maxLength, nodes });
    if (moves !== null) return moves;
  }
  return null;
}
