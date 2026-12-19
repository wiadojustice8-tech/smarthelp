/**
 * The chatbot's building blocks.
 *
 * A "chat engine" takes what you typed plus a snapshot of your data and returns a reply.
 * Today the only engine is the offline, rule-based one (engine.ts). Because everything goes
 * through the `ChatEngine` interface below, a real AI engine could be added later without
 * touching the chat window – see aiEngine.ts.
 */
import type { Course, Lecture, SetupAnswers, StoredFile, StudySession, Topic } from '../data/types'

/** Everything the bot can read, plus the few things it's allowed to do. */
export interface ChatContext {
  setup: SetupAnswers
  courses: Course[]
  lectures: Lecture[]
  topics: Topic[]
  files: StoredFile[]
  sessions: StudySession[]
  /** Today in Ghana, "YYYY-MM-DD". */
  today: string
  /** Minutes after midnight, Ghana time. */
  now: number
  actions: ChatActions
}

export interface ChatActions {
  markDone(id: number): Promise<void>
  markPlanned(id: number): Promise<void>
  /** Marks missed and books a new time; returns it (or null if nothing was free). */
  markMissed(id: number): Promise<{ date: string; start: string } | null>
}

/** A row in a list reply, e.g. one study session or one exam. */
export interface ReplyItem {
  title: string
  subtitle?: string
  /** A course colour for the little dot. */
  color?: string
  highlight?: boolean
}

/** A search hit from your notes. */
export interface ReplySnippet {
  file: string
  where: string // "page 3", "slide 5"
  course?: string
  before: string
  match: string
  after: string
}

export type ReplyButton =
  | { kind: 'send'; label: string; text: string } // types this for you
  | { kind: 'link'; label: string; to: string } // opens a page in the app
  | { kind: 'action'; label: string; run: () => Promise<BotReply | void> } // does something (e.g. Undo)

export interface BotReply {
  text: string
  items?: ReplyItem[]
  snippets?: ReplySnippet[]
  buttons?: ReplyButton[]
}

/**
 * Small memory between messages, e.g. after "find in my notes" the bot asks
 * "what should I look for?" and treats your next message as the answer.
 */
export interface ChatState {
  awaiting?: 'search-term' | 'course-for-topics' | 'course-for-exam'
  /** The question that led to the follow-up, e.g. "when is my ee exam". */
  question?: string
}

export interface ChatEngine {
  readonly name: string
  reply(input: string, ctx: ChatContext, state: ChatState): Promise<{ reply: BotReply; state: ChatState }>
}
