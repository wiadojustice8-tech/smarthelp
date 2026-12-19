/** PowerPoint (.pptx) → slide titles and text. A .pptx file is a zip of XML files. */
import JSZip from 'jszip'
import type { ExtractResult, ParsedPage, ProgressFn } from './types'

const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main'

export async function extractPptx(file: File, onProgress: ProgressFn): Promise<ExtractResult> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const slideFiles = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]))

  const pages: ParsedPage[] = []
  for (const [i, name] of slideFiles.entries()) {
    onProgress(`Reading slide ${i + 1} of ${slideFiles.length}`, i / slideFiles.length)
    const xml = new DOMParser().parseFromString(await zip.file(name)!.async('string'), 'application/xml')
    let title: string | undefined
    const lines: string[] = []
    for (const sp of Array.from(xml.getElementsByTagNameNS(P_NS, 'sp'))) {
      const ph = sp.getElementsByTagNameNS(P_NS, 'ph')[0]
      const isTitle = ph && /title/i.test(ph.getAttribute('type') ?? '')
      const paras = Array.from(sp.getElementsByTagNameNS(A_NS, 'p'))
        .map((p) => Array.from(p.getElementsByTagNameNS(A_NS, 't')).map((t) => t.textContent ?? '').join(''))
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
      if (isTitle && !title) title = paras.join(' ')
      lines.push(...paras)
    }
    // No title placeholder? Use the first short line on the slide.
    if (!title && lines[0] && lines[0].length <= 70) title = lines[0]
    pages.push({ text: lines.join('\n'), items: [], title })
  }
  return { format: 'pptx', pages, usedOcr: false }
}
