/**
 * THE OFFLINE CHATBOT
 * ===================
 * Rule-based: every message is checked against a list of "intents" (things you might be asking).
 * Each intent gives a score for how well the message fits; the highest score wins and its
 * `respond` function builds the answer from your own data. Nothing leaves your device.
 *
 * To teach it a new kind of question, add an entry to INTENTS below.
 */
import type { Course, StudySession } from '../data/types'
import { DAY_NAMES } from '../data/types'
import { addDays, dayIndexOf, daysBetween, formatISO, greeting, mondayOf } from '../lib/time'
import { fromHHMM } from '../parsing/timetable'
import { semesterRange } from '../planner/calendar'
import { studyStreak } from '../planner/stats'
import { extractSearchTerm, findCourses, findDate, normalize } from './nlp'
import { searchNotes } from './search'
import type { BotReply, ChatContext, ChatEngine, ChatState, ReplyButton, ReplyItem } from './types'

/* ───────── Little helpers ───────── */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** "today", "tomorrow", "Mon 21 Dec" */
function dayLabel(date: string, today: string): string {
  const d = daysBetween(today, date)
  if (d === 0) return 'today'
  if (d === 1) return 'tomorrow'
  if (d === -1) return 'yesterday'
  return formatISO(date).replace(/ \d{4}$/, '').replace(',', '')
}

/** "in 12 days", "tomorrow", "today" */
function inDays(date: string, today: string): string {
  const d = daysBetween(today, date)
  if (d === 0) return 'today'
  if (d === 1) return 'tomorrow'
  return d > 0 ? `in ${d} days` : `${-d} days ago`
}

