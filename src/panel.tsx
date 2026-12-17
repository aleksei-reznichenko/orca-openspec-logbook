import { Box, Callout, IconButton, List, ListItem, Row, Spinner, Text, atom, on, plugin, read, set } from 'orca'
import type { OrcaNode, PanelContext } from 'orca'
import type { Change } from './changes'
import { gallery } from './gallery'
import { changeList, changeListState, changesToggle } from './change-list'
import { changePageArtifacts, changePageContent, changePageTitle } from './change-page'
import { listRowTable, listRowTableState } from './list-row-table'
import { listRowTree, listRowTreeState } from './list-row-tree'
import type { ListRowTreeItem } from './list-row-tree'
import type { ChangesAnswer } from './protocol'
import { refresh, refreshing } from './refresh'
import { sampleChanges } from './sample-changes'

/** What Refresh loads while the sample changes show: nothing, as they never change. */
const loadNothing = () => Promise.resolve()

type View = 'changes' | 'archive' | 'specs'

const views: { id: View; label: string }[] = [
  { id: 'changes', label: 'Changes' },
  { id: 'archive', label: 'Archive' },
  { id: 'specs', label: 'Specs' }
]

const selectedView = atom<View>('changes')

/**
 * The name of the change whose page shows in place of the views, or '' while none does. The page
 * looks the change up by name on every render, so a reload updates it, and a change a reload no
 * longer finds shows as gone rather than as it was.
 */
const openChange = atom('')

/**
 * The name of the workspace focused in Orca, as Orca's sidebar names it, or '' while none is
 * focused. `setup` keeps it current.
 */
const worktreeName = atom('')

/** Which changes the Changes view shows: the sample changes, or the focused worktree's. */
type DataSource = 'sample' | 'worktree'

/**
 * The person's choice on the header's data switch, kept across panel runs and Orca restarts, so the
 * panel opens on the changes chosen last: the sample changes until the switch is first pressed.
 */
const dataSource = atom<DataSource>('dataSource', 'sample', { persist: 'plugin' })

/**
 * What the views show: active and archived changes, and specs. Changes holds the sample changes,
 * or the focused worktree's while those show, as the last read found them; the other views stay
 * empty for now.
 */
export const panelData = atom<{
  changes: readonly Change[]
  archive: readonly Change[]
  specs: readonly ListRowTreeItem[]
}>({ changes: sampleChanges, archive: [], specs: [] })

/**
 * Reading the focused worktree's changes, while they show: the worker's last answer (null until a
 * read first finishes), whether a read is running, the last read's error message ('' once a read
 * works), and how many reads have finished, which the heartbeat counts from. The changes themselves
 * go into `panelData`.
 */
type WorktreeData = { answer: ChangesAnswer | null; reading: boolean; error: string; finished: number }
const worktreeData = atom<WorktreeData>({ answer: null, reading: false, error: '', finished: 0 })

/** The number of the newest read: a read's answer lands only while its number is the newest. */
let newestRead = 0

/**
 * Reads the focused worktree's changes through the plugin's worker (src/worker.ts) into
 * `worktreeData` and `panelData`. Each read is numbered, and its answer lands only while it is the
 * newest, so a read begun for a worktree no longer focused, or before a switch to the sample
 * changes, is dropped. A failed read keeps the changes the last read found, and its message shows
 * above them. It never rejects.
 */
async function readWorktree(): Promise<void> {
  const number = ++newestRead
  set(worktreeData, { ...read(worktreeData), reading: true })
  let answer: ChangesAnswer
  try {
    answer = await plugin.request('openspec.changes')
  } catch (error) {
    if (number !== newestRead) return
    const message = error instanceof Error ? error.message : String(error)
    const data = read(worktreeData)
    set(worktreeData, { ...data, reading: false, error: message, finished: data.finished + 1 })
    return
  }
  if (number !== newestRead) return
  set(panelData, { ...read(panelData), changes: answer.kind === 'changes' ? answer.changes : [] })
  set(worktreeData, { answer, reading: false, error: '', finished: read(worktreeData).finished + 1 })
}

/**
 * Forgets what reading the worktree's changes found and drops any read still running, so the
 * Changes view waits for the next read, as on its first.
 */
function forgetWorktree(): void {
  newestRead += 1
  set(worktreeData, { answer: null, reading: false, error: '', finished: read(worktreeData).finished })
  set(panelData, { ...read(panelData), changes: [] })
}

