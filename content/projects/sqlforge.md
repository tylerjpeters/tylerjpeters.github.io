---
title: sqlforge
description: A hand-written SQL parser and column-level lineage engine for T-SQL and Snowflake, in Rust — give it a folder of scripts and it tells you which columns feed which, and how.
icon: i-lucide-database
status: active
order: 1
tags: [rust, sql, lineage, parsing]
demo: lineage-explorer
---

Most questions about a data warehouse are lineage questions in disguise. *If I change this column, what breaks? Where does this number actually come from? Does anything derived from a customer's email end up in that export?* The answers are in the SQL — spread over hundreds of views, procedures and load scripts that nobody can hold in their head.

sqlforge reads that SQL and answers them. You hand it a folder of T-SQL (SQL Server, Azure SQL, Synapse) or Snowflake scripts — in any order, with no database connection — and it returns:

- a typed syntax tree with exact source positions;
- a graph of which source columns feed which target columns, and *how*: copied directly, cast, aggregated, used as a filter, a join key or a grouping;
- diagnostics for what it could not determine, rather than a guess.

It runs as a command-line tool, an HTTP API, and a web UI for exploring the result.

## An example

```sql
WITH recent AS (
    SELECT o.CustomerId, o.Amount, o.OrderDate
    FROM dbo.Orders o
    WHERE o.Status = 'OPEN'
)
INSERT INTO dbo.Sales (Region, Total, Cnt, LastOrder)
SELECT c.Region, SUM(r.Amount * 1.1), COUNT(*), MAX(r.OrderDate)
FROM recent r
JOIN dbo.Customers c ON c.CustomerId = r.CustomerId
GROUP BY c.Region
HAVING SUM(r.Amount) > 0;
```

For `dbo.Sales.Total`, the engine reports that the value comes from `dbo.Orders.Amount`, through the CTE `recent`, multiplied and then summed. It separately reports what decides *which rows* contribute: the filter on `Orders.Status`, the join on `CustomerId`, the grouping by `Region`, and the `HAVING` on the summed amount. It also notices that `SUM(r.Amount * 1.1)` is wider than the `DECIMAL(18,2)` column it lands in, and says so.

The explorer at the bottom of this page lets you click through that output.

## Below the column: paths inside JSON

A `VARIANT` or JSON column is not one thing; it is a tree. sqlforge tracks paths on both sides of an edge, so it can follow `doc:more.customer.id` rather than just `doc`:

```sql
INSERT INTO core.docs (id, doc)
SELECT qty, OBJECT_CONSTRUCT('sku', sku, 'name', name, 'more', v) FROM land.src;

INSERT INTO core.copy (doc) SELECT doc FROM core.docs;
```

Asking where `core.copy.doc:more.customer.id` comes from:

```
upstream of CORE.COPY.doc:more.customer.id (2):
  CORE.DOCS.doc:more.customer.id
  LAND.SRC.v:customer.id
```

Note what is *not* in the answer: `land.src.sku` and `land.src.name`. They are built into the same document, but under different keys, so they cannot reach that path. The whole-document copy in the middle carries the path along unchanged; the `OBJECT_CONSTRUCT` strips the `more` prefix on the way back to the source.

## How it is built

Two library crates do the work, and neither depends on anything beyond `serde`:

- **Syntax.** A hand-written lexer and a recursive-descent parser, with a Pratt parser for expressions. There are no regular expressions in the lexer or parser. Dialect differences are capability flags — "has `APPLY` joins", "has colon path access" — rather than `if dialect == …` checks. A statement that fails to parse becomes an error node and parsing carries on with the next one.
- **Lineage.** An abstract interpreter over the syntax tree. Instead of computing rows, it computes, for every value a query produces, the set of source columns that contribute to it and how.

The property that shapes the design most is **order independence**. Every definition in every file is indexed before anything is analysed. Views, procedures and functions are then analysed lazily, the first time something refers to them, and the result is memoised. A definition that is reached again while it is still being analysed is a cycle, which is reported as a diagnostic instead of recursing forever. So a procedure can use a view from a file you add later, and the result does not depend on the order the files arrived in — a property the test suite checks by loading fixtures in reverse, and that fuzzing once caught a real violation of.

## Testing

Bugs and features start as a failing test. There are more than five hundred tests in the workspace, including adversarial and stress suites for the parser, a ratchet over a pinned corpus of public SQL in which the count of warnings may only go down, and fuzz targets whose findings are kept as regression tests.

## What it does not do

Procedure bodies written in languages other than SQL are not analysed. Dynamic SQL is followed only when the statement can be worked out statically. A handful of newer Snowflake constructs do not parse yet. The source is not public.
