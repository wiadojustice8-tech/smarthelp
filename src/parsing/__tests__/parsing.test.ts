import { describe, expect, it } from 'vitest'
import { cleanTitle, extractTopics, guessCourseCode, guessCourseName } from '../analyze'
import { parseDay, parseTime, parseTimeRange, parseTimetable, parseTimetableGrid, parseTimetableLines, parseTimetableRows, toHHMM } from '../timetable'
import { mergeIntoPhrases } from '../text'
import type { TextItem } from '../types'

describe('times and days', () => {
  it('parses single times', () => {
    expect(parseTime('8:00')).toBe(480)
    expect(parseTime('08.30')).toBe(510)
    expect(parseTime('2pm')).toBe(840)
    expect(parseTime('1:30')).toBe(810) // afternoon on a timetable
    expect(parseTime('12:00')).toBe(720)
    expect(parseTime('8', true)).toBeNull()
  })
  it('parses ranges', () => {
    expect(parseTimeRange('8:00 - 9:55')).toEqual({ start: 480, end: 595 })
    expect(parseTimeRange('8am–10am')).toEqual({ start: 480, end: 600 })
    expect(parseTimeRange('2-4pm')).toEqual({ start: 840, end: 960 })
    expect(parseTimeRange('11-1pm')).toEqual({ start: 660, end: 780 })
    expect(parseTimeRange('8-9')).toBeNull()
    expect(parseTimeRange('8-9', true)).toEqual({ start: 480, end: 540 })
  })
  it('parses day names', () => {
    expect(parseDay('Monday')).toBe(0)
    expect(parseDay('THU')).toBe(3)
    expect(parseDay('Tues.')).toBe(1)
    expect(parseDay('Monitor')).toBeNull()
  })
})

describe('course and topic guessing', () => {
  const text = 'EE 251: ELECTRIC CIRCUITS II\nLecture 3\nEE251 – Week 3\nMATH 251 is a prerequisite'
  it('finds the main course code', () => {
    expect(guessCourseCode(text, 'slides.pptx')).toBe('EE 251')
    expect(guessCourseCode('nothing here', 'COE_252_lecture4.pdf')).toBe('COE 252')
  })
  it('finds the course name next to the code', () => {
    expect(guessCourseName(text, 'EE 251')).toBe('Electric Circuits II')
  })
  it('cleans slide titles', () => {
    expect(cleanTitle('Lecture 4: Thevenin’s Theorem (cont’d)')).toBe('Thevenin’s Theorem')
    expect(cleanTitle('2.3 Superposition')).toBe('Superposition')
    expect(cleanTitle('Outline')).toBe('')
    expect(cleanTitle('Thank You!')).toBe('')
    expect(cleanTitle('V = IR + 2')).toBe('')
    expect(cleanTitle('NORTON EQUIVALENT CIRCUITS')).toBe('Norton Equivalent Circuits')
  })
  it('builds a de-duplicated topic list in order', () => {
    const titles = ['EE 251 Electric Circuits II', 'Outline', 'Phasors', 'Phasors (cont’d)', 'Impedance', 'Example 2', 'Impedance', 'Questions?']
    expect(extractTopics(titles, 'EE 251', 'Electric Circuits II')).toEqual(['Phasors', 'Impedance'])
  })
})

describe('mergeIntoPhrases', () => {
  it('joins nearby words but splits on wide gaps', () => {
    const items: TextItem[] = [
      { text: 'EE', x: 0, y: 0, w: 14, h: 10 },
      { text: '251', x: 18, y: 0, w: 18, h: 10 },
      { text: 'PB', x: 100, y: 0, w: 14, h: 10 },
    ]
    expect(mergeIntoPhrases(items).map((i) => i.text)).toEqual(['EE 251', 'PB'])
  })
})

