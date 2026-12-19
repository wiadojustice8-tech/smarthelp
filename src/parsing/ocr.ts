/**
 * Photo/screenshot → text with Tesseract.js (OCR), fully offline.
 * The engine files are served from /tesseract/ (copied there by scripts/copy-ocr-assets.mjs).
 * The first use loads ~7 MB; after that the browser keeps it cached.
 */
import { createWorker, OEM, PSM, type Worker } from 'tesseract.js'
import { itemsToText } from './text'
import type { ParsedPage, ProgressFn, TextItem } from './types'

let workerPromise: Promise<Worker> | null = null
let currentProgress: ProgressFn | null = null

const asset = (path: string) => new URL(path, document.baseURI).href

const STATUS_LABELS: Record<string, string> = {
  'loading tesseract core': 'Loading text reader',
  'initializing tesseract': 'Starting text reader',
  'loading language traineddata': 'Loading English language data',
  'initializing api': 'Starting text reader',
  'recognizing text': 'Reading text from image',
}

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: asset('tesseract/worker.min.js'),
      corePath: asset('tesseract/core'),
      langPath: asset('tesseract/lang'),
      gzip: true,
      logger: (m) => currentProgress?.(STATUS_LABELS[m.status] ?? m.status, m.progress),
    })
      .then(async (w) => {
        // "Sparse text" finds text scattered around the page – much better for timetable grids,
        // and still fine for slides and notes because we rebuild lines from word positions.
        await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1' })
        return w
      })
      .catch((e) => {
      workerPromise = null
      throw e
    })
  }
  return workerPromise
}

/**
 * Prepares an image for OCR:
 *  - shrinks huge phone photos (faster, less memory)
 *  - enlarges small screenshots (Tesseract likes letters ~30 px tall)
 *  - converts to high-contrast greyscale (helps with coloured table cells)
 */
async function prepareImage(source: File | HTMLCanvasElement): Promise<{ canvas: HTMLCanvasElement; scale: number }> {
  const img = source instanceof HTMLCanvasElement ? source : await createImageBitmap(source)
  const longest = Math.max(img.width, img.height)
  const scale = longest > 3000 ? 3000 / longest : longest < 2000 ? Math.min(2.5, 2400 / longest) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  if ('close' in img) img.close()

  // Greyscale + stretch contrast so light-coloured backgrounds become white.
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const px = data.data
  let min = 255
  let max = 0
  for (let i = 0; i < px.length; i += 4) {
    const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
    px[i] = g
    if (g < min) min = g
    if (g > max) max = g
  }
  const range = Math.max(1, max - min)
  for (let i = 0; i < px.length; i += 4) {
    let v = ((px[i] - min) / range) * 255
    v = v > 200 ? 255 : v // wash out pale backgrounds
    px[i] = px[i + 1] = px[i + 2] = v
  }
  ctx.putImageData(data, 0, 0)
  return { canvas, scale }
}

export async function ocrImage(source: File | HTMLCanvasElement, onProgress: ProgressFn): Promise<ParsedPage> {
  currentProgress = onProgress
  onProgress('Loading text reader', 0)
  const worker = await getWorker()
  const { canvas, scale } = await prepareImage(source)
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true })
  canvas.width = canvas.height = 0 // free memory
  currentProgress = null

  const items: TextItem[] = []
  for (const block of data.blocks ?? [])
    for (const para of block.paragraphs)
      for (const line of para.lines)
        for (const word of line.words) {
          if (word.confidence < 30 || !word.text.trim()) continue
          const b = word.bbox
          items.push({ text: word.text.trim(), x: b.x0 / scale, y: b.y0 / scale, w: (b.x1 - b.x0) / scale, h: (b.y1 - b.y0) / scale })
        }
  return { text: items.length ? itemsToText(items) : data.text, items }
}
