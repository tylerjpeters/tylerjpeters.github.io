/**
 * A small dense simplex solver for the Optimus project page demo. It is NOT
 * Optimus's solver (Optimus uses HiGHS, a constraint-programming solver and
 * local search); it exists so the transportation example can be re-solved in
 * the page as its numbers are edited.
 *
 * Solves   minimise c·x   subject to   rows,  x >= 0
 * with the two-phase method and Bland's rule (so it cannot cycle).
 */

export interface Row {
  coefficients: number[]
  relation: '<=' | '>=' | '='
  rhs: number
}

export type LpResult =
  | { status: 'optimal'; objective: number; x: number[] }
  | { status: 'infeasible' }
  | { status: 'unbounded' }

const EPS = 1e-9

export function solveLp(cost: number[], rows: Row[]): LpResult {
  const n = cost.length
  const m = rows.length

  // Normalise to non-negative right-hand sides.
  const normal = rows.map((row) =>
    row.rhs < 0
      ? {
          coefficients: row.coefficients.map((value) => -value),
          relation: row.relation === '<=' ? ('>=' as const) : row.relation === '>=' ? ('<=' as const) : ('=' as const),
          rhs: -row.rhs,
        }
      : row,
  )

  // Columns: structural | one slack or surplus per inequality | one artificial per >= or = row | rhs
  const slackCount = normal.filter((row) => row.relation !== '=').length
  const artificialCount = normal.filter((row) => row.relation !== '<=').length
  const width = n + slackCount + artificialCount
  const table = normal.map((row) => [...row.coefficients, ...new Array<number>(width - n).fill(0), row.rhs])
  const basis = new Array<number>(m)
  const artificial: number[] = []

  let slack = n
  let art = n + slackCount
  normal.forEach((row, i) => {
    if (row.relation === '<=') {
      table[i][slack] = 1
      basis[i] = slack++
      return
    }
    if (row.relation === '>=') table[i][slack++] = -1
    table[i][art] = 1
    artificial.push(art)
    basis[i] = art++
  })

  /** Minimises `objective` over the current table. Returns false when unbounded. */
  const optimise = (objective: number[], allowed: (column: number) => boolean) => {
    for (;;) {
      // Reduced costs: c_j - c_B · column_j
      let entering = -1
      for (let j = 0; j < width && entering < 0; j++) {
        if (!allowed(j) || basis.includes(j)) continue
        let reduced = objective[j]
        for (let i = 0; i < m; i++) reduced -= objective[basis[i]] * table[i][j]
        if (reduced < -EPS) entering = j
      }
      if (entering < 0) return true

      let leaving = -1
      let best = Infinity
      for (let i = 0; i < m; i++) {
        if (table[i][entering] <= EPS) continue
        const ratio = table[i][width] / table[i][entering]
        if (ratio < best - EPS || (Math.abs(ratio - best) <= EPS && basis[i] < basis[leaving])) {
          best = ratio
          leaving = i
        }
      }
      if (leaving < 0) return false

      const pivot = table[leaving][entering]
      table[leaving] = table[leaving].map((value) => value / pivot)
      for (let i = 0; i < m; i++) {
        if (i === leaving) continue
        const factor = table[i][entering]
        if (Math.abs(factor) > EPS) table[i] = table[i].map((value, j) => value - factor * table[leaving][j])
      }
      basis[leaving] = entering
    }
  }

  // Phase 1: drive the artificial variables to zero.
  if (artificial.length > 0) {
    const phase1 = new Array<number>(width).fill(0)
    for (const column of artificial) phase1[column] = 1
    optimise(phase1, () => true)
    const infeasibility = basis.reduce((sum, column, i) => sum + (artificial.includes(column) ? table[i][width] : 0), 0)
    if (infeasibility > 1e-7) return { status: 'infeasible' }
  }

  // Phase 2: the real objective, never re-entering an artificial column.
  const phase2 = [...cost, ...new Array<number>(width - n).fill(0)]
  if (!optimise(phase2, (column) => !artificial.includes(column))) return { status: 'unbounded' }

  const x = new Array<number>(n).fill(0)
  basis.forEach((column, i) => {
    if (column < n) x[column] = table[i][width]
  })
  return { status: 'optimal', objective: x.reduce((sum, value, j) => sum + value * cost[j], 0), x }
}

/** The transportation problem from Optimus's `transport.mod`: ship[p][m] >= 0. */
export function solveTransport(supply: number[], demand: number[], cost: number[][]): LpResult {
  const plants = supply.length
  const markets = demand.length
  const index = (p: number, m: number) => p * markets + m
  const blank = () => new Array<number>(plants * markets).fill(0)

  const rows: Row[] = []
  supply.forEach((available, p) => {
    const coefficients = blank()
    for (let m = 0; m < markets; m++) coefficients[index(p, m)] = 1
    rows.push({ coefficients, relation: '<=', rhs: available }) // within_supply
  })
  demand.forEach((required, m) => {
    const coefficients = blank()
    for (let p = 0; p < plants; p++) coefficients[index(p, m)] = 1
    rows.push({ coefficients, relation: '>=', rhs: required }) // meet_demand
  })

  return solveLp(cost.flat(), rows)
}
