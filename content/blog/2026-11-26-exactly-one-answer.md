---
title: Exactly one answer
description: A logic puzzle is only fair if it has a single solution. Proving that takes one extra constraint — and a healthy distrust of the solver doing the proving.
tags: [puzzle-lab, optimization, integer-programming]
---

A Sudoku with two solutions is broken. At some point the solver reaches a cell where logic cannot decide, guesses, and — worse — may never find out that the other guess would have worked too. So the first duty of a puzzle generator is to make sure there is exactly one answer.

[Puzzle Lab](/projects/puzzle-lab) writes every puzzle as a 0-1 integer program. That makes "exactly one answer" a statement a solver can *prove*, and the proof is surprisingly small.

## Finding an answer is not the hard part

Take a grid puzzle with cells $\mathcal{C}$ and values $1, \dots, n$. Use one binary variable per cell and value, $x_{c,v}$, equal to 1 when cell $c$ holds $v$. The rule every such puzzle shares is that each cell holds exactly one value:

$$
\sum_{v=1}^{n} x_{c,v} = 1 \qquad \forall c \in \mathcal{C}
$$

Add the puzzle's own rules as further linear constraints, fix the given cells, and ask a solver for any feasible point. That point is an answer; call it $s^*$, where $s^*_c$ is the value it puts in cell $c$.

This shows the puzzle has *an* answer. It says nothing about whether it has another.

## One constraint to rule it out

Now add a single inequality:

$$
\sum_{c \in \mathcal{C}} x_{c,\,s^*_c} \;\le\; |\mathcal{C}| - 1
$$

The left side counts the cells that agree with $s^*$. The constraint says that count must fall short of all of them by at least one.

Two things need checking.

**It removes $s^*$.** For $s^*$ itself every term is 1, so the left side is $|\mathcal{C}|$, which is not at most $|\mathcal{C}| - 1$.

**It removes nothing else.** Take any other solution $s \ne s^*$. It differs from $s^*$ in at least one cell $c'$. Because each cell holds exactly one value, and that value is not $s^*_{c'}$, we have $x_{c',\,s^*_{c'}} = 0$. So at least one term of the sum is 0, the sum is at most $|\mathcal{C}| - 1$, and $s$ still satisfies the constraint.

So the new model's solutions are exactly the puzzle's solutions other than $s^*$. Solve it again:

- if the solver finds a point, that is a second answer, and the puzzle is rejected (or repaired — the place where the two answers differ is exactly where a clue is missing);
- if the solver proves the model **infeasible**, there is no second answer.

This kind of constraint is called a *no-good cut*: it forbids one specific assignment and nothing more. In the code it is a few lines that read almost like the argument above:

```julia
s = latin_solve!(lm)
s.feasible && s.sol == sol || error("puzzle does not solve to its answer")
add_cut!(lm, sol)
p = latin_solve!(lm)
p.feasible && error("puzzle has a second solution")
```

The second argument above leaned on the one-value-per-cell rule. That is not a detail. Without it, a point could "differ" from $s^*$ by filling a cell with two values at once, and the cut would not mean what it appears to.

## Why a proof of infeasibility is believable

"The solver searched and found nothing" sounds like an absence of evidence. It is stronger than that. A branch-and-bound solver does not sample; it partitions the whole space of assignments and closes each part with a reason — a relaxation with no solution, or a bound. When it reports infeasible, every assignment has been accounted for.

The proof can be very short. When the constraints are tight, the solver may close it without branching at all. The demo puzzle on the [project page](/projects/puzzle-lab) is one of those: zero search nodes.

## Except when the solver is wrong

There is a catch in resting a proof on the word "infeasible". If the solver ever says it by mistake, the generator would certify a puzzle that has two answers. A false *feasible* is easy to catch — check the returned point against the constraints. A false *infeasible* returns nothing to check.

And it happened: one version of the solver was observed reporting a feasible 0-1 model as infeasible during *presolve*, the phase that simplifies a model before the search. So the code that reads a solve result does not take the answer at face value:

```julia
function has_solution(m)
    if primal_status(m) == MOI.FEASIBLE_POINT
        rep = primal_feasibility_report(m; atol = 1e-5)
        isempty(rep) || error("solver returned a point that violates $(length(rep)) constraint(s)")
        return true
    end
    st = termination_status(m)
    st in (MOI.INFEASIBLE, MOI.INFEASIBLE_OR_UNBOUNDED) ||
        error("solver returned neither a solution nor a proof of infeasibility: $st")
    pre = get_attribute(m, "presolve")
    pre == "off" && return false
    set_attribute(m, "presolve", "off")
    optimize!(m)
    has_solution(m)
end
```

Three rules are in there:

1. A solution counts only after it has been checked against every constraint.
2. "Infeasible" with presolve on is not believed until a second solve, with presolve off, says the same.
3. Everything else — a time limit, numerical trouble — is an error. A solver that gives up has proved nothing, and must never be read as if it had.

The model that triggered the false report is kept in the test suite, so the guard is tested against the very case that motivated it.

## Belt, braces, and a different pair of trousers

Even a careful reading of the solver shares one weakness with the solver: both use the same model. If the model of a puzzle's rules is subtly wrong, the proof is a correct proof about the wrong puzzle.

So there are two more checks, each further from the original code than the last. Every finished puzzle is proved unique again from a model built fresh. And the finished batch is checked by a separate program — a different language, no shared code — that knows the rules of each puzzle type and verifies every answer against them directly.

None of this makes a mistake impossible. It makes one require the same error in three independent places, which is the most a generator can honestly offer — and a good deal more than "it looked unique when I tried it".
