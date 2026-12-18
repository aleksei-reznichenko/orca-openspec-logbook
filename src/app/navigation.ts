import { atom, derived, read, set } from 'orca'
import {
  dataSource,
  forgetWorktree,
  hasTasksLeft,
  panelData,
  readArchived,
  readWorktree,
  sampleArchivedChanges,
  sampleChanges,
} from '../entities/change'

/**
 * The key (see `changeKey`) of the change whose page shows in place of the list, or '' while none
 * does. The page looks the change up by it on every render, so a reload updates it, and a change a
 * reload no longer finds shows as gone rather than as it was.
 */
export const openChange = atom('')

/** The tabs under the panel's title, in order: the active changes, the archived ones and the specs. */
export type Tab = 'active' | 'archived' | 'specs'
export const tabs: readonly { id: Tab; name: string }[] = [
  { id: 'active', name: 'Active' },
  { id: 'archived', name: 'Archived' },
  { id: 'specs', name: 'Specs' },
]

/**
 * The tab the person chose last, one choice for the sample changes and the worktree's alike, kept as
 * `dataSource` is: the active changes until another is first pressed.
 */
export const shownTab = atom<Tab>('shownTab', 'active', { persist: 'plugin' })

/**
 * The Active tab's three states: "Active" lists every active change, as they are; "Todo" only those with
 * tasks left (see `hasTasksLeft`), and "Done" only those with every task checked (see `isDone`). A
 * change without tasks shows on "Active" alone. In code the first is `all`, as an `active` state of
 * the Active tab would read worse.
 */
export type ActiveView = 'all' | 'todo' | 'done'

/** The Active tab's name in each of its states. */
export const activeViewNames: Readonly<Record<ActiveView, string>> = { all: 'Active', todo: 'Todo', done: 'Done' }

/** The Active tab's states in the order that presses on it step through, the last followed by the first. */
const activeViewOrder: readonly ActiveView[] = ['all', 'todo', 'done']

/**
 * The state the person last switched the Active tab to, or null until they do. It lasts for this
 * panel run alone: Orca unloads a hidden panel, so the tab starts on its default each time it shows.
 */
const activeChoice = atom<ActiveView | null>(null)

/**
 * The Active tab's state: the person's choice or, until they make one, "Todo" while any active change
 * has tasks left, and otherwise "Active". The default follows the reads: one that finds the last task
 * checked lists all the changes again, and one that finds a task to do lists only the changes to do.
 */
export const activeView = derived(
  (): ActiveView => read(activeChoice) ?? (read(panelData).changes.some(hasTasksLeft) ? 'todo' : 'all')
)

/** Whether the pane shows the component gallery in place of the list or a change's page. */
export const showGallery = atom(false)

/**
 * Reads the focused worktree's changes: its archived ones while the Archived tab shows, and its
 * active ones whichever tab does, so a press on Active shows them at once, as they are now. It ends
 * once both reads have.
 */
export async function readShown(): Promise<void> {
  await Promise.all([readWorktree(), ...(read(shownTab) === 'archived' ? [readArchived()] : [])])
}

/**
 * Shows the tab `tab` in place of the last, for a tab's press (see `pressTab`) and for the button in a
 * list's empty state. A worktree's archived changes are read at once, while those the last read
 * found, if any, show. The tab that shows already stays as it is.
 */
export function showTab(tab: Tab): void {
  if (tab === read(shownTab)) return
  set(shownTab, tab)
  if (tab === 'archived' && read(dataSource) === 'worktree') void readArchived()
}

/**
 * A tab's press: shows that tab in place of the last (see `showTab`). A press on the Active tab while
 * it shows steps the tab to its next state instead: from "Active" to "Todo", from "Todo" to "Done", and
 * from "Done" back to "Active" (see `activeView`).
 */
export function pressTab(tab: Tab): void {
  if (tab === 'active' && read(shownTab) === 'active') {
    const at = activeViewOrder.indexOf(read(activeView))
    set(activeChoice, activeViewOrder[(at + 1) % activeViewOrder.length])
  } else {
    showTab(tab)
  }
}

/** The "Active changes" button in the empty state of the Todo or the Done list: moves the tab to "Active". */
export function showAllActive(): void {
  set(activeChoice, 'all')
}

/** Opens the page of the change keyed `key` (see `changeKey`) in place of the list. */
export function open(key: string): void {
  set(openChange, key)
}

/** The back button on a change's page: shows the list again. */
export function back(): void {
  set(openChange, '')
}

/**
 * The data switch's press: shows the other changes, closing a change's page. Toward the worktree's
 * changes, it reads them at once; toward the sample changes, it puts those back and drops any read
 * still running.
 */
export function switchData(): void {
  set(openChange, '')
  forgetWorktree()
  if (read(dataSource) === 'worktree') {
    set(dataSource, 'sample')
    set(panelData, { changes: sampleChanges, archive: sampleArchivedChanges })
  } else {
    set(dataSource, 'worktree')
    void readShown()
  }
}
