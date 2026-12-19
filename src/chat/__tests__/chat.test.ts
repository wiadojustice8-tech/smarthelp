import { describe, expect, it } from 'vitest'
import { DEFAULT_SETUP, type Course, type Lecture, type StoredFile, type StudySession, type Topic } from '../../data/types'
import { addDays } from '../../lib/time'
import { generatePlan } from '../../planner/generate'
import { detectIntent, RuleBasedEngine } from '../engine'
import { extractSearchTerm, findCourses, findDate, normalize } from '../nlp'
import { searchNotes } from '../search'
import type { ChatContext } from '../types'

/* A small made-up semester. 2027-01-11 is a Monday; "today" is Wednesday 2027-01-20 at 15:00. */
const START = '2027-01-11'
const TODAY = '2027-01-20'
const setup = { ...DEFAULT_SETUP, semesterStart: START, semesterEnd: addDays(START, 16 * 7 - 1), done: { timetable: true, notes: true, questions: true, generated: true } }
const courses: Course[] = [
  { code: 'EE 251', name: 'Electric Circuits II', color: '#f00', difficulty: 'hard', midsemDate: '2027-03-01', examDate: '2027-04-26' },
  { code: 'EE 253', name: 'Digital Electronics', color: '#0f0', difficulty: 'normal', midsemDate: '2027-03-02', examDate: '2027-04-28' },
  { code: 'MATH 251', name: 'Differential Equations', color: '#00f', difficulty: 'normal', midsemDate: '2027-03-03' },
  { code: 'ME 259', name: 'Engineering Thermodynamics', color: '#ff0', difficulty: 'normal', examDate: '2027-05-03' },
]
const lectures: Lecture[] = [
  { id: 1, courseCode: 'EE 251', day: 0, start: '08:00', end: '09:55', venue: 'PB 214' },
  { id: 2, courseCode: 'EE 253', day: 1, start: '08:00', end: '09:55', venue: 'ECB F1' },
  { id: 3, courseCode: 'MATH 251', day: 2, start: '08:00', end: '08:55', venue: 'VSLA' },
  { id: 4, courseCode: 'ME 259', day: 4, start: '08:00', end: '09:55', venue: 'PB 208' },
]
const topics: Topic[] = [
  { id: 1, courseCode: 'EE 251', title: 'Phasors', hard: false, order: 0 },
  { id: 2, courseCode: 'EE 251', title: "Thevenin's Theorem", hard: true, order: 1 },
  { id: 3, courseCode: 'EE 251', title: 'Three-Phase Circuits', hard: true, order: 2 },
  { id: 4, courseCode: 'MATH 251', title: 'Laplace Transforms', hard: true, order: 0 },
  { id: 5, courseCode: 'ME 259', title: 'Second Law and Entropy', hard: false, order: 0 },
]
const files: StoredFile[] = [
  { id: 1, name: 'EE251_week3.pptx', kind: 'notes', format: 'pptx', size: 0, addedAt: 0, courseCode: 'EE 251', pages: ['Electric Circuits II', "Thevenin's Theorem\nAny linear circuit can be replaced by a voltage source Vth in series with Rth.", 'Example: find the Thevenin equivalent'] },
  { id: 2, name: 'MATH251_notes.pdf', kind: 'notes', format: 'pdf', size: 0, addedAt: 0, courseCode: 'MATH 251', pages: ['Laplace Transforms\nThe Laplace transform turns an ODE into algebra.', 'Gauss elimination is not covered here'] },
  { id: 3, name: 'EE255.pdf', kind: 'notes', format: 'pdf', size: 0, addedAt: 0, courseCode: 'EE 255', pages: ['Gauss’s Law: the flux through a closed surface equals the enclosed charge.'] },
]

function makeCtx(now = 15 * 60) {
  let nextId = 1
  const sessions: StudySession[] = generatePlan({ setup, courses, lectures, topics, kept: [], today: START, nowMinutes: 0 }).map((s) => ({ ...s, id: nextId++ }))
  const log: string[] = []
  const ctx: ChatContext = {
    setup,
    courses,
    lectures,
    topics,
    files,
    sessions,
    today: TODAY,
    now,
    actions: {
      markDone: async (id) => void log.push(`done ${id}`),
      markPlanned: async (id) => void log.push(`planned ${id}`),
      markMissed: async (id) => (log.push(`missed ${id}`), { date: addDays(TODAY, 1), start: '16:00' }),
    },
  }
  return { ctx, log, sessions }
}

