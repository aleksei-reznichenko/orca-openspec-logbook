import { atom, derived, read, set } from 'orca'
import {
  dataSource,
  forgetWorktree,
  hasTasksLeft,
  noteSamplesLoaded,
  panelData,
  readArchived,
  readChangeKey,
  readOpenPage,
  readWorktree,
  refreshDocuments,
  refreshTimes,
  rememberTab,
  sampleArchivedChanges,
  sampleChanges,
  shownMemory,
  shownPage,
  shownScope,
  showPage,
  staleDocuments,
  staleTimes,
} from '../entities/change'
import { forgetChats, readChats } from '../entities/chat'
import { checkVersions, outcomes, pluginVersion } from '../entities/release'
import { forgetNote, readNote } from '../entities/workspace'
import { waitUpTo } from '../shared/lib'

/**
 * The key (see `changeKey`) of the change whose page shows in place of the list, or '' while none
 * does. The page looks the change up by it on every render, so a reload updates it, and a change a
 * reload no longer finds shows as gone rather than as it was. Each set of changes keeps its own,
 * across panel runs, Orca restarts, focus changes and data switches (see `shownPage`).
 */
export const openChange = shownPage

/** The tabs under the panel's title, in order: the active changes, the archived ones and the specs. */
export type Tab = 'active' | 'archived' | 'specs'
export const tabs: readonly { id: Tab; name: string }[] = [
  { id: 'active', name: 'Active' },
  { id: 'archived', name: 'Archived' },
  { id: 'specs', name: 'Specs' },
]

const isTab = (id: string | undefined): id is Tab =>
  tabs.some((tab) => tab.id === id)

/**
 * The tab the person chose last for any changes, kept across panel runs and Orca restarts: the tab that
 * shows while the changes that show aren't known yet (see `shownTab`). Its key is the one the single
 * choice for all changes was kept under, which it carries on.
 */
const lastTab = atom<Tab>('shownTab', 'active', { persist: 'plugin' })

/**
 * A tab pressed in this panel run before the changes that show were known, for the first context to
 * remember for the worktree it names (see `placeTab`), or null.
 */
const tabBeforeScope = atom<Tab | null>(null)

/**
 * The tab that shows: the one the person chose last for the changes that show (the sample changes, or
 * the focused worktree's), and the active changes for changes they never chose one for. Until the
 * changes that show are known, before Orca's first context names the worktree, the one chosen last for
 * any (`lastTab`), so the panel opens on it, and its first read reads the archive when it is Archived.
 */
export const shownTab = derived((): Tab => {
  if (read(shownScope) === '') return read(lastTab)
  const { tab } = read(shownMemory)
  return isTab(tab) ? tab : 'active'
})

/**
 * Remembers a tab pressed before any worktree was known for the worktree now known, unless the person
 * chose one there already, so the first context, which names the worktree the panel opened on, doesn't
 * move the tab away from it.
 */
export function placeTab(): void {
  const tab = read(tabBeforeScope)
  set(tabBeforeScope, null)
  if (
    tab !== null
    && read(shownScope) !== ''
    && read(shownMemory).tab === undefined
  )
    rememberTab(tab)
}

/**
 * The Active tab's three states: "Active" lists every active change, as they are; "Todo" only those with
 * tasks left (see `hasTasksLeft`), and "Done" only those with every task checked (see `isDone`). A
 * change without tasks shows on "Active" alone. In code the first is `all`, as an `active` state of
 * the Active tab would read worse.
 */
export type ActiveView = 'all' | 'todo' | 'done'

/** The Active tab's name in each of its states. */
export const activeViewNames: Readonly<Record<ActiveView, string>> = {
  all: 'Active',
  todo: 'Todo',
  done: 'Done',
}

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
  (): ActiveView =>
    read(activeChoice)
    ?? (read(panelData).changes.some(hasTasksLeft) ? 'todo' : 'all')
)

/** Whether the pane shows the component gallery in place of the list, a change's page or the About page. */
export const showGallery = atom(false)

/**
 * Whether the pane shows the About page in place of the list, a change's page or the gallery. It lasts for
 * this panel run alone, as the gallery does, so a panel shown again opens on what was under the page; but
 * see `resumeAbout`. It has a key, by which Orca keeps it through a save under `pnpm run dev`.
 */
export const showAbout = atom('showAbout', false)

/**
 * The version of the plugin that ran as the About page opened, while the page shows, or ''. It is kept across
 * panel runs, for the one that an update of the plugin starts under the open page (see `resumeAbout`). It is
 * noted as the page opens, not as the update starts, since Orca writes such a note a moment after it changes,
 * and the update may end the run before that.
 */
const aboutVersion = atom('aboutVersion', '', { persist: 'plugin' })

/** Shows the About page, in place of the gallery too, with nothing said yet of what was pressed on it before. */
function openAbout(): void {
  set(showGallery, false)
  set(showAbout, true)
  set(aboutVersion, read(pluginVersion))
  set(outcomes, {})
}

/** Leaves the About page, for what was under it. */
function closeAbout(): void {
  set(showAbout, false)
  set(aboutVersion, '')
}