/**
 * Follows the workspace focused in Orca, which needs the manifest's `workspace:read` capability:
 * Orca sends a new subscriber the current context first, then a new one each time another workspace
 * is focused or its terminals change. A workspace without a name of its own shows its branch.
 *
 * While the worktree's changes show, it reads them when the panel opens, and again, closing a
 * change's page first, when Orca focuses another worktree. Between those, a heartbeat each second
 * keeps them current: it reads them five heartbeats after the last read finished, and on the first
 * heartbeat after the panel was hidden. It reads nothing while the panel is hidden, while a read
 * runs, or while the sample changes show.
 */
export function setup(ctx: PanelContext): void {
  // A read an earlier run of the panel left running is dropped.
  newestRead += 1
  // Whether a read was due while the panel was hidden, or the panel was hidden at a heartbeat: the
  // next heartbeat that finds it visible reads.
  let missed = false
  const readWhenVisible = () => {
    if (read(ctx.visible)) void readWorktree()
    else missed = true
  }

  // The focused worktree, by id, branch and name: undefined until the first context arrives, which
  // names the worktree the panel opened on, already read below.
  let focused: string | undefined
  ctx.subscriptions.push(
    on('workspace.changed', ({ context }) => {
      set(worktreeName, context ? context.displayName || context.branch : '')
      const identity = context ? [context.workspaceId ?? '', context.branch, context.displayName].join('\n') : ''
      const first = focused === undefined
      // The same worktree, whose terminals opened, closed or were renamed.
      if (identity === focused) return
      focused = identity
      if (first || read(dataSource) !== 'worktree') return
      set(openChange, '')
      forgetWorktree()
      readWhenVisible()
    })
  )
  if (read(dataSource) === 'worktree') {
    forgetWorktree()
    readWhenVisible()
  }

  // Heartbeats since the last read finished, counted rather than timed, and that read's count.
  let beats = 0
  let lastFinished = read(worktreeData).finished
  const beat = () => {
    if (read(dataSource) !== 'worktree') return
    if (!read(ctx.visible)) {
      missed = true
      return
    }
    const data = read(worktreeData)
    if (data.reading) return
    if (data.finished !== lastFinished) {
      lastFinished = data.finished
      beats = 0
    }
    beats += 1
    if (missed || beats >= 5) {
      missed = false
      beats = 0
      void readWorktree()
    }
  }
  const heartbeat = setInterval(beat, 1000)
  // Under Node, as in the tests, the heartbeat alone mustn't keep the process running: a test that
  // fails before unmounting the panel would never end. Elsewhere the timer is a number.
  ;(heartbeat as unknown as { unref?: () => void }).unref?.()
  ctx.subscriptions.push({ dispose: () => clearInterval(heartbeat) })
}

const changesList = changeListState()
const archiveTable = listRowTableState()
const specsTree = listRowTreeState()

/** Whether the pane shows the component gallery in place of the views. */
const showGallery = atom(false)

/**
 * The data switch's press: shows the other changes, closing a change's page. Toward the worktree's
 * changes, it reads them at once; toward the sample changes, it puts those back and drops any read
 * still running.
 */
function switchData(): void {
  set(openChange, '')
  forgetWorktree()
  if (read(dataSource) === 'worktree') {
    set(dataSource, 'sample')
    set(panelData, { ...read(panelData), changes: sampleChanges })
  } else {
    set(dataSource, 'worktree')
    void readWorktree()
  }
}

/**
 * The Changes view's empty state while the worktree's changes show, for each answer: why there is
 * nothing to read, or else what the view will list.
 */
const emptyReasons: Record<ChangesAnswer['kind'], string> = {
  changes: 'Active changes will show up here.',
  'no-worktree': 'Open a worktree to see its changes.',
  'no-openspec': 'This worktree has no openspec folder.',
  remote: "Changes in remote worktrees can't be read yet."
}

/**
 * The Changes view's content: the list of changes, or, while the worktree's changes show and no read
 * has finished yet, a spinner labeled "Reading changes" in its place. When the last read failed, a
 * warning titled "Couldn't read changes" gives the reason above the changes the last read that
 * worked found, or alone when none has.
 */
