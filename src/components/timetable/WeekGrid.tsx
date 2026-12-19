/**
 * A Monday–Sunday grid with coloured blocks: lectures and study sessions.
 *
 * Dragging: blocks marked `draggable` can be moved with the mouse, or on a phone by pressing
 * and holding for a moment, then dragging (so normal scrolling still works).
 * Moves snap to 15 minutes; `onMove` decides whether the new time is allowed.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check } from 'lucide-react'
import { DAY_SHORT, type DayIndex } from '../../data/types'
import { fromHHMM } from '../../parsing/timetable'

export interface GridBlock {
  id: string | number
  day: DayIndex
  start: string
  end: string
  title: string
  subtitle?: string
  color: string
  /** Lectures are drawn lighter, so study sessions stand out. */
  variant?: 'lecture' | 'session'
  status?: 'planned' | 'done' | 'missed'
  draggable?: boolean
}

export interface AllDayChip {
  day: number
  label: string
  color: string
}

const HOUR_PX = 52
const SNAP = 15
const HOLD_MS = 350

/** Puts overlapping blocks side by side ("lanes"). */
function layout(blocks: GridBlock[]) {
  const out: (GridBlock & { lane: number; lanes: number })[] = []
  for (let day = 0; day < 7; day++) {
    const list = blocks.filter((b) => b.day === day).sort((a, b) => fromHHMM(a.start) - fromHHMM(b.start))
    let group: (GridBlock & { lane: number; lanes: number })[] = []
    let groupEnd = -1
    const flush = () => {
      const lanes = Math.max(1, ...group.map((g) => g.lane + 1))
      group.forEach((g) => (g.lanes = lanes))
      out.push(...group)
      group = []
    }
    for (const b of list) {
      const s = fromHHMM(b.start)
      if (s >= groupEnd && group.length) flush()
      const laneEnds: number[] = []
      for (const g of group) laneEnds[g.lane] = Math.max(laneEnds[g.lane] ?? 0, fromHHMM(g.end))
      let lane = laneEnds.findIndex((e) => e <= s)
      if (lane === -1) lane = laneEnds.length
      group.push({ ...b, lane, lanes: 1 })
      groupEnd = Math.max(groupEnd, fromHHMM(b.end))
    }
    if (group.length) flush()
  }
  return out
}

interface Props {
  blocks: GridBlock[]
  onBlockClick?: (b: GridBlock) => void
  emptyHint?: string
  /** The 7 dates shown (Mon–Sun), "YYYY-MM-DD". */
  dates?: string[]
  todayIndex?: number
  /** Minutes after midnight – draws a "now" line on today's column. */
  nowMinutes?: number
  allDay?: AllDayChip[]
  onMove?: (b: GridBlock, day: number, startMinutes: number) => void
}

interface DragState {
  block: GridBlock
  pointerId: number
  touch: boolean
  x0: number
  y0: number
  colW: number
  active: boolean
  timer?: number
  day: number
  start: number
}