function duration(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`
}

const courseLabel = (c: Course) => (c.name ? `${c.code} ${c.name}` : c.code)
const colorOf = (ctx: ChatContext, code: string) => ctx.courses.find((c) => c.code === code)?.color

function sessionItem(ctx: ChatContext, s: StudySession, highlight = false): ReplyItem {
  const status = s.status === 'done' ? ' · done ✓' : s.status === 'missed' ? ' · missed' : ''
  return { title: `${s.start}–${s.end}  ${s.courseCode}`, subtitle: s.title + status, color: colorOf(ctx, s.courseCode), highlight }
}

const SUGGESTIONS: ReplyButton[] = [
  { kind: 'send', label: 'What should I study today?', text: 'What should I study today?' },
  { kind: 'send', label: "What's next?", text: "What's next?" },
  { kind: 'send', label: 'Days until exams', text: 'How many days until my exams?' },
  { kind: 'send', label: 'Search my notes', text: 'Search my notes' },
]

const noPlan = (): BotReply => ({
  text: "You don't have a study plan yet. Finish the setup and tap “Generate my study timetable” – then I can tell you what to study.",
  buttons: [{ kind: 'link', label: 'Go to setup', to: '/setup?step=6' }],
})

/** Asks which course you mean, with one button per course. */
function askCourse(ctx: ChatContext, question: string, makeText: (c: Course) => string, among = ctx.courses): BotReply {
  return {
    text: question,
    buttons: among.slice(0, 8).map((c) => ({ kind: 'send' as const, label: c.code, text: makeText(c) })),
  }
}

/** Sessions that you could mean by "my session": in progress, else the latest that has ended today, else the next one today. */
function pickSession(ctx: ChatContext, course?: Course): StudySession | undefined {
  const pool = ctx.sessions.filter((s) => s.status === 'planned' && (course ? s.courseCode === course.code : true))
  const today = pool.filter((s) => s.date === ctx.today)
  const nowOn = today.find((s) => fromHHMM(s.start) <= ctx.now && ctx.now < fromHHMM(s.end))
  if (nowOn) return nowOn
  const ended = today.filter((s) => fromHHMM(s.end) <= ctx.now)
  if (ended.length) return ended.at(-1)
  const next = today.find((s) => fromHHMM(s.start) > ctx.now)
  if (next) return next
  // Nothing today: a course-specific request may mean a recent one from the last two days.
  if (course) return pool.filter((s) => s.date < ctx.today && s.date >= addDays(ctx.today, -2)).at(-1)
  return undefined
}

/* ───────── The intents ───────── */

interface Intent {
  name: string
  /** 0 = not this; higher = more likely. */
  score(t: string, ctx: ChatContext): number
  respond(input: string, t: string, ctx: ChatContext): Promise<BotReply & { state?: ChatState }> | (BotReply & { state?: ChatState })
}

const MISSED_RE = /\b(missed|miss|skipped|skip|couldn'?t|could not|didn'?t|did not|can'?t make|cannot make|won'?t (be able|make)|unable|no time|not able)\b/
const DONE_RE = /\b(done|finished|finish|completed|complete|studied|did (my|the|it)|tick|check (it )?off)\b/
const EXAM_RE = /\b(exams?|midsems?|mid sems?|mid-sems?|midsemester|finals?|end of sem(ester)?|tests?|papers?|ia|quiz(zes)?)\b/
const COUNT_RE = /\b(how (many|long)|days? (left|until|till|to|before)|countdown|count down|until|till)\b/

const INTENTS: Intent[] = [
  {
    name: 'greeting',
    score: (t) => (/^(hi|hello|hey|hiya|howdy|yo|sup|good (morning|afternoon|evening|day)|chale|charlie|hallo|helo)\b/.test(t) && t.split(' ').length <= 5 ? 5 : 0),
    respond: (_i, _t, ctx) => {
      const left = ctx.sessions.filter((s) => s.date === ctx.today && s.status === 'planned').length
      return {
        text: `${greeting()}! 👋 I'm your SmartHelp assistant. ${ctx.setup.done.generated ? `You have ${plural(left, 'study session')} left today.` : 'I can answer questions about your timetable, exams and notes.'} What would you like to know?`,
        buttons: SUGGESTIONS,
      }
    },
  },
  {
    name: 'thanks',
    score: (t) => (/\b(thanks?|thank you|thx|ty|medaase|cheers|appreciated?)\b/.test(t) && t.split(' ').length <= 6 ? 6 : 0),
    respond: () => ({ text: "You're welcome! Keep it up 💪" }),
  },
  {
    name: 'help',
    score: (t) => (/\b(help|what can you do|what do you do|commands|how (do|does) (this|it|you) work|options|menu)\b/.test(t) ? 6 : 0),
    respond: () => ({
      text: 'I work offline and only use the data on this device. You can ask me things like:',
      items: [
        { title: 'What should I study today?', subtitle: "Today's plan – or ask about tomorrow or Friday" },
        { title: "What's next?", subtitle: 'Your next study session' },
        { title: 'When is my EE 251 midsem?', subtitle: 'Exam and midsem dates' },
        { title: 'How many days until my exams?', subtitle: 'Countdown to every exam' },
        { title: 'What topics are in MATH 251?', subtitle: 'Topics in a course (★ = hard)' },
        { title: 'Find Thevenin in my notes', subtitle: 'Search your slides and PDFs' },
        { title: 'I finished my session / I missed today’s session', subtitle: 'Mark it done, or move it to a free slot' },
        { title: 'Where is my next lecture?', subtitle: 'Lectures and venues' },
        { title: 'How much have I studied this week?', subtitle: 'Hours and streak' },
      ],
      buttons: SUGGESTIONS,
    }),
  },
  {
    name: 'stats',
    score: (t) => (/\b(streak|how (much|many hours)|hours?( have i| did i)?( studied)?|progress|how am i doing|how many sessions)\b/.test(t) && !EXAM_RE.test(t) ? 8 : 0),
    respond: (_i, _t, ctx) => {
      const monday = mondayOf(ctx.today)
      const week = ctx.sessions.filter((s) => s.date >= monday && s.date <= addDays(monday, 6))
      const done = week.filter((s) => s.status === 'done')
      const mins = done.reduce((m, s) => m + fromHHMM(s.end) - fromHHMM(s.start), 0)
      const streak = studyStreak(ctx.sessions, ctx.today)
      return {
        text: done.length
          ? `This week you've done ${plural(done.length, 'session')} (${duration(mins)}) out of ${week.filter((s) => s.status !== 'missed').length} planned. Your streak is ${plural(streak, 'day')} 🔥`
          : `You haven't ticked off any sessions this week yet.${streak ? ` Your streak is ${plural(streak, 'day')} – study today to keep it!` : ' Finish one today to start a streak!'}`,
        buttons: [{ kind: 'send', label: 'What should I study today?', text: 'What should I study today?' }],
      }
    },
  },
  {
    name: 'missed',
    score: (t) => (MISSED_RE.test(t) && /\b(session|study|studying|revision|review|it|plan|today|class|that|this|one|mark)\b/.test(t) && !/\b(lecture|class)\b/.test(t.replace(/\bsession\b/, '')) ? 10 : MISSED_RE.test(t) ? 6 : 0),
    respond: async (input, t, ctx) => {
      if (!ctx.setup.done.generated) return noPlan()
      const course = findCourses(input, ctx.courses)
      const all = /\b(all|every|sessions)\b/.test(t)
      const targets = all
        ? ctx.sessions.filter((s) => s.date === ctx.today && s.status === 'planned' && fromHHMM(s.start) <= ctx.now && (course.length !== 1 || s.courseCode === course[0].code))
        : [pickSession(ctx, course.length === 1 ? course[0] : undefined)].filter((s): s is StudySession => !!s)
      if (!targets.length) {
        if (course.length > 1) return askCourse(ctx, 'Which course was it?', (c) => `I missed my ${c.code} session`, course)
        return { text: "I couldn't find a session to mark as missed today. You can tap any session on the Week page to change it.", buttons: [{ kind: 'link', label: 'Open Week', to: '/week' }] }
      }
      const lines: ReplyItem[] = []
      for (const s of targets) {
        const slot = await ctx.actions.markMissed(s.id!)
        lines.push({
          title: `${s.courseCode} – ${s.title}`,
          subtitle: slot ? `Moved to ${dayLabel(slot.date, ctx.today)} at ${slot.start}` : 'No free slot in the next week – move it yourself if you still need it',
          color: colorOf(ctx, s.courseCode),
        })
      }
      return {
        text: targets.length === 1 ? "No problem – it happens. I've marked it as missed and moved it to your next free slot:" : `No problem. I've marked ${plural(targets.length, 'session')} as missed and moved them:`,
        items: lines,
        buttons: [{ kind: 'link', label: 'Open Week', to: '/week' }],
      }
    },
  },
  {
    name: 'done',
    score: (t) => (DONE_RE.test(t) && !MISSED_RE.test(t) && !/\b(how many|how much)\b/.test(t) ? 9 : 0),
    respond: async (input, t, ctx) => {
      if (!ctx.setup.done.generated) return noPlan()
      const course = findCourses(input, ctx.courses)
      const all = /\b(all|every|sessions)\b/.test(t)
      const targets = all
        ? ctx.sessions.filter((s) => s.date === ctx.today && s.status === 'planned' && fromHHMM(s.start) <= ctx.now && (course.length !== 1 || s.courseCode === course[0].code))
        : [pickSession(ctx, course.length === 1 ? course[0] : undefined)].filter((s): s is StudySession => !!s)
      if (!targets.length) {
        if (course.length > 1) return askCourse(ctx, 'Which course did you study?', (c) => `I finished my ${c.code} session`, course)
        return { text: "There's no session left to mark today. Did you study anyway? Great – that still counts in your head 😉", buttons: [{ kind: 'link', label: 'Open Week', to: '/week' }] }
      }
      for (const s of targets) await ctx.actions.markDone(s.id!)
      return {
        text: targets.length === 1 ? 'Nice work! 🎉 Marked as done:' : `Nice work! 🎉 Marked ${plural(targets.length, 'session')} as done:`,
        items: targets.map((s) => ({ ...sessionItem(ctx, s), subtitle: s.title })),
        buttons: [
          {
            kind: 'action',
            label: 'Undo',
            run: async () => {
              for (const s of targets) await ctx.actions.markPlanned(s.id!)
              return { text: 'Undone – back to not done yet.' }
            },
          },
          { kind: 'send', label: "What's next?", text: "What's next?" },
        ],
      }
    },
  },
  {
    name: 'search',
    score: (t) =>
      /^(search|find|look (up|for)|lookup|locate|where (is|are|can i find)|where'?s|notes (on|about|for)|what do (my )?(notes|slides) say)\b/.test(t) || /\b(in|from) (my |the )?(notes|slides|files|pdfs?)\b/.test(t)
        ? /\b(lecture|class|venue|room)\b/.test(t) && !/\b(notes|slides)\b/.test(t)
          ? 3
          : 8
        : 0,
    respond: (input, _t, ctx) => doSearch(extractSearchTerm(input), input, ctx),
  },
  {
    name: 'topics',
    score: (t) => (/\b(topics?|chapters?|syllabus|outline|content|covered|cover)\b/.test(t) && !/^(find|search)\b/.test(t) ? 7 : 0),
    respond: (input, t, ctx) => topicsFor(findCourses(input, ctx.courses), /\b(hard|difficult|tough|tricky)\b/.test(t), ctx),
  },
  {
    name: 'countdown',
    score: (t) => (COUNT_RE.test(t) && EXAM_RE.test(t) ? 9 : 0),
    respond: (input, t, ctx) => examReply(input, t, ctx, true),
  },
  {
    name: 'exam-date',
    score: (t) => (EXAM_RE.test(t) ? (/\b(when|date|what day|which day|schedule|timetable|dates)\b/.test(t) ? 8 : 5) : 0),
    respond: (input, t, ctx) => examReply(input, t, ctx, false),
  },
  {
    name: 'lecture',
    score: (t) => (/\b(lectures?|class(es)?|venue|room)\b/.test(t) && !/\b(review|revise)\b/.test(t) ? 7 : 0),
    respond: (input, t, ctx) => lectureReply(input, t, ctx),
  },
  {
    name: 'plan',
    score: (t) =>
      /\b(today|tomorrow|tonight|next|now|study|studying|revise|revision|read|plan|schedule|agenda|sessions?|todo|to do|what should i|what do i (have|do)|monday|tuesday|wednesday|thursday|friday|saturday|sunday|this (morning|afternoon|evening))\b/.test(t)
        ? 6
        : 0,
    respond: (input, t, ctx) => planReply(input, t, ctx),
  },
]

