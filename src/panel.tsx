import type { OrcaNode, PanelContext } from 'orca'
import { atom, Box, Callout, EmptyState, IconButton, on, Row, read, Spinner, set, Text } from 'orca'
import { changePageDashboard, changesDashboard } from './dashboard'
import {
  activeListState,
  archiveListState,
  archiveReadRunning,
  changeKey,
  dataSource,
  dropReads,
  forgetWorktree,
  panelData,
  readArchived,
  readWorktree,
  sampleArchivedChanges,
  sampleChanges,
  worktreeData,
} from './entities/change'
import { gallery } from './pages/gallery'
import { refresh, refreshing } from './shared/lib'
import type { ChangesAnswer } from './shared/openspec'
import { tabStrip } from './shared/ui'
import {
  changeList,
  changeListState,
  changePageArtifacts,
  changePageContent,
  changePageTitle,
  changesToggle,
} from './widgets/changes'

/** What Refresh loads while the sample changes show, archived or not: nothing, as they never change. */
const loadNothing = () => Promise.resolve()

/**
 * The key (see `changeKey`) of the change whose page shows in place of the list, or '' while none
 * does. The page looks the change up by it on every render, so a reload updates it, and a change a
 * reload no longer finds shows as gone rather than as it was.
 */
const openChange = atom('')

/**
 * The name of the workspace focused in Orca, as Orca's sidebar names it, or '' while none is
 * focused. `setup` keeps it current.
 */
const worktreeName = atom('')

/** The tabs under the panel's title, in order: the active changes, the archived ones and the specs. */
type Tab = 'active' | 'archived' | 'specs'
const tabs: readonly { id: Tab; name: string }[] = [
  { id: 'active', name: 'Active' },
  { id: 'archived', name: 'Archived' },
  { id: 'specs', name: 'Specs' },
]

/**
 * The tab the person chose last, one choice for the sample changes and the worktree's alike, kept as
 * `dataSource` is: the active changes until another is first pressed.
 */
const shownTab = atom<Tab>('shownTab', 'active', { persist: 'plugin' })

/**
 * Reads the focused worktree's changes: its archived ones while the Archived tab shows, and its
 * active ones whichever tab does, so a press on Active shows them at once, as they are now. It ends
 * once both reads have.
 */
async function readShown(): Promise<void> {
  await Promise.all([readWorktree(), ...(read(shownTab) === 'archived' ? [readArchived()] : [])])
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
 *
 * While the Archived tab shows too, each of these also reads the archived changes. A heartbeat goes
 * by the active changes' reads alone: while a read of the archive takes longer than those, it reads
 * the active changes as ever and leaves that one to finish.
 */
export function setup(ctx: PanelContext): void {
  // The reads an earlier run of the panel left running.
  dropReads()
  // Whether a read was due while the panel was hidden, or the panel was hidden at a heartbeat: the
  // next heartbeat that finds it visible reads.
  let missed = false
  const readWhenVisible = () => {
    if (read(ctx.visible)) void readShown()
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
      if (read(shownTab) === 'archived' && !archiveReadRunning()) void readArchived()
    }
  }
  const heartbeat = setInterval(beat, 1000)
  // Under Node, as in the tests, the heartbeat alone mustn't keep the process running: a test that
  // fails before unmounting the panel would never end. Elsewhere the timer is a number.
  ;(heartbeat as unknown as { unref?: () => void }).unref?.()
  ctx.subscriptions.push({ dispose: () => clearInterval(heartbeat) })
}

const changesList = changeListState()

/** Whether the pane shows the component gallery in place of the list or a change's page. */
const showGallery = atom(false)

/**
 * A tab's press, and that of the button in a list's empty state: shows that tab in place of the last.
 * A worktree's archived changes are read at once, while those the last read found, if any, show. A
 * press on the tab that shows already does nothing.
 */
