/** Excel (.xlsx/.xls) and CSV → rows, using SheetJS. */
import { read, utils } from 'xlsx'
import type { ExtractResult, ProgressFn } from './types'

export async function extractSheet(file: File, onProgress: ProgressFn): Promise<ExtractResult & { merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] }> {
  onProgress('Reading spreadsheet', 0.2)
  const wb = read(await file.arrayBuffer(), { type: 'array' })
  // Use the first sheet that has content.
  const sheetName = wb.SheetNames.find((n) => wb.Sheets[n]['!ref']) ?? wb.SheetNames[0]
  const sheet = wb.Sheets[sheetName]
  const rows = utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: '', blankrows: false }).map((r) => r.map((c) => String(c ?? '')))
  const text = rows.map((r) => r.filter(Boolean).join('  ')).join('\n')
  return {
    format: /\.csv$/i.test(file.name) ? 'csv' : 'xlsx',
    pages: [{ text, items: [] }],
    rows,
    merges: sheet['!merges'] ?? [],
    usedOcr: false,
  }
}