/* ───────── Answers that need a bit more work ───────── */

function planReply(input: string, t: string, ctx: ChatContext): BotReply {
  if (!ctx.setup.done.generated) return noPlan()
  const course = findCourses(input, ctx.courses)
  const when = findDate(input, ctx.today)
  const upcoming = ctx.sessions.filter((s) => s.status === 'planned' && (s.date > ctx.today || (s.date === ctx.today && fromHHMM(s.end) > ctx.now)))

  // "What's next?" / "What should I study for EE 251?"
  if ((/\bnext\b/.test(t) && !when) || (course.length === 1 && !when)) {
    const next = upcoming.find((s) => course.length !== 1 || s.courseCode === course[0].code)
    if (!next) return { text: course.length === 1 ? `There are no more ${course[0].code} sessions in your plan.` : 'Nothing else is planned – you’re all done! 🎉' }
    const startsIn = next.date === ctx.today ? fromHHMM(next.start) - ctx.now : null
    const nowOn = startsIn != null && startsIn <= 0
    const head = nowOn ? 'Happening now' : `Next up${startsIn != null ? ` in ${duration(startsIn)}` : `, ${dayLabel(next.date, ctx.today)}`}`
    return {
      text: `${head}: ${next.courseCode} at ${next.start}.`,
      items: [sessionItem(ctx, next, true)],
      buttons: [
        { kind: 'send', label: 'Mark it done', text: `I finished my ${next.courseCode} session` },
        { kind: 'link', label: 'Open Week', to: '/week' },
      ],
    }
  }

  const date = when?.date ?? ctx.today
  const label = when?.label ?? 'today'
  const list = ctx.sessions.filter((s) => s.date === date && s.status !== 'missed').sort((a, b) => a.start.localeCompare(b.start))
  const range = semesterRange(ctx.setup, ctx.courses, ctx.today)
  const lectures = date >= range.start && date <= range.teachingEnd ? ctx.lectures.filter((l) => l.day === dayIndexOf(date)) : []
  if (!list.length) {
    const after = upcoming.find((s) => s.date > date)
    const rest = dayIndexOf(date) === ctx.setup.restDay
    return {
      text: `Nothing planned ${label === 'today' || label === 'tomorrow' ? label : `on ${label}`}${rest ? ' – it’s your rest day 😌' : ''}.${after ? ` Next session: ${after.courseCode} on ${dayLabel(after.date, ctx.today)} at ${after.start}.` : ''}`,
    }
  }
  const nextId = date === ctx.today ? list.find((s) => s.status === 'planned' && fromHHMM(s.end) > ctx.now)?.id : undefined
  const done = list.filter((s) => s.status === 'done').length
  const mins = list.reduce((m, s) => m + fromHHMM(s.end) - fromHHMM(s.start), 0)
  return {
    text: `${label === 'today' ? 'Today' : label === 'tomorrow' ? 'Tomorrow' : `On ${label}`} you have ${plural(list.length, 'study session')} (${duration(mins)})${done ? `, ${done} done` : ''}${lectures.length ? ` and ${plural(lectures.length, 'lecture')}` : ''}:`,
    items: list.map((s) => sessionItem(ctx, s, s.id === nextId)),
    buttons: [{ kind: 'link', label: date === ctx.today ? 'Open Today' : 'Open Week', to: date === ctx.today ? '/' : `/week?w=${mondayOf(date)}` }],
  }
}

