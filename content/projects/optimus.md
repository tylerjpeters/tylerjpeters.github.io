---
title: Optimus
description: A browser-based workbench for scheduling and optimization models — describe the problem, enter the data in tables, and solve it on your own device.
icon: i-lucide-chart-spline
status: in progress
order: 3
tags: [rust, webassembly, optimization, scheduling]
demo: transport-solver
url: https://tylerjpeters.github.io/optimus/
---

Rosters, on-call rotas, timetables, league seasons, a job shop — these are all the same kind of problem: a set of decisions, rules they must respect, and something to make as good as possible. The mathematics for solving them is decades old and very good. What is missing is a way in for the person who actually has the problem.

Optimus is an attempt at that way in. You describe the problem as a model, enter data in tables, and solve it in the browser. **[Open Optimus](https://tylerjpeters.github.io/optimus/)** to try it. The solvers run on your own device; the model and data are not sent anywhere to be solved.

## One model, several ways to see it

The model is text, in a language in the style of AMPL. Here is a complete one — ship goods from plants to markets at the lowest cost:

```ampl
set PLANT;
set MARKET;

param supply {PLANT} >= 0;            # units available at each plant
param demand {MARKET} >= 0;           # units required at each market
param cost {PLANT, MARKET} >= 0;      # cost to ship one unit

check enough_supply: sum {p in PLANT} supply[p] >= sum {m in MARKET} demand[m];

var ship {PLANT, MARKET} >= 0;

subject to within_supply {p in PLANT}:
    sum {m in MARKET} ship[p, m] <= supply[p];

subject to meet_demand {m in MARKET}:
    sum {p in PLANT} ship[p, m] >= demand[m];

minimize total_cost:
    sum {p in PLANT, m in MARKET} cost[p, m] * ship[p, m];
```

Which is this, in the notation it came from:

$$
\begin{aligned}
\min \quad & \sum_{p \in P} \sum_{m \in M} c_{pm}\, x_{pm} \\
\text{s.t.} \quad & \sum_{m \in M} x_{pm} \le s_p && \forall p \in P \\
& \sum_{p \in P} x_{pm} \ge d_m && \forall m \in M \\
& x_{pm} \ge 0
\end{aligned}
$$

With two plants and three markets, Optimus reports an optimal cost of 1707.5. You can change the numbers and re-solve it at the bottom of this page, or load the same model in [the app itself](https://tylerjpeters.github.io/optimus/).

Not everyone wants to read that text, and they should not have to. The same model document is shown at three levels:

- a **gallery of templates** and a guided flow that asks for data and rules step by step and never shows the model;
- a **workbench** with the model as text (with completion, hover, rename and formatting), as cards of typeset mathematics, and as forms over a catalogue of reusable rules;
- **data tables** generated from the model's declarations, and **results** as timelines, roster grids, calendars and tables.

These are views of one document rather than separate representations. A rule form edits an argument in the model text — precisely that argument, leaving comments and layout alone — which is possible because the parser keeps a lossless syntax tree.

## Scheduling, not only linear programs

The language has interval variables, so scheduling problems are stated directly. A job shop, where each machine runs one operation at a time:

```ampl
var task {o in OP} interval size dur[o];

subject to in_order {(j, k) in OP: k < n_ops[j]}:
    end_of(task[j, k]) <= start_of(task[j, k + 1]);

subject to one_at_a_time {m in MACHINE}:
    no_overlap {o in OP: on[o] = m} task[o];

minimize makespan:
    max {o in OP} end_of(task[o]);
```

Rules can be **soft** — each violation costs its weight instead of making the model infeasible — and objectives can be ranked, so the second is optimised only among solutions that are best for the first:

```ampl
soft weekends_off {e in EMP, d in DAY: is_weekend(d)} weight 40:
    on_duty[e, d] = 0;
```

## How it is built

The core is a Rust workspace arranged as a staged compiler: text → lossless syntax tree → checked declarations → a *flat* model, where the model has been combined with the data into concrete variables and rows → a solver. Every row in the flat model keeps the name of the statement it came from, which is what lets an infeasible model be explained in the model's own terms.

There are three solvers behind one interface, and the model is routed to one that can handle it:

- **HiGHS** for linear and mixed-integer models;
- a **constraint-programming** solver for scheduling;
- a **local search** for quick answers on large linear models.

Every solution is checked against the flat model independently of the solver that produced it before it is shown.

The core compiles to WebAssembly and each solve runs in its own Web Worker, so the page stays responsive and a long solve can be stopped. The web app is Vue; projects are stored in the browser as plain text. The same core is also a command-line tool.

## Status

Linear, mixed-integer and scheduling models work end to end, from a template to the model text behind it, with about twenty example models used as tests. Still open: warm starts, local search for scheduling models, and expressing the newer logical and scheduling constraints for the linear solvers, which today need the constraint-programming solver. The source is not public.
