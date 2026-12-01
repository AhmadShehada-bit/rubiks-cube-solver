# rubiks: a 3x3x3 solver for make.fun's rubiks-cube-solver-01

An entry for [rubiks-cube-solver-01](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129): one program that
solves each drawn cube in as few half-turn moves as it can, then writes the move list to `solution.txt`.

```
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

## What a cube is here

`<instance>/cube.txt` is the 54-letter facelet string in Kociemba's order (U, R, F, D, L, B, nine facelets a face, read
row by row as the face is seen from outside with U up for R, F, L and B). A move is a face letter, a face letter and
`2`, or a face letter and `'`; U, U2 and U' each count one move, so this is the half-turn metric.

## How it solves

The search is Herbert Kociemba's two-phase algorithm, as cubejs 1.3.2 implements it: iterative deepening into the
subgroup `<U, D, R2, F2, L2, B2>` with two pruning tables, then a second search inside the moves that subgroup leaves.
`twophase.mjs` and `cube.mjs` are that solver and its cubie model (MIT, see `NOTICE`), ported to ES modules on typed
arrays, with one change of driver: instead of stopping at its first solution it keeps searching for shorter ones until
a node budget is spent.

A cube has no unique move list, so the program reads the same cube 48 ways and keeps the best answer:

- `views.mjs` builds the 24 whole-cube rotations from the cube's own geometry (a facelet permutation and the face
  names that follow it), checked in `selfTest()` against `cube.mjs`: every view commutes with every face turn, and a
  solution found on a view, read back, solves the original cube.
- `solver.mjs` runs the 24 views of the cube, then the 24 views of its inverse (a solution of the inverse, reversed and
  mirror-named, solves this one). Runs go in rounds of growing node counts, each bounded by one move under the best
  answer so far, so a cheap sweep buys a solution first and every later round prunes harder behind the shorter bound.
- Nodes are counted, never the clock: two runs on one input answer the same bytes.

`main.ts` spends a fixed 15 million nodes a cube, about 20 seconds for a set of ten on one core, and always writes a
line per cube: the plain two-phase answer is the insurance if the views leave a cube unsolved.

## Practice set

`makefun grade-local` on the published practice set scores **685,421** of 1,000,000 (10 of 10 answered, 592 to 832
points a cube, the answers 16, 21, 20, 20, 18, 20, 20, 19, 20 and 17 moves). make.fun's own two-phase 1.0.0, the house
baseline, scores 564,967 on the same set.

## Licence

MIT. `cube.mjs`, `twophase.mjs` and the interface of this solver come from cubejs 1.3.2 (MIT, Petri Lehtinen and
Ludovic Fernandez); `NOTICE` carries the attribution.
