import { Box, IconButton, List, ListItem, Row, Spinner, Text, atom, on, read, set } from 'orca'
import type { OrcaNode, PanelContext } from 'orca'
import type { Change } from './changes'
import { gallery } from './gallery'
import { changeList, changeListState, changesToggle } from './change-list'
import { changePageArtifacts, changePageContent, changePageTitle } from './change-page'
import { listRowTable, listRowTableState } from './list-row-table'
import { listRowTree, listRowTreeState } from './list-row-tree'
import type { ListRowTreeItem } from './list-row-tree'
import { refresh, refreshing } from './refresh'
import { sampleChanges } from './sample-changes'

/** Nothing to load until the data change replaces this with a request to the plugin's worker. */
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

/**
 * Follows the workspace focused in Orca, which needs the manifest's `workspace:read` capability:
 * Orca sends a new subscriber the current context first, then a new one each time another workspace
 * is focused. A workspace without a name of its own shows its branch.
 */
export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(
    on('workspace.changed', ({ context }) => {
      set(worktreeName, context ? context.displayName || context.branch : '')
    })
  )
}

/**
 * What the views show: active and archived changes, and specs. Changes starts with sample changes so
 * its list shows; the data change replaces them, and fills the other views, with what it loads.
 */
export const panelData = atom<{
  changes: readonly Change[]
  archive: readonly Change[]
  specs: readonly ListRowTreeItem[]
}>({ changes: sampleChanges, archive: [], specs: [] })

const changesList = changeListState()
const archiveTable = listRowTableState()
const specsTree = listRowTreeState()

/** Whether the pane shows the component gallery in place of the views. */
const showGallery = atom(false)

/** The selected view's content: a list or table of changes, or the tree of specs (capabilities can nest). */
function viewContent(view: View): OrcaNode {
  const data = read(panelData)
  switch (view) {
    case 'changes':
      return changeList({
        id: 'changes',
        changes: data.changes,
        state: changesList,
        empty: 'Active changes will show up here.',
        onOpen: (name) => set(openChange, name)
      })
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
  // The page the pane shows, named in the header: "Changes" on a change's page, the view the page
  // came from, and "Worktree" on the main layout while Orca names the focused worktree; none under
  // the component gallery, or while no worktree is named.
  const section = pageShown ? 'Changes' : !galleryShown && worktree !== '' ? 'Worktree' : ''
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
        {/* A fixed 24x24 slot, the Refresh button's size, so the row doesn't shift when the
            spinner takes the button's place. */}
        <Box key="refresh-slot" width={24} height={24} align="center" justify="center" shrink={false}>
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton icon="refresh" size="xs" label="Refresh" onPress={() => refresh(loadNothing)} />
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
  // change is listed; the body starts with its progress line.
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
          ...(change ? [changePageArtifacts({ id: 'change-page', change, state: changesList })] : []),
          body
        ]}
      </Box>
    )
  }
  // The main layout: the focused worktree's name as its title, as a change's page shows the change's
  // name, 16px text from the left edge, shortened with an ellipsis when it is too long. In the
  // Changes view, 4px on and at its right end, a button that expands or collapses the changes'
  // details (see `changesToggle`), as the page's expands or collapses the change's groups. Then the
  // views. Without a worktree named, the views come right under the header.
  const toggle =
    current === 'changes'
      ? changesToggle({ id: 'changes', changes: read(panelData).changes, state: changesList })
      : null
  const worktreeTitle =
    worktree === ''
      ? []
      : [
          <Box key="worktree-title" direction="row" align="center" gap="sm">
            <Box grow width={0}>
              <Text size="md" truncate>
                {worktree}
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
