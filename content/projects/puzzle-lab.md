---
title: Puzzle Lab
description: Logic puzzles generated as integer programs — 79 types, each puzzle shipped with a solver's proof that it has exactly one answer.
icon: i-lucide-puzzle
status: active
order: 4
tags: [julia, optimization, integer-programming]
demo: mini-sudoku
---

A logic puzzle makes a promise: there is one answer, and you can reach it. Most puzzle generators keep that promise by construction or by search, and you take it on trust. Puzzle Lab keeps it by proof. Every puzzle it produces is written as a 0-1 integer program, solved, and then *proved* to have no second solution — and the proof's statistics are stored with the puzzle.

It generates 79 types of puzzle across seven families — the Sudoku variants, arithmetic puzzles like Killer and KenKen, Nonograms and Star Battle, loop puzzles like Slitherlink and Masyu, shading puzzles like Nurikabe, and word logic like Zebra puzzles — and renders a batch as a single self-contained page, a PDF, or a print-ready book.

It is written in Julia with JuMP, and solved by HiGHS.

## One model for most of them

Most types are a grid where each cell takes one value. They share a core: one binary variable per cell and value,

$$
x_{c,v} \in \{0, 1\}, \qquad x_{c,v} = 1 \iff \text{cell } c \text{ holds value } v,
$$

with each cell holding exactly one value, and each *house* (a row, column, box, or whatever the variant calls for) holding each value exactly once:

$$
\sum_{v} x_{c,v} = 1 \quad \forall c
\qquad\qquad
\sum_{c \in H} x_{c,v} = 1 \quad \forall H, v
$$

A variant is then mostly a different list of houses. Sudoku X adds the two diagonals. Jigsaw replaces the boxes with irregular regions. Anti-Knight adds a "never repeat" group for every pair of cells a knight's move apart.

Clues that are not about repetition — a Killer cage's sum, a thermometer, a skyscraper count — are **tables**: the list of value combinations the clue allows on its cells. One binary $z_{T,t}$ chooses a row of the table, and is tied to the cells:

$$
\sum_{t \in T} z_{T,t} = 1
\qquad\qquad
x_{c,v} = \sum_{t \in T \,:\, t_c = v} z_{T,t}
$$

Written this way, the linear relaxation of a table is exactly the convex hull of its allowed combinations — the tightest linear description there is — which is much of why these models solve quickly.

## Exactly one answer

Uniqueness takes one more constraint. If $s^*$ is the answer found, add

$$
\sum_{c} x_{c,\,s^*_c} \;\le\; |\mathcal{C}| - 1
$$

which says: *agree with $s^*$ in at most all-but-one cell*. Since every feasible point fills every cell with exactly one value, this removes $s^*$ and nothing else. If the solver now proves the model infeasible, there is no second answer. That proof is the certificate.

Loop and connectivity puzzles — one closed loop, one connected wall — cannot state "connected" up front without an enormous model, so they add it lazily: solve, find the disconnected pieces, cut them off, solve again. Their uniqueness proof runs the same loop.

## How hard is it, for a person?

A solver's effort says little about how a puzzle feels. So a separate **logic rater** solves each puzzle the way a person would, applying techniques in order of strength — singles, then locked candidates, then pairs and triples — and the level is the hardest technique it needed. For the types rated this way, the generator keeps trying until the measured level equals the one asked for. The same trace becomes the step-by-step worked example shown with each type.

## Not trusting the solver either

A uniqueness proof is the solver saying "infeasible", so a wrong "infeasible" would be a fake proof. Three safeguards:

- A returned solution counts only after it is checked against every constraint.
- An "infeasible" reported with presolve on is confirmed by a second solve with presolve off. This is not paranoia: one version of the solver was seen to call a feasible model infeasible in presolve, and that model is kept as a regression test.
- Anything else — a time limit, numerical trouble — is an error, never a proof.

Every finished puzzle is then re-proved from a fresh model, and the whole batch is checked again by a separate rule checker that shares no code with the models.

## Also in the box

Generation is deterministic: the same configuration gives the same puzzles, with a fingerprint to confirm it. Duplicates are detected up to rotation, reflection and relabelling. And there is a mathematical appendix — the models, with a correctness theorem and proof for each type.

The source is not public.
