/**
 * PLUGGING IN A REAL AI LATER (not switched on)
 * =============================================
 * The chat window talks to whatever `getChatEngine()` returns. Today that is the offline
 * RuleBasedEngine. To try an AI model instead:
 *
 *   1. Write a class that implements `ChatEngine` (see the example below).
 *   2. Return it from `getChatEngine()`.
 *
 * ⚠️ Privacy: an online AI means your question AND a summary of your timetable, exams and
 * topics are sent to that company's servers. SmartHelp promises your files never leave your
 * device, so only do this with a clear on/off switch in Settings, off by default.
 * Never put an API key in this code – anyone visiting the site could read it. Use a small
 * server of your own (or a service with per-user keys) in between.
 *
 * Example (sketch):
 *
 *   export class OnlineAiEngine implements ChatEngine {
 *     readonly name = 'Online AI'
 *     private fallback = new RuleBasedEngine()
 *     async reply(input, ctx, state) {
 *       // Actions (mark done/missed) stay with the offline engine, which can call them safely.
 *       const intent = detectIntent(input, ctx)
 *       if (['done', 'missed'].includes(intent.name)) return this.fallback.reply(input, ctx, state)
 *       try {
 *         const res = await fetch('https://YOUR-OWN-SERVER/chat', {
 *           method: 'POST',
 *           headers: { 'Content-Type': 'application/json' },
 *           body: JSON.stringify({ question: input, context: summarizeForAi(ctx) }),
 *         })
 *         const { answer } = await res.json()
 *         return { reply: { text: answer }, state: {} }
 *       } catch {
 *         return this.fallback.reply(input, ctx, state) // offline? use the rules instead
 *       }
 *     }
 *   }
 */
import { RuleBasedEngine } from './engine'
import type { ChatContext, ChatEngine } from './types'

let engine: ChatEngine | null = null

/** The engine the chat window uses. Swap it here. */
export function getChatEngine(): ChatEngine {
  engine ??= new RuleBasedEngine()
  return engine
}

/**
 * A short plain-text summary of your semester, small enough to send to an AI model as context.
 * Deliberately leaves out the text of your notes.
 */
export function summarizeForAi(ctx: ChatContext): string {
  const lines = [`Today is ${ctx.today}. Time now: ${String(Math.floor(ctx.now / 60)).padStart(2, '0')}:${String(ctx.now % 60).padStart(2, '0')} (Ghana).`]
  for (const c of ctx.courses) {
    const topics = ctx.topics.filter((t) => t.courseCode === c.code).map((t) => t.title + (t.hard ? ' (hard)' : ''))
    lines.push(`${c.code} ${c.name}: midsem ${c.midsemDate ?? 'unknown'}, exam ${c.examDate ?? 'unknown'}, difficulty ${c.difficulty}. Topics: ${topics.join('; ') || 'none'}.`)
  }
  const upcoming = ctx.sessions.filter((s) => s.status === 'planned' && s.date >= ctx.today).slice(0, 15)
  lines.push('Next study sessions:', ...upcoming.map((s) => `- ${s.date} ${s.start}-${s.end} ${s.courseCode}: ${s.title}`))
  return lines.join('\n')
}
