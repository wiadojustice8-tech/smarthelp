/** PDF → text (with positions) using pdf.js. Scanned pages (no real text) are sent to OCR. */
import { getDocument, GlobalWorkerOptions, OPS, Util } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { itemsToText, median } from './text'
import { ocrImage } from './ocr'
import type { ExtractResult, ParsedPage, ProgressFn, TextItem } from './types'

GlobalWorkerOptions.workerSrc = workerUrl

const MAX_OCR_PAGES = 15

export async function extractPdf(file: File, onProgress: ProgressFn): Promise<ExtractResult> {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  const pages: ParsedPage[] = []
  let usedOcr = false
  let ocrCount = 0

  for (let n = 1; n <= doc.numPages; n++) {
    onProgress(`Reading page ${n} of ${doc.numPages}`, (n - 1) / doc.numPages)
    const page = await doc.getPage(n)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    const items: TextItem[] = []
    for (const raw of content.items) {
      if (!('str' in raw) || !raw.str.trim()) continue
      // Convert PDF coordinates (bottom-left origin, maybe rotated) to screen coordinates.
      const tx = Util.transform(viewport.transform, raw.transform)
      const h = Math.hypot(tx[2], tx[3]) || raw.height || 10
      items.push({ text: raw.str.trim(), x: tx[4], y: tx[5] - h, w: raw.width * viewport.scale || raw.str.length * h * 0.5, h })
    }

    const charCount = items.reduce((s, i) => s + i.text.length, 0)
    if (charCount < 20 && ocrCount < MAX_OCR_PAGES && (await hasImage(page))) {
      // Probably a scanned page – render it to an image and read it with OCR.
      usedOcr = true
      ocrCount++
      const scale = 2
      const vp = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = vp.width
      canvas.height = vp.height
      await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport: vp }).promise
      const ocr = await ocrImage(canvas, (msg, f) => onProgress(`Page ${n}: ${msg}`, f))
      // Scale OCR positions back to page units so all pages are comparable.
      const scaled = ocr.items.map((i) => ({ ...i, x: i.x / scale, y: i.y / scale, w: i.w / scale, h: i.h / scale }))
      pages.push({ text: ocr.text, items: scaled, title: findTitle(scaled) })
      canvas.width = canvas.height = 0 // free memory (important on phones)
    } else {
      pages.push({ text: itemsToText(items), items, title: findTitle(items, viewport.height) })
    }
    page.cleanup()
  }
  await task.destroy()
  return { format: 'pdf', pages, usedOcr }
}

/** True if the page draws a picture (a scanned page is one big picture). */
async function hasImage(page: { getOperatorList: () => Promise<{ fnArray: number[] }> }): Promise<boolean> {
  const ops = await page.getOperatorList()
  return ops.fnArray.some((fn) => fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject)
}

/**
 * A slide's title is usually the biggest text near the top of the page.
 * Returns undefined when nothing stands out.
 */
export function findTitle(items: TextItem[], pageHeight?: number): string | undefined {
  if (!items.length) return undefined
  const height = pageHeight ?? Math.max(...items.map((i) => i.y + i.h))
  const top = items.filter((i) => i.y < height * 0.4)
  if (!top.length) return undefined
  const bodyH = median(items.map((i) => i.h))
  const maxH = Math.max(...top.map((i) => i.h))
  if (maxH < bodyH * 1.15 && items.length > 3) {
    // No bigger heading – fall back to the first short line
    const first = itemsToText(top).split('\n')[0]
    return first && first.length <= 70 ? first : undefined
  }
  const big = top.filter((i) => i.h >= maxH * 0.85)
  const text = itemsToText(big).replace(/\n/g, ' ').trim()
  return text.length <= 90 ? text : text.slice(0, 90)
}
