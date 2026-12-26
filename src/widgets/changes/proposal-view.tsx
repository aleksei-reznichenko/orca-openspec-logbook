import type { OrcaNode } from 'orca'
import { Badge, Box, IconButton, read, Text } from 'orca'
import { changeKey } from '../../entities/change'
import type { Capability, Change, ProposalSection } from '../../shared/openspec'
import {
  bullet,
  childInset,
  indent,
  markWidth,
  mutedLine,
  prose,
  proseNodes,
  slot,
} from '../../shared/ui'
import type { SectionShape } from './document-view'
import {
  documentView,
  listItems,
  oneLine,
  parsedOf,
  shownSections,
} from './document-view'
import type { ChangeListState } from './state'
import { chooseSection, chooseSectionStates } from './state'

/**
 * A proposal's section: empty without text and capabilities, but for the "Capabilities" section, which then says "None.",
 * 5 nodes; and each capability's row, 11, with the text about it.
 */
export const proposalShape: SectionShape<ProposalSection> = {
  isEmpty: ({ blocks, capabilities }) =>
    blocks.length === 0 && capabilities === undefined,
  nodes: ({ capabilities = [] }) =>
    capabilities.reduce((sum, { about }) => sum + 11 + proseNodes(about), 5),
}

/** The proposal of the change keyed `key` and its sections as they show (see `shownSections`), undefined without one. */
function shownProposal(key: string, state: ChangeListState) {
  const parsed = parsedOf(key, 'proposal')
  return {
    parsed,
    sections:
      parsed
      && shownSections({
        key,
        parsed,
        shape: proposalShape,
        choices: read(state.sectionChoices),
      }),
  }
}

/**
 * A button that opens every section of the proposal of `change` while any is collapsed, and collapses them all once
 * every one is open, as the Spent view's does its phases (see `phasesToggle`), for the end of its artifact strip while
 * its Proposal view shows. It reads the sections as they show, so it follows their chevrons too.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named "Expand all sections"
 * or "Collapse all sections" for screen readers, with the short tooltip "Expand all" or "Collapse all". Pressing it
 * records the choice for each section, as pressing each one's chevron would. Empty sections, whose chevrons are
 * disabled, don't count. Null while no section with something in it shows: until the proposal is read, for a change
 * without one, and for one that is too long or drawn whole (see `shownSections`).
 *
 * Key: `<id>-sections-<change>`, after the change's key (see `changeKey`).
 */
export function sectionsToggle({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  const key = changeKey(change)
  const sections = (shownProposal(key, state).sections ?? []).filter(
    ({ empty }) => !empty
  )
  if (sections.length === 0) return null
  const collapse = sections.every(({ open }) => open)
  return (
    <IconButton
      key={`${id}-sections-${key}`}
      icon={collapse ? 'collapse' : 'expand'}
      label={collapse ? 'Collapse all sections' : 'Expand all sections'}
      tooltip={collapse ? 'Collapse all' : 'Expand all'}
      size="xs"
      variant="ghost"
      onPress={() =>
        chooseSectionStates(
          key,
          Object.fromEntries(
            sections.map(({ sectionId }) => [sectionId, !collapse])
          )
        )
      }
    />
  )
}

/**
 * The capability `capability`, whose row is keyed `key`, as an item of a list in a text that starts `inset` in (see
 * `prose`): after a bullet its name in medium 12px text, shortened with an ellipsis when it is too long, and at the
 * right edge a badge that keeps its size, "New" in the accent tone or a neutral "Modified"; then what the proposal says
 * about it, from where the name starts.
 */
function capabilityRows(
  key: string,
  { name, change, about }: Capability,
  inset: number
): OrcaNode[] {
  const markInset = childInset(inset, 'mark')
  return [
    <Box
      key={key}
      direction="row"
      align="center"
      gap="none"
      height={slot}
      shrink={false}
    >
      {indent(markInset)}
      {bullet()}
      <Box grow width={0}>
        <Text size="xs" weight="medium" truncate>
          {oneLine(name)}
        </Text>
      </Box>
      <Box shrink={false}>
        {change === 'new' ? (
          <Badge tone="accent">New</Badge>
        ) : (
          <Badge>Modified</Badge>
        )}
      </Box>
    </Box>,
    ...prose({ key, blocks: about, inset: markInset + markWidth }),
  ]
}

/**
 * The Proposal view of `change`: its `proposal.md` for reviewing, by its sections (see `documentView`). A section's row
 * ends with the number of its capabilities, in the "Capabilities" section, or of its lists' items (see `listItems`).
 * Under it comes, in "Capabilities", a row for each capability (see `capabilityRows`), then what else the section
 * says (see `prose`), or a muted "None." with neither.
 *
 * Keys: those of `documentView`, its sections' starting with `<id>-section-`;
 * `<id>-section-text-<change>:<n>` for the nth section's text, by block,
 * `<id>-capability-<change>:<n>:<i>` for its ith capability and the text about it (see `prose`), and
 * `<id>-proposal-none-<change>:<n>` for "None.".
 */
export function proposalView({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode[] {
  const key = changeKey(change)
  return documentView({
    id,
    change,
    document: 'proposal',
    name: 'section',
    ...shownProposal(key, state),
    count: ({ blocks, capabilities }) =>
      capabilities?.length ?? listItems(blocks),
    choose: (sectionId, open) => chooseSection(key, sectionId, open),
    rows: ({ section: { blocks, capabilities }, at, inset }) => [
      ...(capabilities ?? []).flatMap((capability, i) =>
        capabilityRows(`${id}-capability-${at}:${i + 1}`, capability, inset)
      ),
      ...prose({ key: `${id}-section-text-${at}`, blocks, inset }),
      ...(capabilities?.length === 0 && blocks.length === 0
        ? [mutedLine(`${id}-proposal-none-${at}`, inset, 'None.')]
        : []),
    ],
  })
}
