/**
 * Fuzzy scoring for the blog search box.
 *
 * The scorer is written in Rust (wasm/src/lib.rs) and compiled to WebAssembly
 * by `npm run wasm`. That step is optional: when the .wasm file isn't present
 * (no Rust toolchain) or fails to load, `fuzzyScoreJs` below — a direct port of
 * the Rust — is used instead, and nothing else in the app can tell.
 */

export interface SearchEngine {
  kind: 'wasm' | 'js'
  /** Zero means no match; higher is better. */
  score(query: string, text: string): number
}

const ALPHANUMERIC = /[\p{L}\p{N}]/u

function scoreTerm(needle: string[], haystack: string[]) {
  let score = 0
  let next = 0
  let previousMatch = -2

  for (let i = 0; i < haystack.length && next < needle.length; i++) {
    if (haystack[i] !== needle[next]) continue
    score += 1
    if (i === 0 || !ALPHANUMERIC.test(haystack[i - 1])) score += 8
    if (previousMatch === i - 1) score += 5
    previousMatch = i
    next += 1
  }

  return next === needle.length ? score : 0
}

/** Keep in sync with `fuzzy_score` in wasm/src/lib.rs. */
export function fuzzyScoreJs(query: string, text: string) {
  const textLower = text.toLowerCase()
  const haystack = Array.from(textLower)
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)

  let total = 0
  for (const term of terms) {
    const score = scoreTerm(Array.from(term), haystack)
    if (score === 0) return 0
    total += score
    if (textLower.includes(term)) total += 10
  }
  return total
}

export const jsEngine: SearchEngine = { kind: 'js', score: fuzzyScoreJs }

interface SiteCoreExports {
  memory: WebAssembly.Memory
  alloc(len: number): number
  dealloc(ptr: number, len: number): void
  fuzzy_score_utf8(queryPtr: number, queryLen: number, textPtr: number, textLen: number): number
}

export function wasmEngine(exports: SiteCoreExports): SearchEngine {
  const encoder = new TextEncoder()

  const write = (value: string) => {
    const bytes = encoder.encode(value)
    const ptr = exports.alloc(bytes.length)
    new Uint8Array(exports.memory.buffer, ptr, bytes.length).set(bytes)
    return { ptr, len: bytes.length }
  }

  return {
    kind: 'wasm',
    score(query, text) {
      const q = write(query)
      const t = write(text)
      try {
        return exports.fuzzy_score_utf8(q.ptr, q.len, t.ptr, t.len)
      } finally {
        exports.dealloc(q.ptr, q.len)
        exports.dealloc(t.ptr, t.len)
      }
    },
  }
}

// A glob (rather than a static import) so a missing .wasm file is not a build error.
const wasmUrls = import.meta.glob<string>('../wasm/site_core.wasm', {
  eager: true,
  query: '?url',
  import: 'default',
})

export async function loadSearchEngine(): Promise<SearchEngine> {
  const url = Object.values(wasmUrls)[0]
  if (!url) return jsEngine
  try {
    const { instance } = await WebAssembly.instantiateStreaming(fetch(url))
    return wasmEngine(instance.exports as unknown as SiteCoreExports)
  } catch (error) {
    console.warn('[search] WebAssembly engine unavailable, using the JS fallback.', error)
    return jsEngine
  }
}