function examReply(input: string, t: string, ctx: ChatContext, countdown: boolean): BotReply & { state?: ChatState } {
  const wantMidsem = /\b(midsems?|mid sems?|mid-sems?|midsemester|ia|quiz(zes)?)\b/.test(t)
  const wantExam = /\b(exams?|finals?|end of sem(ester)?|papers?)\b/.test(t) && !/\bmid/.test(t)
  const kinds = wantMidsem && !wantExam ? ['Midsem'] : wantExam && !wantMidsem ? ['Exam'] : ['Midsem', 'Exam']
  const course = findCourses(input, ctx.courses)
  const all = ctx.courses
    .flatMap((c) => [
      { c, kind: 'Midsem', date: c.midsemDate },
      { c, kind: 'Exam', date: c.examDate },
    ])
    .filter((e): e is { c: Course; kind: string; date: string } => !!e.date && kinds.includes(e.kind))
    .sort((a, b) => a.date.localeCompare(b.date))

  if (!ctx.courses.length) return { text: "You haven't added any courses yet.", buttons: [{ kind: 'link', label: 'Go to setup', to: '/setup' }] }

  if (course.length > 1) return { ...askCourse(ctx, 'Which course do you mean?', (c) => `When is the ${c.code} ${kinds.length === 1 ? kinds[0].toLowerCase() : 'midsem and exam'}?`, course), state: { awaiting: 'course-for-exam', question: t } }

  if (course.length === 1) {
    const c = course[0]
    const mine = kinds.map((k) => ({ kind: k, date: k === 'Midsem' ? c.midsemDate : c.examDate }))
    const known = mine.filter((m) => m.date)
    if (!known.length) {
      return { text: `I don't have ${kinds.length === 1 ? `a ${kinds[0].toLowerCase()}` : 'any exam'} date for ${c.code} yet.`, buttons: [{ kind: 'link', label: 'Add dates', to: '/setup?step=3' }] }
    }
    const upcoming = known.filter((m) => m.date! >= ctx.today)
    const first = upcoming[0]
    return {
      text: first
        ? countdown
          ? `${first.date === ctx.today ? `${c.code} ${first.kind.toLowerCase()} is today – good luck! 🍀` : `${daysBetween(ctx.today, first.date!)} days until your ${c.code} ${first.kind.toLowerCase()}.`}`
          : `${courseLabel(c)}:`
        : `Your ${c.code} ${kinds.length === 1 ? kinds[0].toLowerCase() : 'exams'} ${known.length === 1 ? 'has' : 'have'} already passed.`,
      items: known.map((m) => ({ title: `${m.kind} · ${formatISO(m.date!)}`, subtitle: m.date! >= ctx.today ? inDays(m.date!, ctx.today) : 'done', color: c.color, highlight: m === first })),
      buttons: [{ kind: 'send', label: `${c.code} topics`, text: `What topics are in ${c.code}?` }],
    }
  }

  // No course named: list what's coming up.
  const upcoming = all.filter((e) => e.date >= ctx.today)
  if (!upcoming.length) {
    return all.length
      ? { text: 'All your exams are behind you. Well done! 🎓' }
      : { text: "You haven't added any exam dates yet.", buttons: [{ kind: 'link', label: 'Add dates', to: '/setup?step=3' }] }
  }
  const first = upcoming[0]
  const days = daysBetween(ctx.today, first.date)
  const what = kinds.length === 1 ? (kinds[0] === 'Midsem' ? 'midsem' : 'exam') : 'exam'
  // Asked about exams, but a midsem comes first? Mention it.
  const midsem = kinds.length === 1 && kinds[0] === 'Exam' ? ctx.courses.filter((c) => c.midsemDate && c.midsemDate >= ctx.today && c.midsemDate < first.date).sort((a, b) => a.midsemDate!.localeCompare(b.midsemDate!))[0] : undefined
  return {
    text:
      (days === 0 ? `Your ${first.c.code} ${first.kind.toLowerCase()} is today – good luck! 🍀` : `Your next ${what} is ${first.c.code} ${first.kind.toLowerCase()} in ${plural(days, 'day')} (${formatISO(first.date)}).`) +
      (midsem ? ` Your first midsem (${midsem.code}) is sooner: ${inDays(midsem.midsemDate!, ctx.today)}.` : '') +
      (upcoming.length > 1 ? (countdown ? ' Countdown:' : ' Here are the dates:') : ''),
    items: upcoming.slice(0, 8).map((e) => ({ title: `${e.c.code} ${e.kind}`, subtitle: `${formatISO(e.date)} · ${inDays(e.date, ctx.today)}`, color: e.c.color, highlight: e === first })),
    buttons: [{ kind: 'link', label: 'Exam countdown', to: '/exams' }],
  }
}