/** Builds a fake timetable page: times across the top, days down the side. */
function fakeGrid(): TextItem[] {
  const it = (text: string, x: number, y: number, w = 60): TextItem => ({ text, x, y, w, h: 10 })
  const times = ['8:00-8:55', '9:00-9:55', '10:30-11:25', '11:30-12:25', '1:00-1:55']
  const items: TextItem[] = [it('DAY', 10, 10, 30)]
  times.forEach((t, i) => items.push(it(t, 100 + i * 100, 10)))
  ;['MONDAY', 'TUESDAY', 'WEDNESDAY'].forEach((d, i) => items.push(it(d, 10, 50 + i * 60, 50)))
  // Monday: EE 251 over the first TWO columns (merged cell, centred on the border)
  items.push(it('EE 251', 165, 50, 40), it('PB 214', 165, 64, 40))
  // Monday 1pm: MATH 251
  items.push(it('MATH 251', 505, 50, 50), it('VSLA', 505, 64, 30))
  // Tuesday 10:30: COE 252 single slot
  items.push(it('COE 252', 305, 110, 45), it('CCB SF19', 300, 124, 50))
  // Wednesday 9:00 + 10:30 separate slots of EE 253 (not back to back → two lectures)
  items.push(it('EE 253', 105, 170, 40), it('EE 253', 305, 170, 40))
  return items
}

describe('timetable grid parser', () => {
  it('reads a grid with times across and days down', () => {
    const res = parseTimetableGrid(fakeGrid())!
    expect(res.method).toBe('grid')
    const simple = res.lectures.map((l) => `${l.day} ${l.courseCode} ${l.start}-${l.end} ${l.venue}`)
    expect(simple).toEqual([
      '0 EE 251 08:00-09:55 PB 214',
      '0 MATH 251 13:00-13:55 VSLA',
      '1 COE 252 10:30-11:25 CCB SF19',
      '2 EE 253 08:00-08:55 ',
      '2 EE 253 10:30-11:25 ',
    ])
  })
  it('reads the same grid when it is turned sideways (days across, times down)', () => {
    const turned = fakeGrid().map((i) => ({ text: i.text, x: i.y * 2, y: i.x / 2, w: i.h * 2, h: i.w / 2 > 10 ? 10 : i.w / 2 }))
    const res = parseTimetableGrid(turned)
    expect(res?.lectures.length).toBeGreaterThanOrEqual(3)
  })
})

describe('timetable extras', () => {
  it('ignores a course list printed under the table, but reads the names from it', () => {
    const it2 = (text: string, x: number, y: number, w = 60): TextItem => ({ text, x, y, w, h: 10 })
    const items = [...fakeGrid(), it2('EE 251', 10, 300, 40), it2('Electric Circuits II', 120, 300, 110), it2('COE 252', 10, 315, 45), it2('Computer Engineering', 120, 315, 120)]
    const res = parseTimetable({ items: [items], text: 'EE 251 Electric Circuits II\nCOE 252 Computer Engineering' })
    expect(res.lectures).toHaveLength(5)
    expect(res.names['EE 251']).toBe('Electric Circuits II')
  })
})

describe('timetable list + lines parsers', () => {
  it('reads a spreadsheet in list format', () => {
    const rows = [
      ['Course', 'Day', 'Start', 'End', 'Venue'],
      ['EE 251', 'Monday', '8:00', '9:55', 'PB 214'],
      ['COE 252', 'Tue', '10:30', '11:25', 'CCB SF19'],
    ]
    const res = parseTimetableRows(rows)!
    expect(res.lectures).toEqual([
      { courseCode: 'EE 251', day: 0, start: '08:00', end: '09:55', venue: 'PB 214' },
      { courseCode: 'COE 252', day: 1, start: '10:30', end: '11:25', venue: 'CCB SF19' },
    ])
  })
  it('reads a grid-shaped spreadsheet', () => {
    const rows = [
      ['Day', '8:00-8:55', '9:00-9:55', '10:30-11:25'],
      ['Monday', 'EE 251 PB 214', 'EE 251 PB 214', ''],
      ['Tuesday', '', '', 'COE 252'],
    ]
    const res = parseTimetable({ rows })
    expect(res.lectures.map((l) => `${l.day} ${l.courseCode} ${l.start}-${l.end} ${l.venue}`)).toEqual([
      '0 EE 251 08:00-09:55 PB 214',
      '1 COE 252 10:30-11:25 ',
    ])
  })
  it('reads plain text lines', () => {
    const text = 'MONDAY\n8:00 - 9:55 EE 251 PB 214\nTuesday 10:30am-12:25pm COE 252 (CCB SF19)'
    const res = parseTimetableLines(text)!
    expect(res.lectures).toEqual([
      { courseCode: 'EE 251', day: 0, start: '08:00', end: '09:55', venue: 'PB 214' },
      { courseCode: 'COE 252', day: 1, start: '10:30', end: '12:25', venue: 'CCB SF19' },
    ])
  })
  it('formats minutes', () => {
    expect(toHHMM(845)).toBe('14:05')
  })
})
