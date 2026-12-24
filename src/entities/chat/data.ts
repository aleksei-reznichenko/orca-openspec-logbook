import { atom, plugin, read, set } from 'orca'
import type { AgentState, ChatStatus, ChatsAnswer, ForWorkspace } from '../../shared/openspec'
import { chatStatuses } from '../../shared/openspec'
import { sampleChats } from './samples'

/** The chats of a worktree, as the worker found them. */
export type Chats = Extract<ChatsAnswer, { kind: 'chats' }>

/**
 * Reading the focused worktree's chats, while the worktree's changes show: the worker's last answer (null until
 * a read first finishes) and the last read's error message ('' once a read works). It holds only what the panel
 * draws: whether a read runs, or is due, are plain variables (see `chatReads`).
 */
type ChatsData = { answer: ChatsAnswer | null; error: string }
const unread: ChatsData = { answer: null, error: '' }
const chatsData = atom<ChatsData>(unread)

/** Why Orca didn't show the last chat that the person wanted to go to, or '' (see `goToChat`). */
export const goError = atom('')

/**
 * What the reads need to know of the rest of the panel, which this slice can't look up itself: whether the panel
 * is visible, as a hidden one reads nothing, and whether an answer was read for a worktree other than the one
 * the panel follows, as such an answer changes nothing.
 */
export type ChatReadsContext = {
  isVisible: () => boolean
  isForAnotherWorktree: (answer: ForWorkspace) => boolean
}
let context: ChatReadsContext = { isVisible: () => false, isForAnotherWorktree: () => false }

/**
 * The number of the newest read, whose answer alone lands; whether it still runs; and whether another is due: one
 * asked for while a read ran or the panel was hidden. Plain variables, as nothing draws them.
 */
let newestRead = 0
let reading = false
let due = false

/** Whether the marks of the chats that work or need the person are lit now, or else small or out (see `blink`). */
const lit = atom(true)

/** Whether those marks are lit now. */
export function isMarkLit(): boolean {
  return read(lit)
}

/** Drops the read still running, if any: its answer won't land, and no other is due after it. */
function dropRead(): void {
  newestRead += 1
  reading = false
  due = false
}

/**
 * Starts a run of the panel, in the `given` context, with no read running and the marks lit: `setup` calls it
 * first, as a variable outlives a run where the module stays loaded, as in the tests.
 */
export function startChatReads(given: ChatReadsContext): void {
  context = given
  dropRead()
  if (!read(lit)) set(lit, true)
}

/** Forgets the chats read, and drops any read still running, so the footer waits for its next read, as for its first. */
export function forgetChats(): void {
  dropRead()
  if (read(chatsData) !== unread) set(chatsData, unread)
  if (read(goError) !== '') set(goError, '')
}

/** Whether a read of the chats runs, and whether another is due: what the heartbeat goes by (see `setup`). */
export function chatReads(): { reading: boolean; due: boolean } {
  return { reading, due }
}

/** Notes what a read gave, setting nothing when it learned nothing, so the panel isn't drawn again. */
function land(answer: ChatsAnswer & ForWorkspace): void {
  if (context.isForAnotherWorktree(answer)) return
  const held = read(chatsData)
  // As text: an answer lists at most 20 chats, and the worker builds each one alike.
  if (JSON.stringify(answer) !== JSON.stringify(held.answer)) {
    set(chatsData, { answer, error: '' })
    if (read(goError) !== '') set(goError, '')
  } else if (held.error !== '') set(chatsData, { ...held, error: '' })
}

/**
 * Reads the focused worktree's chats through the plugin's worker into the footer (see `shownChats`). One read runs
 * at a time: asked for again meanwhile, however often, it reads once more after the one that runs. Asked for
 * while the panel is hidden, it reads nothing, and is due once the panel shows. A failed read keeps the chats
 * the last one found, and its message shows above them. It never rejects.
 */
