import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fuzzyScoreJs, wasmEngine, type SearchEngine } from '../src/lib/search'

// Same reference values as the Rust unit tests in wasm/src/lib.rs.
const cases: [query: string, text: string, score: number][] = [
  ['', 'anything', 0],
  ['   ', 'anything', 0],
  ['opt', 'Optimus', 31],
  ['wo', 'wellordered', 10],
  ['Été', 'été à Paris', 31],
  ['sql zebra', 'SQLForge: a query toolkit', 0],
]

function contract(name: string, engine: () => SearchEngine) {
  describe(name, () => {
    it.each(cases)('score(%j, %j) = %i', (query, text, score) => {
      expect(engine().score(query, text)).toBe(score)
    })

    it('ranks exact word matches above scattered letters', () => {
      const { score } = engine()
      expect(score('rules', "Robert's Rules of Order")).toBeGreaterThan(
        score('rules', 'regular ultra-long example string'),
      )
    })
  })
}

contract('fuzzyScoreJs', () => ({ kind: 'js', score: fuzzyScoreJs }))

// Runs only when `npm run wasm` has produced the module.
let wasm: SearchEngine | undefined
try {
  const bytes = readFileSync(new URL('../src/wasm/site_core.wasm', import.meta.url))
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  wasm = wasmEngine(exports as never)
} catch {
  // Not built; the JS engine is the one in use.
}

if (wasm) {
  contract('wasm engine', () => wasm!)

  it('agrees with the JS fallback', () => {
    const texts = ['Optimus', 'sqlforge: SQL toolkit', "Robert's Rules", 'wellordered', 'Ünïcode — dashes & stuff', '']
    const queries = ['o', 'sql', 'rr', 'well ord', 'ün', 'x', 'S Q L']
    for (const text of texts) {
      for (const query of queries) {
        expect(wasm!.score(query, text), `${query} / ${text}`).toBe(fuzzyScoreJs(query, text))
      }
    }
  })
} else {
  describe.skip('wasm engine (not built)', () => {
    it('is skipped', () => {})
  })
}
