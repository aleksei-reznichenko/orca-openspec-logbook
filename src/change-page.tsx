import type { OrcaNode } from 'orca'
import { Box, Callout, IconButton, read, Text } from 'orca'
import type { ChangeListState } from './change-list'
import { artifactStrip, changeDetails, groupsToggle } from './change-list'
import { readChangeKey } from './entities/change'
import type { Change } from './shared/openspec'

/**
 * The title row of the page of the change keyed `key` (see `changeKey`), which takes the main title's
 * place under the header: a back button at the left edge, and right after it the change's name in `md`
 * text, 16px, the largest Orca's Text has and two sizes up from the list's 12px names, shortened
 * with an ellipsis when it is too long. An archived change's name comes without its date, which the
 * dashboard under the row shows (see `changePageDashboard`).
 *
 * The button that expands or collapses the change's task groups ends the strip of its artifacts (see
 * `artifactStrip`). Only a change without artifacts, which has no strip, has it here, at the row's
 * right end.
 *
 * The back button and the name share a box with no gap, as a change's details button and name do
 * in the list's rows. The back button takes the 24px the details button takes there, so the name
 * starts 24px in, where the list's names start.
 *
 * The back button is a 24px "×" (Orca has no left-pointing icon), the size of the header's buttons
 * and ghost like them. It is named "Back to Changes" for screen readers, with the short tooltip
 * "Back".
 *
 * Keys: `<id>-title` for the row, `<id>-back` for the back button and the groups button's own (see
 * `groupsToggle`).
 */
export function changePageTitle({
  id,
  key,
  change,
  state,
  onBack,
}: {
  id: string
  key: string
  change: Change | undefined
  state: ChangeListState
  onBack: () => void
}): OrcaNode {
  return (
    <Box key={`${id}-title`} direction="row" align="center" gap="sm">
      <Box grow width={0} direction="row" align="center" gap="none">
        <IconButton
          key={`${id}-back`}
          icon="close"
          label="Back to Changes"
          tooltip="Back"
          size="xs"
          variant="ghost"
          onPress={onBack}
        />
        <Box grow width={0}>
          <Text size="md" truncate>
            {readChangeKey(key).name}
          </Text>
        </Box>
      </Box>
      {change && change.artifacts.length === 0 ? groupsToggle({ id, change, state }) : null}
    </Box>
  )
}

/**
 * A change's artifacts, pinned under its page's dashboard, right above the body: the strip the list
 * shows under the change's row (see `artifactStrip`), from the left edge and with no padding. A change
 * without artifacts, such as one on a schema other than spec-driven, has none to pin: it draws
 * nothing, and the page leaves it out.
 */
export function changePageArtifacts({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  return change.artifacts.length > 0 ? artifactStrip({ id, change, state, inset: 0, paddingY: 'none' }) : null
}

/**
 * The content of that page, under the change's artifacts: its details as the Changes view shows them
 * under the change's row (see `changeDetails`), drawn from the same `state`, so a group opened or a
 * task's details shown on one shows the same way on the other. Unlike the list, the details start
 * at the left edge, without the list's indent under the change's name, leave out the progress line and
 * the artifacts, pinned above (see `changePageDashboard` and `changePageArtifacts`), so they start
 * with the task groups, and end with the last task or "No tasks yet.", not a divider. Under them, the
 * artifact opened last is reported as "Opened: <change>/<artifact>", as under the list.
 *
 * Without a `change`, because the last reload no longer found it among the active changes, or among
 * the archived ones for an archived change, it shows a warning that says so in place of the details
 * instead. The page stays, so the person sees why the details went, and a later reload that finds
 * the change again brings them back.
 *
 * Keys: `<id>-content` for the content, `<id>-opened` for the opened line, `<id>-gone` for the
 * warning, and the details' own keys, as `changeDetails` gives them with `id`.
 */
export function changePageContent({
  id,
  key,
  change,
  state,
}: {
  id: string
  key: string
  change: Change | undefined
  state: ChangeListState
}): OrcaNode {
  if (!change) {
    const { archived } = readChangeKey(key)
    return (
      <Callout
        key={`${id}-gone`}
        tone="warning"
        icon="warning"
        title={archived ? 'No longer in the archive' : 'No longer active'}
      >
        <Text size="xs">
          {`This change wasn't found in the last reload. It may have been ${archived ? 'moved' : 'archived'} or removed.`}
        </Text>
      </Callout>
    )
  }
  const opened = read(state.opened)
  return (
    <Box key={`${id}-content`} gap="xs">
      <Box gap="none">{changeDetails({ id, change, state, inset: 0, head: false })}</Box>
      {opened ? (
        <Text key={`${id}-opened`} size="xs" muted>
          {`Opened: ${opened}`}
        </Text>
      ) : null}
    </Box>
  )
}