function topicsFor(course: Course[], hardOnly: boolean, ctx: ChatContext): BotReply & { state?: ChatState } {
  if (!ctx.courses.length) return { text: "You haven't added any courses yet.", buttons: [{ kind: 'link', label: 'Upload notes', to: '/setup?step=1' }] }
  if (course.length !== 1) {
    return { ...askCourse(ctx, 'Which course?', (c) => `What ${hardOnly ? 'hard ' : ''}topics are in ${c.code}?`, course.length ? course : ctx.courses), state: { awaiting: 'course-for-topics' } }
  }
  const c = course[0]
  const all = ctx.topics.filter((x) => x.courseCode === c.code).sort((a, b) => a.order - b.order)
  const list = hardOnly ? all.filter((x) => x.hard) : all
  if (!all.length) return { text: `${c.code} has no topics yet. Upload its slides, or type topics in on the Courses step.`, buttons: [{ kind: 'link', label: 'Add topics', to: '/setup?step=3' }] }
  if (!list.length) return { text: `None of the ${plural(all.length, 'topic')} in ${c.code} are marked hard. You can star hard topics on the Courses step.`, buttons: [{ kind: 'link', label: 'Edit topics', to: '/setup?step=3' }] }
  const hard = all.filter((x) => x.hard).length
  return {
    text: hardOnly ? `${courseLabel(c)} – ${plural(list.length, 'hard topic')}:` : `${courseLabel(c)} has ${plural(all.length, 'topic')}${hard ? ` (${hard} marked hard ★)` : ''}:`,
    items: list.map((x, i) => ({ title: `${i + 1}. ${x.title}${x.hard ? ' ★' : ''}`, color: c.color })),
    buttons: [
      { kind: 'send', label: `${c.code} exam date`, text: `When is the ${c.code} exam?` },
      { kind: 'link', label: 'Edit topics', to: '/setup?step=3' },
    ],
  }
}

