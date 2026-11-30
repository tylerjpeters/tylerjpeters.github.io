import { describe, expect, it } from 'vitest'
import { solveLp, solveTransport } from '../src/demos/simplex'

describe('solveLp', () => {
  it('solves a textbook maximisation (as a minimisation)', () => {
    // max 3x + 5y  s.t. x <= 4, 2y <= 12, 3x + 2y <= 18  →  x=2, y=6, value 36
    const result = solveLp([-3, -5], [
      { coefficients: [1, 0], relation: '<=', rhs: 4 },
      { coefficients: [0, 2], relation: '<=', rhs: 12 },
      { coefficients: [3, 2], relation: '<=', rhs: 18 },
    ])
    expect(result).toMatchObject({ status: 'optimal' })
    if (result.status === 'optimal') {
      expect(result.objective).toBeCloseTo(-36, 9)
      expect(result.x[0]).toBeCloseTo(2, 9)
      expect(result.x[1]).toBeCloseTo(6, 9)
    }
  })

  it('handles equalities and >= rows', () => {
    // min x + 2y  s.t. x + y = 10, x <= 4  →  x=4, y=6, value 16
    const result = solveLp([1, 2], [
      { coefficients: [1, 1], relation: '=', rhs: 10 },
      { coefficients: [1, 0], relation: '<=', rhs: 4 },
    ])
    expect(result.status === 'optimal' && result.objective).toBeCloseTo(16, 9)
  })

  it('detects infeasible and unbounded problems', () => {
    expect(solveLp([1], [{ coefficients: [1], relation: '<=', rhs: 1 }, { coefficients: [1], relation: '>=', rhs: 2 }]).status).toBe('infeasible')
    expect(solveLp([-1], [{ coefficients: [1], relation: '>=', rhs: 1 }]).status).toBe('unbounded')
  })
})

describe('solveTransport', () => {
  // Data and expected objective from Optimus's transport example.
  const supply = [350, 600]
  const demand = [325, 300, 275]
  const cost = [
    [2.5, 1.7, 1.8],
    [2.5, 1.8, 1.4],
  ]

  it('reproduces the optimum Optimus reports (1707.5)', () => {
    const result = solveTransport(supply, demand, cost)
    expect(result.status).toBe('optimal')
    if (result.status !== 'optimal') return
    expect(result.objective).toBeCloseTo(1707.5, 6)
    // A valid plan: demand met, supply respected.
    const ship = [result.x.slice(0, 3), result.x.slice(3)]
    demand.forEach((required, m) => expect(ship[0][m] + ship[1][m]).toBeGreaterThanOrEqual(required - 1e-6))
    supply.forEach((available, p) => expect(ship[p].reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(available + 1e-6))
  })

  it('is infeasible when supply cannot cover demand', () => {
    expect(solveTransport([100, 100], demand, cost).status).toBe('infeasible')
  })
})