function showTab(tab: Tab): void {
  if (tab === read(shownTab)) return
  set(shownTab, tab)
  if (tab === 'archived' && read(dataSource) === 'worktree') void readArchived()
}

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
    set(panelData, { changes: sampleChanges, archive: sampleArchivedChanges })
  } else {
    set(dataSource, 'worktree')
    void readShown()
  }
}

/** A list's empty state while there is nowhere to read the worktree's changes from: why. */
const emptyReasons: Record<Exclude<ChangesAnswer['kind'], 'changes'>, string> = {
  'no-worktree': 'Open a worktree to see its changes.',
  'no-openspec': 'This worktree has no openspec folder.',
  remote: "Changes in remote worktrees can't be read yet.",
}

/**
 * The row under the tabs: the dashboard that sums up the shown tab's list (see `changesDashboard`),
 * once a read of that list works. Specs has none, as nothing reads the specs yet. As it comes after
 * the tabs, they stay in place when it comes or goes.
 */
function tabDashboard(tab: Tab): OrcaNode[] {
  if (tab === 'specs') return []
  const { changes, archive } = read(panelData)
  const archived = tab === 'archived'
  const { kind, older } = archived ? archiveListState() : activeListState()
  return kind === 'changes'
    ? [changesDashboard({ id: 'changes', changes: archived ? archive : changes, archived, older })]
    : []
}

/**
 * The content of the Active tab or, with `archived`, of the Archived one: the list of those changes.
 * Until a worktree's are first read (see `activeListState`), a spinner labeled "Reading changes" or
 * "Reading archived changes" takes its place. When the last read failed, a warning
 * titled "Couldn't read changes" or "Couldn't read archived changes" gives the reason above the
 * changes the last read that worked found, or alone when none has. When there is nowhere to read
 * changes from, an empty state that says why takes its place.
 */
function changesContent(archived: boolean): OrcaNode {
  const { changes, archive } = read(panelData)
  const { kind, older, error } = archived ? archiveListState() : activeListState()
  const [reading, failed] = archived
    ? ['Reading archived changes', "Couldn't read archived changes"]
    : ['Reading changes', "Couldn't read changes"]
  if (kind === undefined && error === '') {
    return (
      <Box key="changes-reading" align="center" paddingY="md">
        <Spinner label={reading} />
      </Box>
    )
  }
  const content =
    kind === undefined ? null : kind === 'changes' ? (
      changeList({
        id: 'changes',
        changes: archived ? archive : changes,
        archived,
        older,
        state: changesList,
        onOpen: (key) => set(openChange, key),
        onSwitchArchive: () => showTab(archived ? 'active' : 'archived'),
      })
    ) : (
      <EmptyState key="changes-empty" title="Nothing to show yet" description={emptyReasons[kind]} />
    )
  if (error === '') return content
  return (
    <Box key="changes-failed" gap="sm">
      {[
        <Callout key="changes-error" tone="warning" icon="warning" title={failed}>
          <Text size="xs">{error}</Text>
        </Callout>,
        ...(content ? [content] : []),
      ]}
    </Box>
  )
}

/** The shown tab's content. Specs has a placeholder for now, as nothing reads the specs yet. */
function tabContent(tab: Tab): OrcaNode {
  if (tab !== 'specs') return changesContent(tab === 'archived')
  return (
    <EmptyState key="specs-empty" icon="file-text" title="Nothing to show yet" description="Specs will show up here." />
  )
}