function doSearch(term: string, input: string, ctx: ChatContext): BotReply & { state?: ChatState } {
  // "find laplace in MATH 251" → search only MATH 251's notes.
  let files = ctx.files.filter((f) => f.kind === 'notes')
  for (const c of ctx.courses) {
    const re = new RegExp(`\\b${c.code.toLowerCase().replace(/\s+/, '[\\s-]?')}\\b`)
    if (re.test(term) || re.test(normalize(input))) {
      term = term.replace(re, ' ').replace(/\b(in|for|from)\s*$/, '').replace(/\s+/g, ' ').trim()
      files = files.filter((f) => f.courseCode === c.code)
    }
  }
  if (!ctx.files.some((f) => f.kind === 'notes')) {
    return { text: "You haven't uploaded any notes yet, so there's nothing to search.", buttons: [{ kind: 'link', label: 'Upload notes', to: '/uploads' }] }
  }
  if (!term || /^(my |the )?(notes|slides|files)?$/.test(term)) {
    return { text: 'What should I look for in your notes? Type a word or phrase, e.g. “Thevenin” or “Laplace”.', state: { awaiting: 'search-term' } }
  }
  const { snippets, total } = searchNotes(term, files)
  if (!snippets.length) {
    const topic = ctx.topics.find((x) => normalize(x.title).includes(normalize(term)))
    return {
      text: `I couldn't find “${term}” in your notes.${topic ? ` It is a topic in ${topic.courseCode} (“${topic.title}”), but its slides may not have been uploaded.` : ' Try a shorter word, or check the spelling.'}`,
    }
  }
  return {
    text: `Found “${term}” on ${plural(total, 'page')}${total > snippets.length ? ` – here are the best ${snippets.length}` : ''}:`,
    snippets,
  }
}

