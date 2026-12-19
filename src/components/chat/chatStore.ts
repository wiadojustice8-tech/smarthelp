/**
 * The conversation: messages are kept in memory and saved on this device (localStorage)
 * so they're still there after a refresh. Buttons that *do* something (like Undo) only work
 * in the conversation where they appeared.
 */
import { useSyncExternalStore } from 'react'
import { getChatEngine } from '../../chat/aiEngine'
import type { BotReply, ChatContext, ChatState, ReplyButton } from '../../chat/types'

export interface ChatMessage extends BotReply {
  id: number
  role: 'user' | 'bot'
  at: number
}

const KEY = 'smarthelp.chat'
const MAX = 60

function load(): ChatMessage[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as ChatMessage[]).slice(-MAX)
  } catch {
    return []
  }
}

let messages: ChatMessage[] = load()
let state: ChatState = {}
let typing = false
let nextId = Math.max(0, ...messages.map((m) => m.id)) + 1
const listeners = new Set<() => void>()

function save() {
  // Action buttons can't be saved (they're code), so they're dropped from the stored copy.
  const storable = messages.slice(-MAX).map((m) => ({ ...m, buttons: m.buttons?.filter((b) => b.kind !== 'action') }))
  try {
    localStorage.setItem(KEY, JSON.stringify(storable))
  } catch {
    /* storage full or blocked – the chat still works */
  }
}

function emit() {
  snapshot = { messages, typing }
  listeners.forEach((l) => l())
}
let snapshot = { messages, typing }

function push(m: Omit<ChatMessage, 'id' | 'at'>) {
  messages = [...messages, { ...m, id: nextId++, at: Date.now() }].slice(-MAX)
  save()
  emit()
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

async function withTyping(fn: () => Promise<BotReply | void>) {
  typing = true
  emit()
  try {
    const [reply] = await Promise.all([fn(), pause(reducedMotion() ? 0 : 350)])
    if (reply) push({ role: 'bot', ...reply })
  } catch (e) {
    console.error(e)
    push({ role: 'bot', text: 'Sorry, something went wrong there. Please try again.' })
  } finally {
    typing = false
    emit()
  }
}

export async function sendMessage(text: string, ctx: ChatContext) {
  const clean = text.trim()
  if (!clean) return
  push({ role: 'user', text: clean })
  await withTyping(async () => {
    const res = await getChatEngine().reply(clean, ctx, state)
    state = res.state
    return res.reply
  })
}

export async function runAction(button: Extract<ReplyButton, { kind: 'action' }>, messageId: number) {
  // An action can only be used once.
  messages = messages.map((m) => (m.id === messageId ? { ...m, buttons: m.buttons?.filter((b) => b !== button) } : m))
  emit()
  await withTyping(button.run)
}

/** Shows a welcome message when the chat is empty. */
export function greetIfEmpty(ctx: ChatContext) {
  if (messages.length || typing) return
  void withTyping(async () => (await getChatEngine().reply('hello', ctx, {})).reply)
}

export function clearChat() {
  messages = []
  state = {}
  save()
  emit()
}

export function useChat() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => snapshot,
  )
}
