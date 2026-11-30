/**
 * Board logic for the Puzzle Lab demo: a 6×6 Sudoku with 2×3 boxes. The puzzle,
 * its answer and its worked solution come from Puzzle Lab (mini-sudoku.json);
 * this file only checks what the player types.
 */

export type Board = number[][] // 0 = empty

export interface Shape {
  n: number
  /** Box height and width. */
  box: [number, number]
}

export function emptyBoard(n: number): Board {
  return Array.from({ length: n }, () => new Array<number>(n).fill(0))
}

/** Givens are `[row, column, value]`, 1-based, as Puzzle Lab stores them. */
export function withGivens(n: number, givens: number[][]): Board {
  const board = emptyBoard(n)
  for (const [row, column, value] of givens) board[row - 1][column - 1] = value
  return board
}

const boxOf = (row: number, column: number, [height, width]: [number, number]) =>
  Math.floor(row / height) * 100 + Math.floor(column / width)

/** Cells (as "row,column", 0-based) whose value repeats in their row, column or box. */
export function conflicts(board: Board, shape: Shape): Set<string> {
  const clashing = new Set<string>()
  const seen = new Map<string, string[]>()

  board.forEach((cells, row) =>
    cells.forEach((value, column) => {
      if (!value) return
      for (const house of [`r${row}`, `c${column}`, `b${boxOf(row, column, shape.box)}`]) {
        const key = `${house}=${value}`
        seen.set(key, [...(seen.get(key) ?? []), `${row},${column}`])
      }
    }),
  )
  for (const cells of seen.values()) if (cells.length > 1) cells.forEach((cell) => clashing.add(cell))
  return clashing
}

export const isFull = (board: Board) => board.every((row) => row.every((value) => value > 0))

export const matches = (board: Board, solution: Board) =>
  board.every((row, r) => row.every((value, c) => value === solution[r][c]))