function lectureReply(input: string, t: string, ctx: ChatContext): BotReply {
  if (!ctx.lectures.length) return { text: "You haven't added your lecture timetable yet.", buttons: [{ kind: 'link', label: 'Add timetable', to: '/setup?step=0' }] }
  const course = findCourses(input, ctx.courses)
  const when = findDate(input, ctx.today)
  const range = semesterRange(ctx.setup, ctx.courses, ctx.today)
  const teaching = (d: string) => d >= range.start && d <= range.teachingEnd
  const lectureItem = (l: (typeof ctx.lectures)[number], prefix = '') => ({ title: `${prefix}${l.start}–${l.end}  ${l.courseCode}`, subtitle: l.venue || 'Venue not set', color: colorOf(ctx, l.courseCode) })

  // A course's lectures: "where is my EE 251 lecture?"
  if (course.length === 1 && !when && !/\bnext\b/.test(t)) {
    const mine = ctx.lectures.filter((l) => l.courseCode === course[0].code).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    if (!mine.length) return { text: `I don't have any lectures for ${course[0].code}.` }
    return { text: `${courseLabel(course[0])} lectures:`, items: mine.map((l) => lectureItem(l, `${DAY_NAMES[l.day].slice(0, 3)} `)) }
  }

  // A day's lectures: "lectures tomorrow"
  if (when) {
    const list = teaching(when.date) ? ctx.lectures.filter((l) => l.day === dayIndexOf(when.date)).sort((a, b) => a.start.localeCompare(b.start)) : []
    const on = when.label === 'today' || when.label === 'tomorrow' ? when.label : `on ${when.label}`
    if (!list.length) return { text: `No lectures ${on}.` }
    return { text: `Lectures ${on}:`, items: list.map((l) => lectureItem(l)) }
  }

  // The next lecture (optionally for one course)
  for (let i = 0; i < 14; i++) {
    const date = addDays(ctx.today, i)
    if (!teaching(date)) continue
    const next = ctx.lectures
      .filter((l) => l.day === dayIndexOf(date) && (course.length !== 1 || l.courseCode === course[0].code) && (i > 0 || fromHHMM(l.end) > ctx.now))
      .sort((a, b) => a.start.localeCompare(b.start))[0]
    if (next) {
      return {
        text: `Your next lecture is ${next.courseCode} ${dayLabel(date, ctx.today)} at ${next.start}${next.venue ? ` in ${next.venue}` : ''}.`,
        items: [lectureItem(next)],
      }
    }
  }
  return { text: 'No more lectures this semester. 🎉' }
}

/* ───────── The engine ───────── */

export function detectIntent(input: string, ctx: ChatContext): { name: string; score: number } {
  const t = normalize(input)
  let best = { name: 'fallback', score: 0 }
  for (const intent of INTENTS) {
    const score = intent.score(t, ctx)
    if (score > best.score) best = { name: intent.name, score }
  }
  return best
}

export class RuleBasedEngine implements ChatEngine {
  readonly name = 'SmartHelp offline assistant'

  async reply(input: string, ctx: ChatContext, state: ChatState): Promise<{ reply: BotReply; state: ChatState }> {
    const t = normalize(input)
    const { name, score } = detectIntent(input, ctx)

    // Follow-ups to a question the bot just asked.
    if (state.awaiting && score < 8) {
      if (state.awaiting === 'search-term') return { reply: doSearch(t, input, ctx), state: {} }
      const course = findCourses(input, ctx.courses)
      if (course.length === 1) {
        if (state.awaiting === 'course-for-topics') return { reply: topicsFor(course, false, ctx), state: {} }
        if (state.awaiting === 'course-for-exam') return { reply: examReply(input, state.question ?? 'when', ctx, COUNT_RE.test(state.question ?? '')), state: {} }
      }
    }

    const intent = INTENTS.find((i) => i.name === name)
    if (!intent) {
      return {
        reply: {
          text: "Sorry, I didn't quite get that 🤔. I'm a simple offline helper – try asking about your plan, exams, topics or notes. Type “help” to see everything I can do.",
          buttons: [...SUGGESTIONS, { kind: 'send', label: 'Help', text: 'help' }],
        },
        state: {},
      }
    }
    const { state: next = {}, ...reply } = await intent.respond(input, t, ctx)
    return { reply, state: next }
  }
}
