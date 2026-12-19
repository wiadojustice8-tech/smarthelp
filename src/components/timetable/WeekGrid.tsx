/** A Monday–Sunday grid with coloured blocks (lectures now; study sessions in Phase 3). */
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
}

const HOUR_PX = 52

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

export function WeekGrid({ blocks, onBlockClick, emptyHint }: { blocks: GridBlock[]; onBlockClick?: (b: GridBlock) => void; emptyHint?: string }) {
  const startHour = Math.min(7, ...blocks.map((b) => Math.floor(fromHHMM(b.start) / 60)))
  const endHour = Math.max(19, ...blocks.map((b) => Math.ceil(fromHHMM(b.end) / 60)))
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i)
  const placed = layout(blocks)

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[680px]">
        <div className="grid grid-cols-[3.25rem_repeat(7,1fr)] border-b border-white/10 text-xs">
          <div />
          {DAY_SHORT.map((d) => (
            <div key={d} className="py-2.5 text-center font-medium text-slate-300">{d}</div>
          ))}
        </div>
        <div className="relative grid grid-cols-[3.25rem_repeat(7,1fr)]">
          <div>
            {hours.map((h) => (
              <div key={h} style={{ height: HOUR_PX }} className="-translate-y-2 pr-2 text-right text-[11px] text-slate-500">
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {DAY_SHORT.map((d, day) => (
            <div key={d} className="relative border-l border-white/5">
              {hours.map((h) => (
                <div key={h} style={{ height: HOUR_PX }} className="border-t border-white/5" />
              ))}
              {placed
                .filter((b) => b.day === day)
                .map((b) => {
                  const top = ((fromHHMM(b.start) - startHour * 60) / 60) * HOUR_PX
                  const height = Math.max(22, ((fromHHMM(b.end) - fromHHMM(b.start)) / 60) * HOUR_PX - 3)
                  return (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => onBlockClick?.(b)}
                      title={`${b.title} ${b.start}–${b.end} ${b.subtitle ?? ''}`}
                      className="absolute overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight shadow-lg transition hover:brightness-125"
                      style={{
                        top,
                        height,
                        left: `calc(${(b.lane / b.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / b.lanes}% - 4px)`,
                        borderColor: b.color,
                        background: `color-mix(in srgb, ${b.color} 22%, #0b0b1e)`,
                      }}
                    >
                      <span className="block truncate font-semibold text-white">{b.title}</span>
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
