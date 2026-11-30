import { describe, expect, it } from 'vitest'
import puzzle from '../src/demos/mini-sudoku.json'
import { conflicts, isFull, matches, withGivens } from '../src/demos/sudoku'

const shape = { n: puzzle.n, box: puzzle.box as [number, number] }

describe('mini sudoku demo', () => {
  it('ships a puzzle whose answer obeys the rules and agrees with its givens', () => {
    expect(conflicts(puzzle.solution, shape).size).toBe(0)
    expect(isFull(puzzle.solution)).toBe(true)
    for (const [row, column, value] of puzzle.givens) expect(puzzle.solution[row - 1][column - 1]).toBe(value)
  })

  it('has a worked example that only reveals cells that are not givens', () => {
    const board = withGivens(puzzle.n, puzzle.givens)
    for (const step of puzzle.steps) {
      for (const [row, column] of step.reveal) expect(board[row - 1][column - 1]).toBe(0)
    }
  })

  it('flags repeats in a row, a column and a box', () => {
    const board = withGivens(puzzle.n, puzzle.givens)
    expect(conflicts(board, shape).size).toBe(0)

    board[0][0] = 4 // row 1 already has a 4 at column 4
    expect(conflicts(board, shape)).toEqual(new Set(['0,0', '0,3']))

    board[0][0] = 1 // box 1 (rows 1–2, columns 1–3) has a 1 at r2c2
    expect(conflicts(board, shape)).toEqual(new Set(['0,0', '1,1', '3,0'])) // and column 1 has a 1 at r4
  })

  it('recognises the finished board', () => {
    const board = withGivens(puzzle.n, puzzle.givens)
    expect(isFull(board)).toBe(false)
    expect(matches(puzzle.solution, puzzle.solution)).toBe(true)
    expect(matches(board, puzzle.solution)).toBe(false)
  })
})
