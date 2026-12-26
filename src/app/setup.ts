import type { PanelContext } from 'orca'
import { atom, on, read, set } from 'orca'
import {
  archiveListState,
  archiveReadRunning,
  dataSource,
  dropReads,
  focusedWorktree,
  forgetWorktree,
  isForAnotherWorktree,
  isUnread,
  localDate,
  noteSamplesLoaded,
  placeOpenPage,
  readArchived,
  readOpenPage,
  readWorktree,
  refreshDocuments,
  refreshTimes,
  retryDocuments,
  worktreeReads,
} from '../entities/change'
import {
  chatReads,
  forgetChats,
  isChatNews,
  pulse,
  readChats,
  startChatReads,
} from '../entities/chat'
import { checkVersions, dropChecks, isCheckDue } from '../entities/release'
import {
  forgetNote,
  noteReads,
  readNote,
  startNoteReads,
} from '../entities/workspace'
import { learnMode } from './dev-tools'
import {
  placeTab,
  readShown,
  resumeAbout,
  showAbout,
  showGallery,
  showsArchive,
  showsTabs,
} from './navigation'

/**
 * The name of the workspace focused in Orca, as Orca's sidebar names it, or '' while none is
 * focused. `setup` keeps it current.
 */
export const worktreeName = atom('')

/**
 * The local day and the time zone, as `YYYY-MM-DD Zone/Name` (see `localToday`): `setup` sets it as the
 * panel opens, and its heartbeat sets it again once either differs. `Panel()` reads it, so the panel is
 * drawn again when the day or the zone changes, where nothing else would draw it: a read that finds
 * nothing new draws nothing. The pages work out from the clock, as they draw, a change's rough span, such
 * as "~3d", and whether a date needs its year, and from the zone an archive time's day and hour, and the
 * day a change with every task checked ends on (see `changeTimeText`, `archiveDate` and
 * `archivedDayText`).
 */
export const today = atom('')

/**
 * The local day and the time zone's name (see `today`). The name, not the offset: two zones with the
 * same offset today may have had different ones on the days the panel draws.
 */
function localToday(): string {
  return `${localDate(new Date())} ${Intl.DateTimeFormat().resolvedOptions().timeZone}`
}

/**
 * Follows the workspace focused in Orca, which needs the manifest's `workspace:read` capability:
 * Orca sends a new subscriber the current context first, then a new one each time another workspace
 * is focused or its terminals change. A workspace without a name of its own shows its branch. Each
 * newly focused worktree, the first one too, becomes `focusedWorktree`, which says whose choices the
 * panel remembers (see `shownScope`).
 *
 * While the worktree's changes show, it reads them when the panel opens, and again when Orca focuses
 * another worktree, whose own page, if one was left open there, then shows (see `shownPage`). Between those, a heartbeat each second
 * keeps them current: it reads them five heartbeats after the last read finished, and on the first
 * heartbeat after the panel was hidden. It reads nothing while the panel is hidden, while a read
 * runs, or while the sample changes show.
 *
 * While the Archived tab is selected or an archived change's page shows, each of these also reads the
 * archived changes (see `showsArchive`). A heartbeat goes by the active changes' reads alone: while a
 * read of the archive takes longer than those, it reads the active changes as ever and leaves that one
 * to finish.
 *
 * Each of these reads the worktree's chats too, for the Sessions footer, unless a read of them runs. They are
 * read once more, at once, when Orca says that the agent of one has a new status (`agent.status.changed`, which
 * needs `agent:read` and comes for every worktree): for the focused worktree, or one the event doesn't name, and
 * only when that status is news to the footer (see `isChatNews`). One that comes while the panel is hidden has
 * the first heartbeat after it read them.
 *
 * The workspace's note, which Orca tells of no change to, is read with the changes as the panel opens and as Orca
 * focuses another worktree, but only while it can show: in a visible panel, while the tabs do (see `showsTabs`). The
 * heartbeats read it by a count of their own, five after its last read finished, however long that took, and at once
 * where they find that it can show after one that found it can't, as after a change's page, or that a read asked for
 * while it couldn't is due.
 *
 * It also asks the worker whether the header draws its developer tools, while `pnpm run dev` runs
 * (see `learnMode`): when the panel opens, and every five heartbeats while it is visible, so they come
 * and go with that command while the panel shows. The answer names the plugin's version too, by which a panel
 * that an update of the plugin opened anew shows the About page again (see `resumeAbout`).
 *
 * Once a day, the first heartbeat that finds the panel visible checks for a new release (see `isCheckDue` and
 * `checkVersions`). While the About page shows, Orca focusing another worktree checks too, as the timing hook
 * may be installed for one project alone. Neither checks while the panel is hidden: a check that falls due
 * then waits for the first heartbeat after it.
 *
 * Each heartbeat while the panel is visible also reads the time of each change whose Spent view shows
 * and was never read, or whose busy time a read of the changes found changed (see `refreshTimes`), and the
 * documents whose views do, by the change's last-modified time (see `refreshDocuments`).
 *
 * While a chat in the footer needs the person, each heartbeat has its mark pulse, over the sample changes too (see
 * `pulse`).
 *
 * It keeps the local day and the time zone too (see `today`): as the panel opens, and on the heartbeat
 * that finds either changed.
 */