/** The (i) button's press: shows the About page, which checks for a new release, or leaves it. */
export function switchAbout(): void {
  if (read(showAbout)) closeAbout()
  else {
    openAbout()
    void checkVersions()
  }
}

/**
 * What the About page needs once the worker has said that version `version` of the plugin runs. Where another
 * version ran as the page opened (see `aboutVersion`), the plugin was updated under the page, which ended that
 * run of the panel: the page opens again, on the new version. Where the same one did, the panel was only hidden,
 * and the note goes. While the page shows, or with no note, nothing changes.
 *
 * Returns whether it opened the page, whose check is then due.
 */
export function resumeAbout(version: string): boolean {
  const noted = read(aboutVersion)
  if (read(showAbout) || noted === '') return false
  if (noted === version) {
    set(aboutVersion, '')
    return false
  }
  openAbout()
  return true
}

/** The gallery switch's press: shows the component gallery in place of the About page, which leads out of it. */
export function openGallery(): void {
  closeAbout()
  set(showGallery, true)
}

/**
 * Whether the archive is read along with the active changes: while the Archived tab is selected, or an archived
 * change's page is open. The page can be open over another tab, where it followed its change into the archive (see
 * `lookForPage` in src/entities/change/data.ts), which leaves the tab as it was.
 */
export function showsArchive(): boolean {
  return (
    read(shownTab) === 'archived' || readChangeKey(read(openChange)).archived
  )
}

/**
 * Whether the tabs show over the worktree's changes, and with them the workspace's note under its name: not over the
 * sample changes, nor while a change's page, the About page or the gallery shows in their place.
 */
export function showsTabs(): boolean {
  return (
    read(dataSource) === 'worktree'
    && !read(showGallery)
    && !read(showAbout)
    && read(openChange) === ''
  )
}

/** How long Refresh waits for the workspace's note, in milliseconds: Orca mostly gives it in under 100. */
const noteWaitMs = 2000

/**
 * Reads the focused worktree's changes: its archived ones while they show (see `showsArchive`), and its
 * active ones whatever does, so a press on Active shows them at once, as they are now, and then
 * the time of each change whose Spent view shows (see `refreshTimes`) and the documents whose views do
 * (see `refreshDocuments`), all of them read again. It also reads the worktree's chats, and the workspace's note
 * while that can show (see `readNote`). None of the others waits for the note, and this doesn't wait for the chats.
 *
 * For `fresh`, the Refresh button's read, the worker reads each of those lists past what it remembers
 * of it (see `readWorktree`): the person's way out, should what it remembers ever be wrong. That read ends once the
 * note has been read too, so the new one shows as the button's spinner goes, but it waits no longer than `noteWaitMs`
 * for it: with Orca busy, the note may take 20 seconds, the read under way and the one after it.
 */
export async function readShown({
  fresh = false,
}: {
  fresh?: boolean
} = {}): Promise<void> {
  staleTimes()
  staleDocuments()
  void readChats()
  const note = readNote()
  const noteWaited = fresh ? waitUpTo(note, noteWaitMs) : undefined
  await Promise.all([
    readWorktree({ fresh }),
    ...(showsArchive() ? [readArchived({ fresh })] : []),
  ])
  refreshTimes()
  refreshDocuments()
  await noteWaited
}

/**
 * Shows the tab `tab` in place of the last, for a tab's press (see `pressTab`) and for the button in a
 * list's empty state. A worktree's archived changes are read at once, while those the last read
 * found, if any, show. The tab that shows already stays as it is.
 */
export function showTab(tab: Tab): void {
  if (tab === read(shownTab)) return
  set(lastTab, tab)
  if (read(shownScope) === '') set(tabBeforeScope, tab)
  else rememberTab(tab)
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

/**
 * Opens the page of the change keyed `key` (see `changeKey`) in place of the list, and reads its list at once where
 * that lacks the change, as it can for one opened from the Sessions footer (see `readOpenPage`).
 */
export function open(key: string): void {
  showPage(key)
  readOpenPage()
}

/**
 * Opens the page of the change keyed `key` from the Sessions footer. For an archived change it shows the Archived
 * tab first, under the page: so the archive is read, stays current, and is what going back shows.
 */
export function openFromFooter(key: string): void {
  if (readChangeKey(key).archived) showTab('archived')
  open(key)
}

/** The back button on a change's page: shows the list again. */
export function back(): void {
  showPage('')
}

/**
 * The data switch's press, on the About page, which stays: under it, shows the other changes, with the page
 * left open for them, if any (see `shownPage`). Toward the worktree's changes, it reads them at once; toward
 * the sample changes, it puts those back and drops any read still running.
 */
export function switchData(): void {
  forgetWorktree()
  forgetChats()
  forgetNote()
  if (read(dataSource) === 'worktree') {
    set(dataSource, 'sample')
    set(panelData, { changes: sampleChanges, archive: sampleArchivedChanges })
    noteSamplesLoaded()
  } else {
    set(dataSource, 'worktree')
    void readShown()
  }
}
