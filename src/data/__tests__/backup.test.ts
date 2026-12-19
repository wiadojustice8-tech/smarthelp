import { describe, expect, it } from 'vitest'
import { backupFileName, makeBackup, parseBackup, resetSetup, type BackupData } from '../backupFormat'
import { DEFAULT_SETUP, type SetupAnswers } from '../types'

const data: BackupData = {
  courses: [{ code: 'EE 251', name: 'Electric Circuits II', color: '#d4af37', credits: 3 } as never],
  topics: [{ id: 1, courseCode: 'EE 251', title: 'Phasors', difficulty: 'hard', fileId: 1 } as never],
  lectures: [{ id: 1, courseCode: 'EE 251', day: 0, start: '08:00', end: '10:00', venue: 'PB 001' }],
  files: [{ id: 1, name: 'ee251.pdf', kind: 'notes', format: 'pdf', size: 10, addedAt: 1, pages: ['Phasors'] }],
  setup: { ...DEFAULT_SETUP, semesterStart: '2026-09-01', semesterEnd: '2027-02-12', isSample: true, planHash: 'x', done: { timetable: true, notes: true, questions: true, generated: true } },
  sessions: [{ id: 7, date: '2026-12-16', start: '15:00', end: '15:50', courseCode: 'EE 251', kind: 'study', title: 'Phasors', reason: '', topicIds: [1], reviewKeys: [], status: 'done' }],
}

describe('backup file', () => {
  it('round-trips through JSON with ids kept', () => {
    const text = JSON.stringify(makeBackup(data, new Date('2026-12-19T10:00:00Z')))
    const r = parseBackup(text)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.data).toEqual(data)
    expect(r.backup.exportedAt).toBe('2026-12-19T10:00:00.000Z')
    expect(r.summary).toContain('1 courses')
    expect(r.summary).toContain('(1 done)')
  })

  it('names the file by date', () => {
    expect(backupFileName('2026-12-19')).toBe('smarthelp-backup-2026-12-19.json')
  })

  it('rejects files that are not SmartHelp backups', () => {
    expect(parseBackup('not json')).toMatchObject({ ok: false })
    expect(parseBackup('{"hello":1}')).toMatchObject({ ok: false, error: expect.stringContaining("isn't a SmartHelp") })
    expect(parseBackup(JSON.stringify({ ...makeBackup(data), version: 99 }))).toMatchObject({ ok: false, error: expect.stringContaining('newer') })
  })

  it('rejects damaged rows', () => {
    const bad = makeBackup({ ...data, sessions: [{ ...data.sessions[0], date: '16/12/2026' }] })
    expect(parseBackup(JSON.stringify(bad))).toMatchObject({ ok: false, error: expect.stringContaining('session #1') })
    const noLectures = JSON.parse(JSON.stringify(makeBackup(data)))
    delete noLectures.data.lectures
    expect(parseBackup(JSON.stringify(noLectures))).toMatchObject({ ok: false, error: expect.stringContaining('lectures') })
  })

  it('accepts a backup with no setup yet', () => {
    expect(parseBackup(JSON.stringify(makeBackup({ ...data, setup: null }))).ok).toBe(true)
  })
})

describe('reset semester', () => {
  it('keeps routine, clears semester things', () => {
    const old: SetupAnswers = { ...data.setup!, wakeTime: '05:30', restDay: 4 }
    const s = resetSetup(old)
    expect(s.wakeTime).toBe('05:30')
    expect(s.restDay).toBe(4)
    expect(s.blocked).toEqual(old.blocked)
    expect(s.semesterStart).toBeUndefined()
    expect(s.isSample).toBeUndefined()
    expect(s.planHash).toBeUndefined()
    expect(s.done).toEqual({ timetable: false, notes: false, questions: false, generated: false })
  })
})
