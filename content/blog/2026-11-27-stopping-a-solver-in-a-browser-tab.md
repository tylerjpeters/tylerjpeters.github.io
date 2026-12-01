---
title: Stopping a solver in a browser tab
description: Optimus runs optimization solvers inside the page. Starting one is easy. Stopping one — and keeping the answer it had so far — turned out to be the real design problem.
tags: [optimus, webassembly, optimization]
---

[Optimus](/projects/optimus) solves scheduling and optimization models in the browser — you can [try it here](https://tylerjpeters.github.io/optimus/). The solvers are compiled to WebAssembly and run on the device of the person with the problem.

That has an obvious first consequence: a solver is a long, tight loop, and a browser tab has one thread for everything the user can see. Run the solver there and the page freezes until it finishes. So each solve gets its own Web Worker, and the page talks to it by messages.

The less obvious consequence is about **stopping**. Solvers for hard problems are *anytime* algorithms: they find a workable answer quickly, then spend the rest of their time improving it and trying to prove that no better one exists. Most of the value arrives early. Someone building next month's rota wants to press Stop after twenty seconds and take the best plan found so far. Stop is not an error path. It is how the tool is normally used.

## A worker cannot hear you

The page asks a worker to do things by posting messages. A worker receives a message when it returns to its event loop. A solver in the middle of a search does not return to its event loop — that is the whole point of it. A "please stop" message would sit in the queue until the solve had finished on its own.

There are two ways out, and Optimus uses both.

## The polite way: shared memory

If the page and the worker can share memory, the page can set a flag and the solver can look at it. No message is needed; the solver just reads a number now and then.

```ts
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
// Cooperative stop needs SharedArrayBuffer, which needs cross-origin isolation.
const stopFlag = globalThis.crossOriginIsolated ? new SharedArrayBuffer(4) : null
```

On the Rust side, the solver is handed a closure that reads the same four bytes:

```rust
let should_stop = || stop_flag.as_ref().is_some_and(|flag| js_sys::Atomics::load(flag, 0).unwrap_or(0) != 0);
```

The solver calls `should_stop` at points where it is safe to wind down, and when it returns true the solver finishes cleanly and reports what it has: the best solution, the bound it had proved, and its statistics. Stopping is then just

```ts
Atomics.store(new Int32Array(stopFlag), 0, 1)
```

The catch is in the comment. `SharedArrayBuffer` is only available on pages that are *cross-origin isolated*, which a site opts into with two HTTP response headers. Plenty of static hosts do not let you set response headers at all. On those, there is no shared memory, and no polite way to stop.

## The other way: pull the plug, keep the answer

Without shared memory, the only thing the page can do to a busy worker is terminate it. That stops the solver instantly — and destroys everything inside it, including the solution it was about to hand over.

So the solution must not live only inside the worker. As the solver runs, every time it finds a better solution it posts that solution to the page. Posting is something a busy worker *can* do; it is only receiving that needs the event loop. The page keeps the most recent one — the *incumbent*.

When Stop is pressed, the two cases look like this:

```ts
stop() {
  stoppedByUser = true
  if (stopFlag) {
    Atomics.store(new Int32Array(stopFlag), 0, 1)
  } else {
    worker.terminate()
    void fromIncumbent().then(settle, (error) => settle({ kind: 'error', message: String(error) }))
  }
},
```

In the fallback, the page terminates the worker and rebuilds the result itself from the last incumbent. The raw solution is only a vector of numbers; turning it back into "who works which shift" means reading those values back through the model, this time on the main thread. That is real work, but it is bounded — it is bookkeeping, not search.

The user-visible behaviour is the same either way: press Stop, get the best plan so far. What is lost in the fallback is the solver's own account of how it ended — its final bound and statistics — because the solver was not given the chance to say.

## Why the incumbent stream is worth having anyway

The stream of incumbents is needed for the fallback, but it pays for itself elsewhere. It is what drives live progress while a solve is running. And it is the right shape for failure in general: if a worker dies for any reason, the page already holds the best answer it had found.

It fits a rule the rest of the design follows. A solver is a large, clever program, and from the page's point of view it is a black box running in another thread. So nothing it says is taken on trust: every solution, whether it arrived at the end or was rebuilt from an incumbent, is checked against the model — every constraint, by a separate piece of code — before it is shown. A solution that was reconstructed after pulling the plug goes through exactly the same check as one the solver handed over politely.

## Three things I would tell someone starting on this

**Design for stop first.** If the product is an anytime algorithm, the path where the user interrupts it is the main path. Build it before the path where it runs to completion.

**Keep the best answer outside the thing that might die.** Whether the worker stops because of a flag, a termination or a bug, the page should already have something to show.

**Feature-detect the polite path and make the other one good.** Whether shared memory is available depends on how a page is hosted, not on anything in the code. Both paths have to be real.