const engine = new RuleBasedEngine()
const ask = async (text: string, ctx = makeCtx().ctx, state = {}) => (await engine.reply(text, ctx, state)).reply

describe('understanding the question', () => {
  const { ctx } = makeCtx()
  const cases: [string, string][] = [
    ['What should I study today?', 'plan'],
    ["what's next", 'plan'],
    ['whats on tomorrow', 'plan'],
    ['my plan for friday', 'plan'],
    ['When is my EE 251 midsem?', 'exam-date'],
    ['when is the circuits exam', 'exam-date'],
    ['exam dates', 'exam-date'],
    ['How many days until exams?', 'countdown'],
    ['how long till my midsems', 'countdown'],
    ['What topics are in MATH 251?', 'topics'],
    ['hard topics in thermo', 'topics'],
    ['Find Thevenin in my notes', 'search'],
    ['search for laplace', 'search'],
    ["where is gauss's law in my slides", 'search'],
    ['I finished my session', 'done'],
    ['done with EE 251', 'done'],
    ["I missed today's session", 'missed'],
    ["I couldn't study today", 'missed'],
    ['skip this one', 'missed'],
    ['where is my next lecture', 'lecture'],
    ['lectures tomorrow', 'lecture'],
    ['how much have I studied this week', 'stats'],
    ['what is my streak', 'stats'],
    ['help', 'help'],
    ['what can you do?', 'help'],
    ['hello', 'greeting'],
    ['good morning', 'greeting'],
    ['thank you', 'thanks'],
    ['bananas are yellow', 'fallback'],
  ]
  for (const [text, intent] of cases) {
    it(`“${text}” → ${intent}`, () => expect(detectIntent(text, ctx).name).toBe(intent))
  }
})

describe('finding courses, days and search words', () => {
  const codes = (t: string) => findCourses(t, courses).map((c) => c.code)
  it('matches codes written different ways', () => {
    expect(codes('ee251')).toEqual(['EE 251'])
    expect(codes('EE 251 midsem')).toEqual(['EE 251'])
    expect(codes('ee-253')).toEqual(['EE 253'])
  })
  it('matches names, short forms and small typos', () => {
    expect(codes('circuits')).toEqual(['EE 251'])
    expect(codes('thermo exam')).toEqual(['ME 259'])
    expect(codes('thermodynamcs')).toEqual(['ME 259'])
    expect(codes('maths midsem')).toEqual(['MATH 251'])
    expect(codes('digital')).toEqual(['EE 253'])
  })
  it('reports ambiguity, and nothing when no course is mentioned', () => {
    expect(codes('my ee exam').sort()).toEqual(['EE 251', 'EE 253'])
    expect(codes('what should I study today')).toEqual([])
  })
  it('understands today, tomorrow and weekdays', () => {
    expect(findDate('tomorrow', TODAY)?.date).toBe('2027-01-21')
    expect(findDate('on friday', TODAY)?.date).toBe('2027-01-22')
    expect(findDate('monday', TODAY)?.date).toBe('2027-01-25')
    expect(findDate('what is up', TODAY)).toBeUndefined()
  })
  it('pulls out the thing to search for', () => {
    expect(extractSearchTerm('Find Thevenin in my notes')).toBe('thevenin')
    expect(extractSearchTerm("Where is Gauss's law in my slides?")).toBe("gauss's law")
    expect(extractSearchTerm('search my notes for Laplace transform')).toBe('laplace transform')
    expect(extractSearchTerm('notes on entropy')).toBe('entropy')
    expect(normalize('  “Hello”, World!! ')).toBe('hello world')
  })
})

describe('searching notes', () => {
  it('finds a phrase with a snippet, file name and slide number', () => {
    const r = searchNotes('thevenin', files)
    expect(r.total).toBe(2)
    expect(r.snippets[0]).toMatchObject({ file: 'EE251_week3.pptx', where: 'slide 2', course: 'EE 251' })
    expect(r.snippets[0].match.toLowerCase()).toBe('thevenin')
  })
  it('still finds it with a curly apostrophe or without "s"', () => {
    expect(searchNotes("gauss's law", files).snippets[0]?.file).toBe('EE255.pdf')
    expect(searchNotes('gauss law', files).snippets[0]?.file).toBe('EE255.pdf')
  })
  it('returns nothing for words that are not there', () => {
    expect(searchNotes('fourier', files).total).toBe(0)
  })
})