export function setup(ctx: PanelContext): void {
  // The reads and the check an earlier run of the panel left running.
  dropReads()
  startChatReads({ isVisible: () => read(ctx.visible), isForAnotherWorktree })
  const canShowNote = () => read(ctx.visible) && showsTabs()
  startNoteReads({ canShow: canShowNote, isForAnotherWorktree })
  dropChecks()
  set(today, localToday())
  // Whether a check of the versions fell due while the panel was hidden.
  let checkMissed = false
  const checkWhenVisible = () => {
    if (read(ctx.visible)) void checkVersions()
    else checkMissed = true
  }
  // Whether `pnpm run dev` runs: without it, the About page has no developer tools and the worktree's changes
  // show. And which version of the plugin runs: another than before, under the About page, reopens that page.
  const learn = async () => {
    const version = await learnMode()
    if (version !== undefined && resumeAbout(version)) checkWhenVisible()
  }
  void learn()
  // Whether a read was due while the panel was hidden, or the panel was hidden at a heartbeat: the
  // next heartbeat that finds it visible reads.
  let missed = false
  const readWhenVisible = () => {
    if (read(ctx.visible)) void readShown()
    else {
      missed = true
      // Reads nothing yet, but is due from now on, so the first heartbeat that finds it can show reads it.
      void readNote()
    }
  }

  // The focused worktree, by id, branch and name: undefined until the first context arrives, which
  // names the worktree the panel opened on, already read below.
  let focused: string | undefined
  ctx.subscriptions.push(
    on('workspace.changed', ({ context }) => {
      set(worktreeName, context ? context.displayName || context.branch : '')
      const identity = context
        ? [context.workspaceId ?? '', context.branch, context.displayName].join(
            '\n'
          )
        : ''
      const first = focused === undefined
      // The same worktree, whose terminals opened, closed or were renamed.
      if (identity === focused) return
      focused = identity
      const last = read(focusedWorktree)?.id
      set(
        focusedWorktree,
        context
          ? {
              ...(context.workspaceId ? { id: context.workspaceId } : {}),
              branch: context.branch,
            }
          : null
      )
      if (first) {
        placeOpenPage()
        placeTab()
        // The panel opened on the tab chosen last for any changes; the worktree's own may be Archived, or
        // the page left open there an archived change's.
        if (
          read(dataSource) === 'worktree'
          && showsArchive()
          && isUnread(archiveListState())
        ) {
          if (!read(ctx.visible)) missed = true
          else if (!archiveReadRunning()) void readArchived()
        }
        // The active changes may have been read by now, with no page known yet to look for the change of.
        if (read(ctx.visible)) readOpenPage()
      }
      // The hook that the About page shows is the one of the worktree focused.
      if (!first && read(showAbout)) checkWhenVisible()
      if (first || read(dataSource) !== 'worktree') return
      forgetWorktree()
      forgetChats()
      // The same workspace, on another branch or under another name, has the same note.
      if (last === undefined || last !== context?.workspaceId) forgetNote()
      readWhenVisible()
    }),
    on('agent.status.changed', (event) => {
      if (read(dataSource) !== 'worktree') return
      const id = read(focusedWorktree)?.id
      const elsewhere =
        event.workspaceListId !== undefined
        && id !== undefined
        && event.workspaceListId !== id
      if (!elsewhere && isChatNews(event)) void readChats()
    })
  )
  if (read(dataSource) === 'worktree') {
    forgetWorktree()
    forgetChats()
    forgetNote()
    readWhenVisible()
  } else noteSamplesLoaded()

  // Heartbeats since the last read finished, counted rather than timed, and that read's count.
  let beats = 0
  let lastFinished = worktreeReads().finished
  // Heartbeats since the worker was last asked about the developer tools, on the sample changes too.
  let modeBeats = 0
  // The note's own beats, counted in the same way, as its read may take longer than the changes', and whether a
  // heartbeat found that it can't show: the next one that finds it can reads it.
  let noteBeats = 0
  let lastNote = noteReads().finished
  let noteMissed = false
  const beatNote = () => {
    if (!canShowNote()) {
      noteMissed = true
      return
    }
    const { reading, due, finished } = noteReads()
    if (reading) return
    if (finished !== lastNote) {
      lastNote = finished
      noteBeats = 0
    }
    noteBeats += 1
    if (noteMissed || due || noteBeats >= 5) {
      noteMissed = false
      noteBeats = 0
      void readNote()
    }
  }
  const beat = () => {
    // Past midnight, or in another time zone: the one draw the panel needs with nothing new to read.
    const now = localToday()
    if (now !== read(today)) set(today, now)
    if (read(ctx.visible) && ++modeBeats >= 5) {
      modeBeats = 0
      void learn()
    }
    if (read(ctx.visible) && (checkMissed || isCheckDue())) {
      checkMissed = false
      void checkVersions()
    }
    // The footer shows under neither page, and a step of its marks draws the panel.
    if (read(ctx.visible) && !read(showAbout) && !read(showGallery))
      pulse(read(dataSource) === 'sample')
    beatNote()
    if (read(dataSource) !== 'worktree') return
    if (!read(ctx.visible)) {
      missed = true
      return
    }
    refreshTimes()
    refreshDocuments()
    // Asked for while the panel was hidden.
    if (chatReads().due && !chatReads().reading) void readChats()
    // Plain values, not an atom: a read's start and end draw nothing by themselves.
    const reads = worktreeReads()
    if (reads.reading) return
    if (reads.finished !== lastFinished) {
      lastFinished = reads.finished
      beats = 0
      // The next beat reads them, so one that goes on failing is asked for once in each reload.
      retryDocuments()
    }
    beats += 1
    if (missed || beats >= 5) {
      missed = false
      beats = 0
      void readWorktree()
      if (!chatReads().reading) void readChats()
      if (showsArchive() && !archiveReadRunning()) void readArchived()
    }
  }
  const heartbeat = setInterval(beat, 1000)
  // Under Node, as in the tests, the heartbeat alone mustn't keep the process running: a test that
  // fails before unmounting the panel would never end. Elsewhere the timer is a number.
  ;(heartbeat as unknown as { unref?: () => void }).unref?.()
  ctx.subscriptions.push({ dispose: () => clearInterval(heartbeat) })
}
