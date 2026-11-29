#!/usr/bin/env node
// Builds wasm/ (Rust) into src/wasm/site_core.wasm.
//
// The WebAssembly module is optional: the site falls back to a TypeScript
// implementation when the file is missing. So unless `--strict` is passed,
// a missing Rust toolchain is reported and skipped rather than failing the
// build.
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const strict = process.argv.includes('--strict')
const target = 'wasm32-unknown-unknown'

function skip(message) {
  if (strict) {
    console.error(`[wasm] ${message}`)
    process.exit(1)
  }
  console.warn(`[wasm] ${message} Skipping; the site will use its TypeScript fallback.`)
  process.exit(0)
}

const build = spawnSync('cargo', ['build', '--release', '--target', target], {
  cwd: resolve(root, 'wasm'),
  stdio: 'inherit',
})

if (build.error?.code === 'ENOENT') skip('cargo was not found.')
if (build.status !== 0) {
  skip(`cargo build failed (is the target installed? try: rustup target add ${target}).`)
}

const built = resolve(root, 'wasm/target', target, 'release/site_core.wasm')
const out = resolve(root, 'src/wasm/site_core.wasm')
mkdirSync(dirname(out), { recursive: true })
copyFileSync(built, out)
console.log(`[wasm] wrote src/wasm/site_core.wasm (${(statSync(out).size / 1024).toFixed(1)} kB)`)
