/** A piece of text and where it sits on the page (top-left origin, y grows downward). */
export interface TextItem {
  text: string
  x: number
  y: number
  w: number
  h: number
}

export interface ParsedPage {
  /** Plain text, line by line. */
  text: string
  /** Positioned text – used to rebuild timetable grids. Empty for formats without layout. */
  items: TextItem[]
  /** Slide/page title if one could be found. */
  title?: string
}

export interface ExtractResult {
  format: FileFormat
  pages: ParsedPage[]
  /** Spreadsheet rows (Excel/CSV only). */
  rows?: string[][]
  /** True if text recognition (OCR) was used. */
  usedOcr: boolean
}

export type FileFormat = 'pdf' | 'pptx' | 'docx' | 'xlsx' | 'csv' | 'image' | 'text' | 'unknown'

export type ProgressFn = (message: string, fraction?: number) => void
