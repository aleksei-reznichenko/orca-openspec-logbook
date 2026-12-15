import { Box, IconButton, List, ListItem, Row, Spinner, Text, atom, read, set } from 'orca'
import type { OrcaNode } from 'orca'
import type { Change } from './changes'
import { gallery } from './gallery'
import { changeList, changeListState } from './change-list'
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
        empty: 'Active changes will show up here.'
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
  const header = (
    <Row key="header" justify="between">
      {/* The title and the buttons keep their size when the row runs short of room. */}
      <Box key="title" direction="row" align="center" shrink={false}>
        <Text size="xs" weight="semibold">
          OpenSpec
        </Text>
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
  // A press on a view: shows it, leaving the gallery if it is open.
  const show = (view: View) => {
    set(selectedView, view)
    set(showGallery, false)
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
  return (
    <Box direction="column" height="100%" gap="sm">
      {header}
      {topViews}
      <Box key="body" grow scroll="y">
        {viewContent(current)}

         
      </Box>
    </Box>
  )
}