function changesContent(): OrcaNode {
  const list = (empty: string) =>
    changeList({
      id: 'changes',
      changes: read(panelData).changes,
      state: changesList,
      empty,
      onOpen: (name) => set(openChange, name)
    })
  if (read(dataSource) === 'sample') return list('Active changes will show up here.')
  const { answer, error } = read(worktreeData)
  if (answer === null && error === '') {
    return (
      <Box key="changes-reading" align="center" paddingY="md">
        <Spinner label="Reading changes" />
      </Box>
    )
  }
  if (error === '') return list(emptyReasons[answer?.kind ?? 'changes'])
  return (
    <Box key="changes-failed" gap="sm">
      {[
        <Callout key="changes-error" tone="warning" icon="warning" title="Couldn't read changes">
          <Text size="xs">{error}</Text>
        </Callout>,
        ...(answer ? [list(emptyReasons[answer.kind])] : [])
      ]}
    </Box>
  )
}

/** The selected view's content: a list or table of changes, or the tree of specs (capabilities can nest). */
function viewContent(view: View): OrcaNode {
  const data = read(panelData)
  switch (view) {
    case 'changes':
      return changesContent()
    case 'archive':
      return listRowTable({
        id: 'archive-table',
        rows: data.archive,
        state: archiveTable,
        empty: 'Archived changes will show up here.'
      })
    case 'specs':
      return listRowTree({ id: 'specs-tree', items: data.specs, state: specsTree, empty: 'Specs will show up here.' })
  }
}