describe('replies', () => {
  it("lists today's sessions", async () => {
    const r = await ask('What should I study today?')
    expect(r.text).toMatch(/^Today you have \d+ study sessions?/)
    expect(r.items!.length).toBeGreaterThan(0)
  })

  it('says what is next', async () => {
    const r = await ask("what's next?")
    expect(r.text).toMatch(/^(Next up|Happening now)/)
    expect(r.items).toHaveLength(1)
  })

  it('gives exam dates for one course', async () => {
    const r = await ask('When is the circuits midsem?')
    expect(r.text).toContain('EE 251')
    expect(r.items![0].title).toContain('Midsem')
    expect(r.items![0].title).toContain('1 Mar 2027')
  })

  it('counts down to the next exam', async () => {
    const r = await ask('How many days until my exams?')
    expect(r.text).toMatch(/^Your next exam is EE 251 exam in 96 days/)
    expect(r.text).toContain('Your first midsem (EE 251) is sooner: in 40 days.')
    const m = await ask('how long till my midsems')
    expect(m.text).toMatch(/^Your next midsem is EE 251 midsem in 40 days/)
  })

  it('asks which course when it is unclear, then understands the answer', async () => {
    const { ctx } = makeCtx()
    const first = await engine.reply('what topics are in my course?', ctx, {})
    expect(first.reply.text).toBe('Which course?')
    expect(first.state.awaiting).toBe('course-for-topics')
    const second = await engine.reply('circuits', ctx, first.state)
    expect(second.reply.text).toMatch(/EE 251 Electric Circuits II has 3 topics \(2 marked hard ★\)/)
  })

  it('remembers the question when it has to ask which course', async () => {
    const { ctx } = makeCtx()
    const q = await engine.reply('when is my ee exam', ctx, {})
    expect(q.reply.text).toBe('Which course do you mean?')
    const a = await engine.reply('EE 253', ctx, q.state)
    expect(a.reply.items!.map((i) => i.title)).toEqual(['Exam · Wed, 28 Apr 2027'])
  })

  it('lists only hard topics when asked', async () => {
    const r = await ask('hard topics in EE 251')
    expect(r.items!.map((i) => i.title)).toEqual(["1. Thevenin's Theorem ★", '2. Three-Phase Circuits ★'])
  })

  it('searches notes, and asks what to look for if you do not say', async () => {
    const r = await ask('Find Thevenin in my notes')
    expect(r.snippets![0].file).toBe('EE251_week3.pptx')
    const { ctx } = makeCtx()
    const q = await engine.reply('search my notes', ctx, {})
    expect(q.state.awaiting).toBe('search-term')
    const a = await engine.reply('laplace', ctx, q.state)
    expect(a.reply.snippets![0].file).toBe('MATH251_notes.pdf')
  })

  it('marks the latest session done, with Undo', async () => {
    const { ctx, log, sessions } = makeCtx()
    const r = await ask('I finished my session', ctx)
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    const todays = sessions.filter((s) => s.date === TODAY)
    const expected = todays.find((s) => mins(s.start) <= ctx.now && ctx.now < mins(s.end)) ?? todays.filter((s) => mins(s.end) <= ctx.now).at(-1)
    expect(log).toEqual([`done ${expected!.id}`])
    const undo = r.buttons!.find((b) => b.label === 'Undo')
    expect(undo?.kind).toBe('action')
    if (undo?.kind === 'action') await undo.run()
    expect(log).toEqual([`done ${expected!.id}`, `planned ${expected!.id}`])
  })

  it('marks a missed session and says where it moved', async () => {
    const { ctx, log } = makeCtx()
    const r = await ask("I missed today's session", ctx)
    expect(log).toHaveLength(1)
    expect(log[0]).toMatch(/^missed \d+$/)
    expect(r.items![0].subtitle).toBe('Moved to tomorrow at 16:00')
  })

  it('finds the next lecture and its venue', async () => {
    const r = await ask('where is my next lecture?')
    expect(r.text).toBe('Your next lecture is ME 259 Fri 22 Jan at 08:00 in PB 208.')
  })

  it('answers politely when it does not understand', async () => {
    const r = await ask('bananas are yellow')
    expect(r.text).toMatch(/^Sorry/)
    expect(r.buttons!.length).toBeGreaterThan(2)
  })

  it('points you to setup when there is no plan yet', async () => {
    const { ctx } = makeCtx()
    const r = await ask('what should I study today', { ...ctx, setup: { ...setup, done: { ...setup.done, generated: false } } })
    expect(r.buttons![0]).toMatchObject({ kind: 'link', to: '/setup?step=6' })
  })
})
