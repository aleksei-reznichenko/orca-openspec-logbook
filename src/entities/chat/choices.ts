import { atom, read, set } from 'orca'

/**
 * What the person chose for the Sessions footer: whether what is under its heading shows, whether its earlier chats
 * do then, and the ids of the chats whose changes they hid, the last one hidden last.
 */
export type FooterChoice = {
  open: boolean
  earlier: boolean
  closedChats?: readonly string[]
}

/** How many hidden chats are remembered: far more than the footer lists, and few enough to keep. */
const closedLimit = 50

/**
 * The person's choices for the footer, one for the whole panel, every worktree and the sample chats, kept across
 * panel runs and Orca restarts. The footer starts expanded, its earlier chats hidden, and each chat with its
 * changes.
 */
export const footerChoice = atom<FooterChoice>(
  'sessions',
  { open: true, earlier: false },
  { persist: 'plugin', version: 1 }
)

/** Hides all that is under the footer's heading, or shows it again, the earlier chats as they were. */
export function toggleFooter(): void {
  const choice = read(footerChoice)
  set(footerChoice, { ...choice, open: !choice.open })
}

/** Shows the footer's earlier chats, or hides them again. */
export function toggleEarlier(): void {
  const choice = read(footerChoice)
  set(footerChoice, { ...choice, earlier: !choice.earlier })
}

/** Whether the changes of the chat `id` show under it, when the chat does. */
export function isChatOpen(id: string): boolean {
  return !read(footerChoice).closedChats?.includes(id)
}

/** Hides the changes of the chat `id`, or shows them again. */
export function toggleChat(id: string): void {
  const choice = read(footerChoice)
  const others = (choice.closedChats ?? []).filter((closed) => closed !== id)
  set(footerChoice, {
    ...choice,
    closedChats: isChatOpen(id) ? [...others, id].slice(-closedLimit) : others,
  })
}
