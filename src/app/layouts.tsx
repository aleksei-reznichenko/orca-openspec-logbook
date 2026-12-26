import type { OrcaNode } from 'orca'
import { Box, read } from 'orca'
import {
  activeListState,
  archiveListState,
  dataSource,
  factsLine,
  focusedWorktree,
  panelData,
  sampleProject,
  samplesLoadedAt,
  syncedAt,
  timeFact,
} from '../entities/change'
import { workspaceNote } from '../entities/workspace'
import type { PageTitle } from '../shared/ui'
import { badgedTitle, tabStrip, underTitle } from '../shared/ui'
import { header } from './header'
import type { Tab } from './navigation'
import { activeView, activeViewNames, pressTab, tabs } from './navigation'
import { sessions } from './sessions'
import { worktreeName } from './setup'

// The frames the pages are drawn in. Each root fills Orca's panel container exactly, so only the body
// scrolls and the rows around it stay in place. The tabs and change layouts have the same rows, each
// 8px from the next: the header, which holds the title; a strip of tabs, the panel's own or the
// change's artifacts; a dashboard, which ends with a progress line on a change's page; then the
// content, in a body of its own that scrolls, opening at the top, and under it the Sessions footer, while
// there is a chat to list, whose rows scroll on their own (see `sessions`). In the tabs layout the
// dashboard comes under the tabs, as each list has its own, and in the change layout above them, as
// it is the whole change's. Their rows are one array of children, so the rows that only show at times
// leave no empty slot behind.

/** What a tab's page draws in the tabs layout: the end of the tabs' row, its dashboard rows and its body. */
export type TabSlots = { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode }

/** What a change's page draws in the change layout: its title, its pinned rows and its body. */
export type ChangeSlots = {
  title: PageTitle
  pinned: OrcaNode[]
  body: OrcaNode
}

/** What the gallery or the About page draws in the bare layout: its title, or null for none, and its body. */
export type BareSlots = { title: PageTitle | null; body: OrcaNode }

/**
 * What the tabs layout's title says of the changes that show, under their name: the focused worktree's
 * branch, where the title shows another name ("Branch aleksei/title"), then how many changes are
 * active and how many archived, each once its list has been read: the archive is read only where
 * something needs it (see `showsArchive`), and its count takes in the older changes the worker left out; then when the
 * active changes were last synced (see `syncedAt` and `timeFact`: "synced 14:32"), or, for the
 * sample changes, which are never read and have no branch, when they were loaded (see
 * `samplesLoadedAt`: "loaded 14:32"). With nothing known yet, it is ''. It starts with a capital, but for `afterNote`,
 * where it goes on from the workspace's note ("Payment retries · branch aleksei/title").
 */
function workspaceFacts({
  title,
  sampleShown,
  afterNote,
}: {
  title: string
  sampleShown: boolean
  afterNote: boolean
}): string {
  const facts: (string | undefined)[] = []
  const branch = sampleShown ? undefined : read(focusedWorktree)?.branch
  if (branch && branch !== title) facts.push(`branch ${branch}`)
  const { changes, archive } = read(panelData)
  if (activeListState().kind === 'changes')
    facts.push(`${changes.length} active`)
  const archived = archiveListState()
  const archiveRead = archived.kind === 'changes'
  if (archiveRead) facts.push(`${archive.length + archived.older} archived`)
  facts.push(
    sampleShown
      ? timeFact('loaded', read(samplesLoadedAt))
      : timeFact('synced', read(syncedAt).changes)
  )
  return factsLine(facts, { start: !afterNote })
}

/**
 * The tabs layout, around the page of the tab `tab`: the header, whose title is the sample project's
 * name while the sample changes show (see `sampleProject`), and otherwise the focused worktree's, as a
 * change's page shows the change's name: 16px text from the left edge, shortened with an ellipsis when
 * it is too long, on one line, and right after it the page's kind in a badge, "Workspace" (see
 * `badgedTitle`), and under them, as wide as the panel, a muted line of facts about the changes that show (see
 * `underTitle` and `workspaceFacts`). Over the worktree's changes, the workspace's note comes before the facts, when it
 * has one, in full color, as a change's goal does on its page (see `workspaceNote`). While the worktree's changes show and no worktree is named, there is no title, and
 * the header holds its buttons alone. Then the tabs, the Active one named after its state, "Active",
 * "Todo" or "Done" (see `activeView`), and pressed as `pressTab` says, their row ending with the page's
 * `end`, such as the button that expands or collapses the listed changes' details (see
 * `changesToggle`), as the artifacts' row ends with the one for a change's groups; then the page's
 * `dashboard` rows and its `body`, and the footer (see `sessions`).
 *
 * Keys: `header`, `worktree-title` for the title, the sample changes' too, `worktree-title-badge` for
 * its badge, `worktree-title-description` for what is under it, `tabs`, and `<tab>-body`
 * for the body, so each tab scrolls in a body of its own and a press opens another one at its top.
 */
export function tabsLayout({
  tab,
  end,
  dashboard,
  body,
}: { tab: Tab } & TabSlots): OrcaNode {
  const sampleShown = read(dataSource) === 'sample'
  const worktree = read(worktreeName)
  const titleText = sampleShown ? sampleProject : worktree
  const note = sampleShown ? '' : workspaceNote()
  const worktreeTitle =
    titleText === ''
      ? null
      : {
          line: (
            <Box key="worktree-title" direction="row">
              {badgedTitle({
                id: 'worktree-title',
                text: titleText,
                badge: 'Workspace',
              })}
            </Box>
          ),
          under: underTitle({
            id: 'worktree-title',
            subtitle: note,
            bright: true,
            description: workspaceFacts({
              title: titleText,
              sampleShown,
              afterNote: note !== '',
            }),
          }),
        }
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
      {[header(worktreeTitle), tabRow, ...dashboard, bodyBox, ...sessions()]}
    </Box>
  )
}

/**
 * The change layout, around a change's page: the header, with the page's `title` in it, then the page's
 * `pinned` rows and its `body`, and the footer (see `sessions`).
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
      {[header(title), ...pinned, bodyBox, ...sessions()]}
    </Box>
  )
}

/**
 * The bare layout, around the component gallery, which has no title, so the header holds its buttons alone,
 * and the About page: the header, with the page's `title` in it, and the page's `body`.
 *
 * Keys: `header`, and `<page>-body` for the body.
 */
export function bareLayout({
  page,
  title,
  body,
}: { page: 'gallery' | 'about' } & BareSlots): OrcaNode {
  return (
    <Box direction="column" height="100%" gap="sm">
      {header(title)}
      <Box key={`${page}-body`} grow scroll="y">
        {body}
      </Box>
    </Box>
  )
}
