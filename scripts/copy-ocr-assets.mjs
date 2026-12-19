/**
 * Copies the photo-reading (OCR) engine files into public/tesseract/ so the app
 * can read photos WITHOUT the internet (no CDN). Runs automatically before
 * `npm run dev` and `npm run build`.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const nm = join(root, 'node_modules')
const out = join(root, 'public', 'tesseract')

const files = [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // LSTM-only engine builds (the browser downloads just ONE of these, whichever it supports)
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  // English language data (compact "best_int" model, ~3 MB)
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
]

for (const [from, to] of files) {
  const src = join(nm, from)
  const dest = join(out, to)
  if (!existsSync(src)) {
    console.warn(`[ocr-assets] missing ${from} – run "npm install" first`)
    continue
  }
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(src, dest)
}
console.log('[ocr-assets] OCR files ready in public/tesseract/')