export function WeekGrid({ blocks, onBlockClick, emptyHint, dates, todayIndex, nowMinutes, allDay = [], onMove }: Props) {
  const startHour = Math.min(7, ...blocks.map((b) => Math.floor(fromHHMM(b.start) / 60)))
  const endHour = Math.max(19, ...blocks.map((b) => Math.ceil(fromHHMM(b.end) / 60)))
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i)
  const rootRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const suppressClick = useRef(false)
  const [preview, setPreview] = useState<{ id: GridBlock['id']; day: number; start: number } | null>(null)

  // While dragging on a phone, stop the page from scrolling.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const stop = (e: TouchEvent) => {
      if (dragRef.current?.active) e.preventDefault()
    }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [])

  const activate = (d: DragState) => {
    d.active = true
    setPreview({ id: d.block.id, day: d.day, start: d.start })
    navigator.vibrate?.(15)
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, b: GridBlock) => {
    if (!b.draggable || !onMove || e.button !== 0) return
    if (e.pointerType === 'mouse') e.preventDefault() // no text selection while dragging
    const col = e.currentTarget.parentElement!.getBoundingClientRect()
    const d: DragState = { block: b, pointerId: e.pointerId, touch: e.pointerType !== 'mouse', x0: e.clientX, y0: e.clientY, colW: col.width, active: false, day: b.day, start: fromHHMM(b.start) }
    if (d.touch) d.timer = window.setTimeout(() => dragRef.current === d && activate(d), HOLD_MS)
    dragRef.current = d

    // Listen on the whole window: the block is re-drawn in another column while it moves.
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== d.pointerId || dragRef.current !== d) return
      const dx = ev.clientX - d.x0
      const dy = ev.clientY - d.y0
      if (!d.active) {
        const dist = Math.hypot(dx, dy)
        if (d.touch && dist > 8) return end(false) // the finger is scrolling, not dragging
        if (!d.touch && dist > 4) activate(d)
        else return
      }
      const len = fromHHMM(b.end) - fromHHMM(b.start)
      const day = Math.min(6, Math.max(0, b.day + Math.round(dx / d.colW)))
      const raw = fromHHMM(b.start) + Math.round(((dy / HOUR_PX) * 60) / SNAP) * SNAP
      d.day = day
      d.start = Math.min(endHour * 60 - len, Math.max(startHour * 60, raw))
      setPreview({ id: b.id, day: d.day, start: d.start })
    }
    const up = (ev: PointerEvent) => ev.pointerId === d.pointerId && end(true)
    const cancel = (ev: PointerEvent) => ev.pointerId === d.pointerId && end(false)
    const end = (drop: boolean) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      if (d.timer) clearTimeout(d.timer)
      if (dragRef.current !== d) return
      dragRef.current = null
      setPreview(null)
      if (drop && d.active) {
        suppressClick.current = true
        setTimeout(() => (suppressClick.current = false), 0)
        if (d.day !== b.day || d.start !== fromHHMM(b.start)) onMove?.(b, d.day, d.start)
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  // Draw the dragged block at its new place.
  const shown = blocks.map((b) => {
    if (!preview || preview.id !== b.id) return b
    const len = fromHHMM(b.end) - fromHHMM(b.start)
    const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    return { ...b, day: preview.day as DayIndex, start: hh(preview.start), end: hh(preview.start + len) }
  })
  const placed = layout(shown)

  return (
    <div ref={rootRef} className="overflow-x-auto">
      <div className="min-w-[680px]">
        <div className="grid grid-cols-[3.25rem_repeat(7,1fr)] border-b border-white/10 text-xs">
          <div />
          {DAY_SHORT.map((d, i) => (
            <div key={d} className={`py-2 text-center ${i === todayIndex ? 'text-gold-light' : 'text-slate-300'}`}>
              <span className="font-medium">{d}</span>
              {dates && (
                <span className={`ml-1 inline-grid h-6 min-w-6 place-items-center rounded-full px-1 ${i === todayIndex ? 'bg-gold font-bold text-ink' : 'text-slate-400'}`}>
                  {Number(dates[i].slice(8))}
                </span>
              )}
            </div>
          ))}
        </div>
        {allDay.length > 0 && (
          <div className="grid grid-cols-[3.25rem_repeat(7,1fr)] border-b border-white/10 py-1 text-[11px]">
            <div className="pr-2 text-right text-slate-500">exams</div>
            {DAY_SHORT.map((d, i) => (
              <div key={d} className="space-y-1 px-0.5">
                {allDay
                  .filter((c) => c.day === i)
                  .map((c) => (
                    <div key={c.label} className="truncate rounded-md px-1.5 py-0.5 font-semibold text-ink" style={{ background: c.color }} title={c.label}>
                      {c.label}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        )}
        <div className="relative grid grid-cols-[3.25rem_repeat(7,1fr)]">
          <div>
            {hours.map((h) => (
              <div key={h} style={{ height: HOUR_PX }} className="-translate-y-2 pr-2 text-right text-[11px] text-slate-500">
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {DAY_SHORT.map((d, day) => (
            <div key={d} className={`relative border-l border-white/5 ${day === todayIndex ? 'bg-gold/[0.04]' : ''}`}>
              {hours.map((h) => (
                <div key={h} style={{ height: HOUR_PX }} className="border-t border-white/5" />
              ))}
              {day === todayIndex && nowMinutes != null && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60 && (
                <div className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-gold shadow-[0_0_8px_var(--color-gold)]" style={{ top: ((nowMinutes - startHour * 60) / 60) * HOUR_PX }}>
                  <span className="absolute -top-1 -left-1 h-2.5 w-2.5 rounded-full bg-gold" />
                </div>
              )}
              {placed
                .filter((b) => b.day === day)
                .map((b) => {
                  const top = ((fromHHMM(b.start) - startHour * 60) / 60) * HOUR_PX
                  const height = Math.max(22, ((fromHHMM(b.end) - fromHHMM(b.start)) / 60) * HOUR_PX - 3)
                  const lecture = b.variant === 'lecture'
                  const dragging = preview?.id === b.id
                  return (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => {
                        if (suppressClick.current) return
                        onBlockClick?.(b)
                      }}
                      onPointerDown={(e) => onPointerDown(e, b)}
                      onContextMenu={(e) => b.draggable && e.preventDefault()}
                      title={`${b.title} ${b.start}–${b.end} ${b.subtitle ?? ''}`}
                      className={`absolute overflow-hidden rounded-lg px-1.5 py-1 text-left text-[11px] leading-tight transition-[filter,box-shadow] hover:brightness-125 ${
                        lecture ? 'border border-dashed' : 'border-l-[3px] shadow-lg'
                      } ${b.draggable ? 'cursor-grab touch-manipulation select-none [-webkit-touch-callout:none] active:cursor-grabbing' : ''} ${
                        dragging ? 'z-20 ring-2 ring-gold shadow-2xl' : ''
                      } ${b.status === 'done' ? 'opacity-60' : ''} ${b.status === 'missed' ? 'opacity-35 line-through' : ''}`}
                      style={{
                        top,
                        height,
                        left: `calc(${(b.lane / b.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / b.lanes}% - 4px)`,
                        borderColor: lecture ? `color-mix(in srgb, ${b.color} 55%, transparent)` : b.color,
                        background: lecture ? `color-mix(in srgb, ${b.color} 9%, #0b0b1e)` : `color-mix(in srgb, ${b.color} 24%, #0b0b1e)`,
                      }}
                    >
                      <span className={`flex items-center gap-1 truncate font-semibold ${lecture ? 'text-slate-300' : 'text-white'}`}>
                        {b.status === 'done' && <Check size={11} className="shrink-0 text-gold" />}
                        <span className="truncate">{b.title}</span>
                      </span>
                      <span className="block truncate text-slate-300">{b.start}–{b.end}</span>
                      {b.subtitle && <span className="block truncate text-slate-400">{b.subtitle}</span>}
                    </button>
                  )
                })}
            </div>
          ))}
          {!blocks.length && emptyHint && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="glass rounded-xl px-4 py-3 text-sm text-slate-300">{emptyHint}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