export async function readChats(): Promise<void> {
  if (reading || !context.isVisible()) {
    due = true
    return
  }
  const number = ++newestRead
  reading = true
  do {
    due = false
    try {
      const answer = await plugin.request('openspec.chats')
      if (number !== newestRead) return
      land(answer)
    } catch (error) {
      if (number !== newestRead) return
      const reason = reasonOf(error)
      if (read(chatsData).error !== reason) set(chatsData, { ...read(chatsData), error: reason })
    }
  } while (due && context.isVisible())
  reading = false
}

/** What an error says. */
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Has Orca show the open chat whose terminal is `terminalId`. Where it can't, as for one closed since the last read,
 * the chats are read again, and the reason shows above them until a read finds them changed or the person goes to
 * another. It never rejects.
 */
export async function goToChat(terminalId: string): Promise<void> {
  if (read(goError) !== '') set(goError, '')
  try {
    await plugin.request('openspec.focusChat', { terminalId })
  } catch (error) {
    await readChats()
    set(goError, reasonOf(error))
  }
}

/**
 * Whether what Orca says of a chat's agent, its `state`, is news to the panel: Orca sends it with every tool
 * call, mostly with the state that the footer shows already. It counts as news too while a read runs, which may
 * have looked before the state changed, for a chat the footer doesn't list, and before the first answer. Where the
 * worker found nowhere to read from, it is none: no chat shows there.
 */
export function isChatNews({ sessionId, state }: { sessionId?: string; state: AgentState }): boolean {
  const { answer } = read(chatsData)
  if (reading || answer === null) return true
  if (answer.kind !== 'chats') return false
  return answer.open.find((chat) => chat.id === sessionId)?.status !== chatStatuses[state]
}

/**
 * What the footer shows: the chats the last read that worked found, none before one has, and the last read's error
 * message, '' once a read works. While the sample changes show (`sampleShown`), the sample chats. Null when there
 * is nothing to show: before the first read, with nowhere to read from, and without a chat to list.
 */
export function shownChats(sampleShown: boolean): { chats?: Chats; error: string } | null {
  if (sampleShown) return { chats: sampleChats, error: '' }
  const { answer, error } = read(chatsData)
  if (answer === null) return error === '' ? null : { error }
  if (answer.kind !== 'chats') return null
  if (answer.openCount === 0 && answer.earlierCount === 0 && error === '') return null
  return { chats: answer, error }
}

/**
 * How the open chat on the change keyed `key` is doing, or `undefined` without one. A chat is on one change at most:
 * the one it logged on last, the first of its `changes`. Of several chats on the change, it is the one that needs the
 * person, else one that works, else an idle one: the order in which the answer lists them.
 */
export function statusOn(key: string, sampleShown: boolean): ChatStatus | undefined {
  return shownChats(sampleShown)?.chats?.open.find(({ changes }) => changes[0] === key)?.status
}

/**
 * Has the marks of the chats that need the person blink, and those of the working ones shrink and grow: lit, not and
 * lit again from one call to the next, as Orca animates none itself. The panel's heartbeat calls it each second while
 * the footer can show. Each step draws the panel, so without such a chat it sets nothing, but for leaving the marks
 * lit, as the next one starts.
 */
export function blink(sampleShown: boolean): void {
  const chats = shownChats(sampleShown)?.chats
  const moves = chats !== undefined && (chats.needYou > 0 || chats.open.some(({ status }) => status === 'working'))
  if (moves || !read(lit)) set(lit, !read(lit))
}

/**
 * How many rows the footer draws with all of it open, its earlier chats too: its chats, their changes, and the
 * lines that count those left out. Null when it shows none (see `shownChats`). For a list that has to fit in what
 * Orca accepts beside it.
 */
export function footerRowCounts(sampleShown: boolean): { chats: number; changes: number; lines: number } | null {
  const shown = shownChats(sampleShown)
  if (!shown) return null
  if (!shown.chats) return { chats: 0, changes: 0, lines: 0 }
  const { open, openCount, earlier, earlierCount } = shown.chats
  const listed = [...open, ...earlier]
  return {
    chats: listed.length,
    changes: listed.reduce((sum, chat) => sum + chat.changes.length, 0),
    lines:
      listed.filter((chat) => chat.moreChanges > 0).length
      + (openCount > open.length ? 1 : 0)
      + (earlierCount > earlier.length ? 1 : 0),
  }
}
