import { atom, read, set } from 'orca'
import {
  dataSource,
  forgetWorktree,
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
 * A tab's press, and that of the button in a list's empty state: shows that tab in place of the last.
 * A worktree's archived changes are read at once, while those the last read found, if any, show. A
 * press on the tab that shows already does nothing.
 */
export function showTab(tab: Tab): void {
  if (tab === read(shownTab)) return
  set(shownTab, tab)
  if (tab === 'archived' && read(dataSource) === 'worktree') void readArchived()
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