export default function Panel() {
  const galleryShown = read(showGallery)
  const openKey = read(openChange)
  // A change's page shows while one is open, unless the gallery is drawn over it.
  const pageShown = openKey !== '' && !galleryShown
  const worktree = read(worktreeName)
  const sampleShown = read(dataSource) === 'sample'
  // The page the pane shows, named in the header: "Changes" on a change's page, which its back button
  // returns to; on the main layout, "Sample" while the sample changes show, and otherwise "Worktree"
  // while Orca names the focused worktree; none under the component gallery, or while the
  // worktree's changes show and no worktree is named.
  const section = pageShown ? 'Changes' : galleryShown ? '' : sampleShown ? 'Sample' : worktree !== '' ? 'Worktree' : ''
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
        {/* Switches the panel between the sample changes and the focused worktree's, which the
            plugin's worker reads; filled while the worktree's changes show. */}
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
            they show, the archived ones too while the Archived tab does. */}
        <Box key="refresh-slot" width={24} height={24} align="center" justify="center" shrink={false}>
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton
              icon="refresh"
              size="xs"
              label="Refresh"
              onPress={() => refresh(sampleShown ? loadNothing : readShown)}
            />
          )}
        </Box>
      </Box>
    </Row>
  )

  // The root fills Orca's panel container exactly, so only the body scrolls and the rows above it
  // stay in place.
  if (galleryShown) {
    return (
      <Box direction="column" height="100%" gap="sm">
        {header}
        <Box key="gallery-body" grow scroll="y">
          {gallery()}
        </Box>
      </Box>
    )
  }
  // The main layout and a change's page have the same rows, each 8px from the next: the header, naming
  // the page; the title; a strip of tabs, the panel's own or the change's artifacts; a dashboard that
  // ends with a progress line; then the content, in a body of its own that alone scrolls, opening at
  // the top. On the main layout the dashboard comes under the tabs, as each list has its own, and on a
  // change's page above them, as it is the whole change's.
  const { changes, archive } = read(panelData)
  // A change's page: its title row with the change's name, then, pinned while the change, active or
  // archived, is listed, its dashboard and any artifacts it has; the body starts with its task
  // groups.
  if (pageShown) {
    const change = [...changes, ...archive].find((item) => changeKey(item) === openKey)
    const title = changePageTitle({
      id: 'change-page',
      key: openKey,
      change,
      state: changesList,
      onBack: () => set(openChange, ''),
    })
    const body = (
      <Box key="change-page-body" grow scroll="y">
        {changePageContent({ id: 'change-page', key: openKey, change, state: changesList })}
      </Box>
    )
    // One array of children, so the rows that only show at times leave no empty slot behind.
    return (
      <Box direction="column" height="100%" gap="sm">
        {[
          header,
          title,
          ...(change ? [changePageDashboard({ id: 'change-page', change })] : []),
          ...(change && change.artifacts.length > 0
            ? [changePageArtifacts({ id: 'change-page', change, state: changesList })]
            : []),
          body,
        ]}
      </Box>
    )
  }
  // The main layout: its title, "Sample changes" while the sample changes show, and otherwise the
  // focused worktree's name, as a change's page shows the change's name: 16px text from the left
  // edge, shortened with an ellipsis when it is too long. There is none while the worktree's changes
  // show and no worktree is named. Then the tabs, and the dashboard of the list they show. The tabs'
  // row ends, while changes are listed, active or archived, with a button that expands or collapses
  // their details (see `changesToggle`), as the artifacts' row ends with the one for a change's
  // groups.
  const titleText = sampleShown ? 'Sample changes' : worktree
  // Keyed `worktree-title` in both cases: the sample changes' title takes the worktree name's place.
  const worktreeTitle =
    titleText === ''
      ? []
      : [
          <Box key="worktree-title">
            <Text size="md" truncate>
              {titleText}
            </Text>
          </Box>,
        ]
  const tab = read(shownTab)
  const listed = { active: changes, archived: archive, specs: [] }[tab]
  const tabRow = tabStrip({
    key: 'tabs',
    end: changesToggle({ id: 'changes', changes: listed, state: changesList }),
    tabs: tabs.map(({ id, name }) => ({
      rowKey: `tab-${id}`,
      slotKey: `tab-slot-${id}`,
      name,
      current: id === tab,
      onPress: () => showTab(id),
    })),
  })
  // Each tab scrolls in a body of its own, so a press opens another one at its top.
  const body = (
    <Box key={`${tab}-body`} grow scroll="y">
      {tabContent(tab)}
    </Box>
  )
  return (
    <Box direction="column" height="100%" gap="sm">
      {[header, ...worktreeTitle, tabRow, ...tabDashboard(tab), body]}
    </Box>
  )
}