export default function Panel() {
  const current = read(selectedView)
  const galleryShown = read(showGallery)
  const openName = read(openChange)
  // A change's page shows while one is open, unless the gallery is drawn over it.
  const pageShown = openName !== '' && !galleryShown
  const worktree = read(worktreeName)
  const sampleShown = read(dataSource) === 'sample'
  // The page the pane shows, named in the header: "Changes" on a change's page, the view the page
  // came from; on the main layout, "Sample" while the sample changes show, and otherwise "Worktree"
  // while Orca names the focused worktree; none under the component gallery, or while the
  // worktree's changes show and no worktree is named.
  const section = pageShown
    ? 'Changes'
    : galleryShown
      ? ''
      : sampleShown
        ? 'Sample'
        : worktree !== ''
          ? 'Worktree'
          : ''
  const header = (
    <Row key="header" justify="between">
      {/* The title and the buttons keep their size when the row runs short of room. */}
      {/* The title goes on with a muted "·" and the page shown, in the regular weight, 4px
          apart; with no page to name, it reads "OpenSpec" alone. */}
      <Box key="title" direction="row" align="center" gap="sm" shrink={false}>
        <Text size="xs" weight="semibold">
          OpenSpec
        </Text>
        {section ? (
          <Text key="title-dot" size="xs" muted>
            ·
          </Text>
        ) : null}
        {section ? (
          <Text key="title-view" size="xs" muted>
            {section}
          </Text>
        ) : null}
      </Box>
      <Box key="header-buttons" direction="row" align="center" gap="none" shrink={false}>
        {/* Switches the pane to the component gallery and back; filled while the gallery shows. */}
        <IconButton
          key="gallery-switch"
          icon="package"
          size="xs"
          variant={galleryShown ? 'solid' : 'ghost'}
          label={galleryShown ? 'Hide component gallery' : 'Show component gallery'}
          onPress={() => set(showGallery, !galleryShown)}
        />
        {/* Switches the Changes view between the sample changes and the focused worktree's, which
            the plugin's worker reads; filled while the worktree's changes show. */}
        <IconButton
          key="data-switch"
          icon="database"
          size="xs"
          variant={sampleShown ? 'ghost' : 'solid'}
          label={sampleShown ? "Show this worktree's changes" : 'Show sample changes'}
          onPress={switchData}
        />
        {/* A fixed 24x24 slot, the Refresh button's size, so the row doesn't shift when the
            spinner takes the button's place. Refresh reads the worktree's changes again while
            they show. */}
        <Box key="refresh-slot" width={24} height={24} align="center" justify="center" shrink={false}>
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton
              icon="refresh"
              size="xs"
              label="Refresh"
              onPress={() => refresh(sampleShown ? loadNothing : readWorktree)}
            />
          )}
        </Box>
      </Box>
    </Row>
  )
  // A press on a view: shows it, leaving the gallery if it is open. The views row only shows over a
  // change's page while the gallery hides the page, so the press closes the page too, landing on the
  // view rather than back on the page.
  const show = (view: View) => {
    set(selectedView, view)
    set(showGallery, false)
    set(openChange, '')
  }
  // The views under the title, as pressable list rows: the shown view's row is filled and the
  // others' labels are muted. Together they fill the pane's width, each taking an equal share
  // (`grow` from a zero width) and truncating its label when the share is too narrow.
  const topViews = (
    <Box key="top-views" direction="row" align="center" gap="xs" minWidth={0}>
      {views.map((view) => {
        const shown = !galleryShown && view.id === current
        return (
          <Box key={`top-view-slot-${view.id}`} grow width={0}>
            <List label={view.label}>
              <ListItem key={`top-view-${view.id}`} current={shown} onPress={() => show(view.id)}>
                {/* 12px of content, the label's font size, makes the row 24px, as tall as the
                    header's icon buttons. The label keeps its 16px line in a box that can't
                    shrink, centred so it overflows the 12px evenly; a truncating label left to
                    itself would shrink to 12px and lose the bottom of its letters. That box is
                    centred across the row too, as wide as the label but never wider than the
                    row, so a long label still truncates. */}
                <Box height={12} justify="center" align="center" minWidth={0}>
                  <Box height={16} shrink={false} justify="center" minWidth={0} maxWidth="100%">
                    <Text size="xs" weight="medium" muted={!shown} truncate>
                      {view.label}
                    </Text>
                  </Box>
                </Box>
              </ListItem>
            </List>
          </Box>
        )
      })}
    </Box>
  )

  // The root fills Orca's panel container exactly, so only the body scrolls and the header and
  // the views under it stay in place.
  if (galleryShown) {
    return (
      <Box direction="column" height="100%" gap="sm">
        {header}
        {topViews}
        <Box key="gallery-body" grow scroll="y">
          {gallery()}
        </Box>
      </Box>
    )
  }
  // The main layout and a change's page share one order, each row 4px from the next: the header,
  // naming the page; the title; the switchers, pressable list rows (the views, or the change's
  // artifacts); then the content, in a body of its own that alone scrolls, opening at the top.
  // In the Changes view and on a change's page, the body starts with the top progress line, which
  // has no padding: so it sits 4px under the switchers and right on the row under it, as a change's
  // line in the list sits 4px under its artifacts and right on its first group.
  // A change's page: its title row with the change's name, then its artifacts, pinned, while the
  // change is listed and has artifacts; the body starts with its progress line.
  if (pageShown) {
    const change = read(panelData).changes.find((item) => item.name === openName)
    const title = changePageTitle({
      id: 'change-page',
      name: openName,
      change,
      state: changesList,
      onBack: () => set(openChange, '')
    })
    const body = (
      <Box key="change-page-body" grow scroll="y">
        {changePageContent({ id: 'change-page', change, state: changesList })}
      </Box>
    )
    // One array of children, so the rows that only show at times leave no empty slot behind.
    return (
      <Box direction="column" height="100%" gap="sm">
        {[
          header,
          title,
          ...(change && change.artifacts.length > 0
            ? [changePageArtifacts({ id: 'change-page', change, state: changesList })]
            : []),
          body
        ]}
      </Box>
    )
  }
  // The main layout: its title, "Sample changes" while the sample changes show, and otherwise the
  // focused worktree's name, as a change's page shows the change's name: 16px text from the left
  // edge, shortened with an ellipsis when it is too long. In the Changes view, 4px on and at its
  // right end, a button that expands or collapses the changes' details (see `changesToggle`), as the
  // page's expands or collapses the change's groups. Then the views. While the worktree's changes
  // show and no worktree is named, the views come right under the header.
  const toggle =
    current === 'changes'
      ? changesToggle({ id: 'changes', changes: read(panelData).changes, state: changesList })
      : null
  const titleText = sampleShown ? 'Sample changes' : worktree
  // Keyed `worktree-title` in both cases: the sample changes' title takes the worktree name's place.
  const worktreeTitle =
    titleText === ''
      ? []
      : [
          <Box key="worktree-title" direction="row" align="center" gap="sm">
            <Box grow width={0}>
              <Text size="md" truncate>
                {titleText}
              </Text>
            </Box>
            {toggle}
          </Box>
        ]
  const body = (
    <Box key="body" grow scroll="y">
      {viewContent(current)}
    </Box>
  )
  return (
    <Box direction="column" height="100%" gap="sm">
      {[header, ...worktreeTitle, topViews, body]}
    </Box>
  )
}
