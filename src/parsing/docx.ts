/** Word (.docx) → text and headings, using mammoth. */
import mammoth from 'mammoth'
import type { ExtractResult, ParsedPage, ProgressFn } from './types'

export async function extractDocx(file: File, onProgress: ProgressFn): Promise<ExtractResult> {
  onProgress('Reading document', 0.2)
  const arrayBuffer = await file.arrayBuffer()
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer })
  const doc = new DOMParser().parseFromString(html, 'text/html')

  // Split into sections at each heading, so search results can point to a section.
  const pages: ParsedPage[] = []
  let current: ParsedPage = { text: '', items: [] }
  for (const el of Array.from(doc.body.children)) {
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (!text) continue
    if (/^H[1-3]$/.test(el.tagName)) {
      if (current.text) pages.push(current)
      current = { text: text, items: [], title: text }
    } else {
      current.text += (current.text ? '\n' : '') + text
    }
  }
  if (current.text) pages.push(current)
  return { format: 'docx', pages, usedOcr: false }
}
