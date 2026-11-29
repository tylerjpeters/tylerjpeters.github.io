---
title: 'Writing on this site: Markdown, math, and code'
description: A working reference for everything the content pipeline supports — typeset equations, highlighted code, tables, and the front matter that drives it.
tags: [meta]
---

Every page under `/blog` and `/projects` is a Markdown file in this site's repository. Each one is rendered to HTML when the site is built, so equations and syntax highlighting arrive ready-made and the browser has nothing to compute. This post doubles as the test page for that pipeline: if something here looks wrong, the pipeline is wrong.

## Front matter

A post is a file in `content/blog/` named `YYYY-MM-DD-some-slug.md`. The date and the URL (`/blog/some-slug`) come from the filename; everything else comes from the block at the top:

```yaml
---
title: 'Writing on this site: Markdown, math, and code'
description: One or two sentences, shown in listings and link previews.
tags: [meta]
draft: true        # visible in `npm run dev`, left out of the published site
updated: 2026-12-05 # optional
---
```

Tag a post with a project's slug — `sqlforge`, `optimus`, `roberts-rules`, `wellordered` — and it is listed on that project's page.

## Math

Inline math sits between single dollar signs: the solution set $\{x \in \mathbb{R}^n : Ax \le b\}$ is a polyhedron, and $e^{i\pi} + 1 = 0$ is still worth a second look.

Display math sits between double dollar signs. Here is the classic *diet problem* — choose servings $x_j$ of each food $j$ to meet every nutrient requirement at the lowest cost:

$$
\begin{aligned}
\min_{x} \quad & \sum_{j=1}^{n} c_j x_j \\
\text{s.t.} \quad & \sum_{j=1}^{n} a_{ij} x_j \ge b_i, && i = 1, \dots, m \\
& 0 \le x_j \le u_j, && j = 1, \dots, n
\end{aligned}
$$

where $c_j$ is the cost per serving, $a_{ij}$ is the amount of nutrient $i$ in food $j$, $b_i$ is the daily requirement, and $u_j$ caps how much of any one food ends up on the plate.

Anything KaTeX supports works, including matrices and cases:

$$
A = \begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix},
\qquad
|x| = \begin{cases} x & \text{if } x \ge 0 \\ -x & \text{otherwise} \end{cases}
$$

To write a literal dollar sign, escape it: \$5.

## Code

Fenced blocks are highlighted by language, in both light and dark themes. The diet problem again, this time as something you can run:

```python
from scipy.optimize import linprog

cost = [0.60, 0.35, 1.20]            # $ per serving
nutrients = [[8, 3, 22],             # protein (g)
             [120, 210, 180]]        # energy (kcal)
required = [50, 2000]

# linprog minimises c·x subject to A_ub·x <= b_ub, so negate the >= rows.
result = linprog(
    c=cost,
    A_ub=[[-a for a in row] for row in nutrients],
    b_ub=[-b for b in required],
    bounds=[(0, 6)] * len(cost),
)
print(result.x, result.fun)
```

```sql
-- Latest successful load per pipeline
SELECT pipeline_id,
       MAX(finished_at) AS last_success
FROM   load_runs
WHERE  status = 'succeeded'
GROUP  BY pipeline_id
HAVING MAX(finished_at) < NOW() - INTERVAL '1 day';
```

```rust
/// Greatest common divisor, by Euclid.
fn gcd(a: u64, b: u64) -> u64 {
    if b == 0 { a } else { gcd(b, a % b) }
}
```

```ts
const formatMinutes = (minutes: number) => `${minutes} min read`
```

Inline code such as `SELECT 1` gets a quieter treatment, and a block with no language is left unhighlighted:

```
plain text, exactly as typed
```

## Tables, quotes, and the rest

| Syntax             | Result                         |
| ------------------ | ------------------------------ |
| `$x^2$`            | inline math, $x^2$             |
| `$$ … $$`          | display math                   |
| ` ```rust `        | a highlighted Rust block       |
| `[text](/about)`   | an in-site link, no page reload |

> A blockquote, for the rare sentence that deserves to stand alone.

Lists work the way you would expect:

1. Numbered items for steps.
2. With nested detail where it helps:
   - a bullet,
   - and another.

Raw HTML passes through too, which is handy for the occasional <kbd>Ctrl</kbd> + <kbd>K</kbd> or an embedded figure.

### Headings link to themselves

Hover over any heading for its `#` permalink. Second- and third-level headings also build the "On this page" outline beside the article on wide screens.
