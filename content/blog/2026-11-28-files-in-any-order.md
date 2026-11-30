---
title: Files in any order
description: A SQL codebase has no main function and no import statements. How sqlforge analyses hundreds of interdependent scripts without caring which one it sees first.
tags: [sqlforge, rust, parsing]
---

A warehouse's SQL is a pile of files. A procedure in `load.sql` selects from a view defined in `views.sql`, which is built on another view from a file that was added last week. Nothing declares these dependencies. There is no `import`, no entry point, and no agreed order — the database resolves names at run time, long after anyone was thinking about files.

[sqlforge](/projects/sqlforge) computes column-level lineage for that pile without a database to ask. So it has to answer a question compilers usually get to dodge: *in what order do I analyse things when every file may depend on any other?*

The answer it uses is: don't pick an order at all.

## Why sorting is the wrong tool

The textbook approach is to build a dependency graph and sort it topologically: analyse the views nothing depends on first, then the ones that depend on those, and so on.

The trouble is that the dependency graph *is* the analysis. To know that a procedure depends on a view you have to resolve the names in its body — through `USE` statements, synonyms, CTEs that shadow table names, and temp tables that exist only inside one procedure. A cheap pre-pass that guesses at dependencies will be wrong in exactly the cases that matter, and then the "sorted" order is wrong too.

## Index first, analyse on demand

sqlforge splits the work so that the only thing that must happen up front is the part that needs no resolution:

1. **Parse every file.** Parsing a statement never depends on another file.
2. **Index every definition.** One pass over all the syntax trees records where each table, view, procedure, function and trigger is defined. This is a catalogue of names, not an analysis.
3. **Walk the scripts.** The engine works through the statements that actually do something. When it meets a reference to a view or routine, it analyses that definition *then*, on first use, and remembers the result.

Step 3 is a demand-driven traversal. Nothing is analysed until something needs it, and nothing is analysed twice. If a view depends on three other views, analysing it asks for those, which may ask for others; the order falls out of the references themselves — resolved properly, at the point where the engine has the context to resolve them.

## Two states are enough

The memo table that makes this work has only two states for a definition:

```rust
pub(crate) enum Memo<T> {
    InProgress,
    Done(T),
}
```

`Done` is the cache. `InProgress` is the interesting one. Before the engine starts on a view it marks it `InProgress`; when it finishes, it replaces that with the result. If analysis ever *arrives* at a definition that is already `InProgress`, it got there by following references that started from that same definition. That is a cycle.

```rust
match self.views.get(id) {
    Some(Memo::Done(l)) => return l.clone(),
    Some(Memo::InProgress) => {
        // … emit a `lineage.cyclic-definition` diagnostic …
        return Rc::new(QueryLineage::default());
    }
    None => {}
}
// …
self.views.insert(id.to_string(), Memo::InProgress);
```

So cycle detection is not a separate algorithm. It is the same lookup that provides the cache, with one more arm. A view defined in terms of itself gets a warning and empty lineage, and analysis of everything else carries on.

This is depth-first search with the classic three colours — unvisited, on the stack, finished — where "unvisited" is simply "not in the map".

## Order-independent is a stronger claim than order-tolerant

Being able to *handle* files in any order is not the same as producing the *same answer* for every order. The second property is the one worth having: it means a result is a fact about the code, not about how someone happened to upload it.

There are quiet ways to lose it. If two files define the same view, which one wins? If the engine infers a column for a table nobody declared, does a later statement see that column or not? Both depend on what was visited first.

The first is settled by decree: files are sorted by name before the engine sees them, so the winner among duplicates is fixed. The comment in the source says what is at stake:

```rust
// The engine sees the files in name order (stable for equal names):
// which duplicate definition wins, which object a walk enters first
// and the spelling first met must not depend on the order files
// were added in.
```

The second kind is harder, because you cannot fix what you have not noticed. So the property is tested directly, at three levels:

- The fixture tests add their files in reverse, on purpose.
- An invariant test analyses the same workspace under different orders and requires identical graphs.
- A fuzz target does the same with generated input.

Fuzzing found a real one. A diagnostic — a warning about writing to a column the target table was never declared with — appeared or not depending on whether some earlier read had already caused that column to be inferred. Same files, different order, different warnings. Findings like that are kept as regression tests.

## What it costs

Laziness is not free. Definitions that nothing references are never reached by the walk, so they need their own sweep. Memoising by name means the name has to be fully qualified *before* the lookup, or two spellings of one object become two cache entries. And recursion depth now follows the depth of the dependency chain rather than anything the engine controls, which is one reason the analysis is bounded.

But the alternative costs more. With an explicit ordering, every new construct that can reference another object is a new way for the ordering to be subtly wrong. With demand-driven analysis, a new construct just asks for what it needs, and the two-state memo takes care of the rest.
