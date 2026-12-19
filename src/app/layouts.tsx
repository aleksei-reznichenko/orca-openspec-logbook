import type { OrcaNode } from 'orca'
import { Box, read, Text } from 'orca'
import { dataSource } from '../entities/change'
import { tabStrip } from '../shared/ui'
import { header } from './header'
import type { Tab } from './navigation'
import { activeView, activeViewNames, pressTab, tabs } from './navigation'
import { worktreeName } from './setup'

// The frames the pages are drawn in. Each root fills Orca's panel container exactly, so only the body
// scrolls and the rows above it stay in place. The tabs and change layouts have the same rows, each
// 8px from the next: the header, naming the page; the title; a strip of tabs, the panel's own or the
// change's artifacts; a dashboard, which ends with a progress line on a change's page; then the
// content, in a body of its own that alone scrolls, opening at the top. In the tabs layout the
// dashboard comes under the tabs, as each list has its own, and in the change layout above them, as
// it is the whole change's. Their rows are one array of children, so the rows that only show at times
// leave no empty slot behind.

/** What a tab's page draws in the tabs layout: the end of the tabs' row, its dashboard rows and its body. */
export type TabSlots = { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode }

/** What a change's page draws in the change layout: its title row, its pinned rows and its body. */
export type ChangeSlots = { title: OrcaNode; pinned: OrcaNode[]; body: OrcaNode }

/** What the gallery draws in the bare layout: its body. */
export type BareSlots = { body: OrcaNode }

/**
 * The tabs layout, around the page of the tab `tab`. The header names the page "Sample" while the
 * sample changes show, and otherwise "Worktree" while Orca names the focused worktree. The title
 * reads "Sample changes" while the sample changes show, and otherwise the focused worktree's name, as
 * a change's page shows the change's name: 16px text from the left edge, shortened with an ellipsis
 * when it is too long. While the worktree's changes show and no worktree is named, there is no title
 * and the header names no page. Then the tabs, the Active one named after its state, "Active", "Todo"
 * or "Done" (see `activeView`), and pressed as `pressTab` says, their row ending with the page's `end`,
 * such as the button that expands or collapses the listed changes' details (see `changesToggle`), as
 * the artifacts' row ends with the one for a change's groups; then the page's `dashboard` rows and
 * its `body`.
 *
 * Keys: `header`, `worktree-title` for the title, the sample changes' too, `tabs`, and `<tab>-body`
 * for the body, so each tab scrolls in a body of its own and a press opens another one at its top.
 */
export function tabsLayout({ tab, end, dashboard, body }: { tab: Tab } & TabSlots): OrcaNode {
  const sampleShown = read(dataSource) === 'sample'
  const worktree = read(worktreeName)
  const titleText = sampleShown ? 'Sample changes' : worktree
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
  const tabRow = tabStrip({
    key: 'tabs',
    end: [end],
    tabs: tabs.map(({ id, name }) => ({
      rowKey: `tab-${id}`,
      slotKey: `tab-slot-${id}`,
      name: id === 'active' ? activeViewNames[read(activeView)] : name,
      current: id === tab,
      onPress: () => pressTab(id),
    })),
  })
  const bodyBox = (
    <Box key={`${tab}-body`} grow scroll="y">
      {body}
    </Box>
  )
  return (
    <Box direction="column" height="100%" gap="sm">
      {[
        header(sampleShown ? 'Sample' : worktree !== '' ? 'Worktree' : ''),
        ...worktreeTitle,
        tabRow,
        ...dashboard,
        bodyBox,
      ]}
    </Box>
  )
}

/**
 * The change layout, around a change's page: the header, naming the page "Changes", which the page's
 * back button returns to; the page's `title` row, its `pinned` rows and its `body`.
 *
 * Keys: `header`, and `change-page-body` for the body.
 */
export function changeLayout({ title, pinned, body }: ChangeSlots): OrcaNode {
  const bodyBox = (
    <Box key="change-page-body" grow scroll="y">
      {body}
    </Box>
  )
  return (
    <Box direction="column" height="100%" gap="sm">
      {[header('Changes'), title, ...pinned, bodyBox]}
    </Box>
  )
}

/**
 * The bare layout, around the component gallery: the header, naming no page, and the gallery's `body`.
 *
 * Keys: `header`, and `gallery-body` for the body.
 */
export function bareLayout({ body }: BareSlots): OrcaNode {
  return (
    <Box direction="column" height="100%" gap="sm">
      {header('')}
      <Box key="gallery-body" grow scroll="y">
        {body}
      </Box>
    </Box>
  )
}
