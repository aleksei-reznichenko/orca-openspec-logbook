import type { OrcaNode } from 'orca'
import { Badge, Box, IconButton, read, Text } from 'orca'
import { changeKey, dataSource, noteProposalView, openErrorOf, openProposal, proposalOf } from '../../entities/change'
import type { Capability, Change, Proposal, ProposalSection } from '../../shared/openspec'
import {
  bullet,
  childInset,
  indent,
  lengthNodes,
  markWidth,
  mutedLine,
  openBranchNodes,
  prose,
  proseNodes,
  slot,
  treeNode,
} from '../../shared/ui'
import type { ChangeListState } from './state'
import { chooseSection, chooseSectionStates } from './state'

/**
 * The most layout nodes a proposal may take, with every section open (see `proposalNodes`): one that would take
 * more is drawn whole by Orca's Markdown. The largest of the 38 proposals this was measured on counts 597, and the
 * longest text that is shown at all (see `longestProposal`), drawn whole, 660.
 */
const mostNodes = 800

/** The names of a section's row and its button at most: Orca refuses a button's name over 1,024 characters. */
const longestTitle = 200

/** What a section's row, or a capability's, says on its one line, cut where no panel is wide enough for it. */
const oneLine = (text: string) => (text.length > longestTitle ? `${text.slice(0, longestTitle)}…` : text)

/**
 * How many items a section lists, for the end of its row: its capabilities, in the "Capabilities" section, or the
 * items of its lists, those nested in another left out, also of a list that Orca's Markdown draws.
 */
function itemCount({ blocks, capabilities }: ProposalSection): number {
  if (capabilities) return capabilities.length
  return blocks.reduce(
    (sum, block) =>
      sum + (block.kind === 'list' ? block.items.length : block.kind === 'markdown' ? (block.items ?? 0) : 0),
    0
  )
}

/**
 * What a proposal draws at most with every section open, as Orca counts a layout, long texts by their length (see
 * `lengthNodes`): each section's row, 11 with its count, and its guide and divider (`openBranchNodes`), its text
 * (see `proseNodes`), each capability's row, 11, and the text about it, and 5 for the "None." of a section without any.
 */
function partNodes({ intro, sections }: Proposal): number {
  return sections.reduce(
    (sum, { blocks, capabilities = [] }) =>
      sum
      + 11
      + openBranchNodes
      + 5
      + proseNodes(blocks)
      + capabilities.reduce((all, { about }) => all + 11 + proseNodes(about), 0),
    proseNodes(intro)
  )
}

/** Whether Orca's Markdown draws a proposal whole: it has too many parts (see `mostNodes`), or its text says so. */
const isDrawnWhole = (proposal: Proposal) => proposal.whole || partNodes(proposal) > mostNodes

/**
 * What a change's Proposal view draws at most under its Artifacts row (see `countThatFit` and `proposalView`): its
 * proposal, in parts or whole, or a line in its place, 5, and the button at the end of that row with its divider, 2,
 * where it has one (see `openProposalButton`). Until its proposal is read, the most that one may take, so an answer
 * landing after a press can't take the layout past what Orca accepts. The line about a later read that failed, 5, is
 * counted whether or not it shows, as it can show for every change at once. The one for a file that can't be opened
 * isn't: it shows for one change at a time, in the room left over.
 */
export function proposalViewNodes(change: Change): number {
  const answer = proposalOf(changeKey(change))?.answer
  if (!answer) return 5 + 2 + mostNodes
  if (answer.kind === 'too-long') return 5 + 2 + 5
  if (answer.kind !== 'proposal') return 5 + 5
  const { proposal } = answer
  return 5 + 2 + (isDrawnWhole(proposal) ? 4 + lengthNodes(proposal.text.length) : partNodes(proposal))
}

/**
 * The button that opens the `proposal.md` of `change` in an editor tab of Orca, for the end of its Artifacts row
 * while its Proposal view shows, or null while there is no such file to open: before the first answer, and for a
 * change without a proposal. The sample changes have no files, so theirs is disabled. Its icon is the one of every
 * button that opens something, such as the change's page, whose button is right above it in the list: the tooltips,
 * "Open" and "Open file", tell the two apart.
 *
 * Key: `<id>-open-proposal-<change>`.
 */
export function openProposalButton(id: string, change: Change): OrcaNode {
  const key = changeKey(change)
  const known = proposalOf(key)
  const hasFile = known?.answer
    ? known.answer.kind === 'proposal' || known.answer.kind === 'too-long'
    : known !== undefined && known.error !== ''
  if (!hasFile) return null
  return (
    <IconButton
      key={`${id}-open-proposal-${key}`}
      icon="open-external"
      label="Open proposal.md"
      tooltip="Open file"
      size="xs"
      variant="ghost"
      disabled={read(dataSource) === 'sample'}
      onPress={() => openProposal(key)}
    />
  )
}

/**
 * The sections of the proposal of the change keyed `key`, in order: each with the id its choice is remembered by (see
 * `chooseSection`), whether it is open, as `choices` has it, or as every section starts, and whether it is empty, with
 * nothing to open, and so closed.
 */
function sectionStates(key: string, { sections }: Proposal, choices: Readonly<Record<string, boolean>>) {
  /** How many sections of each title came before. */
  const titles = new Map<string, number>()
  return sections.map((section) => {
    const nth = titles.get(section.title) ?? 0
    titles.set(section.title, nth + 1)
    const sectionId = `${section.title}\n${nth}`
    const empty = section.blocks.length === 0 && section.capabilities === undefined
    return { section, sectionId, open: !empty && (choices[`${key}\n${sectionId}`] ?? true), empty }
  })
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
 * without one, and for one that is too long or drawn whole (see `mostNodes`).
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
  const answer = proposalOf(key)?.answer
  if (answer?.kind !== 'proposal' || isDrawnWhole(answer.proposal)) return null
  const sections = sectionStates(key, answer.proposal, read(state.sectionChoices)).filter(({ empty }) => !empty)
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
        chooseSectionStates(key, Object.fromEntries(sections.map(({ sectionId }) => [sectionId, !collapse])))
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
function capabilityRows(key: string, { name, change, about }: Capability, inset: number): OrcaNode[] {
  const markInset = childInset(inset, 'mark')
  return [
    <Box key={key} direction="row" align="center" gap="none" height={slot} shrink={false}>
      {indent(markInset)}
      {bullet()}
      <Box grow width={0}>
        <Text size="xs" weight="medium" truncate>
          {oneLine(name)}
        </Text>
      </Box>
      <Box shrink={false}>{change === 'new' ? <Badge tone="accent">New</Badge> : <Badge>Modified</Badge>}</Box>
    </Box>,
    ...prose({ key, blocks: about, inset: markInset + markWidth }),
  ]
}

/**
 * The Proposal view of `change`, under its Artifacts row: its `proposal.md` for reviewing, as the rows of a tree
 * (see `treeNode`), drawn as the task groups are, with their insets (see `changeDetails`):
 * - a branch for each section, titled as the file has it, with its number of items, muted, at the end of its row
 *   (see `itemCount`), open unless the person collapsed it (see `chooseSection` and `sectionsToggle`), and disabled with nothing in it.
 *   Its text starts under its title (see `prose`);
 * - in "Capabilities", a row for each capability (see `capabilityRows`), then what else the section says, or a muted
 *   "None." with neither.
 * Text before the first section comes above them, from `labelStart`, and so does all of a proposal with too many
 * parts, drawn by Orca's Markdown (see `mostNodes`).
 *
 * In its place a muted line, where a section's title would start, says that the proposal is being read, why it
 * can't be, that it is too long to show (see `longestProposal`) or that there is none yet. Over all of it, such a line
 * says why the last press couldn't open the file, and one why a later read failed, while what an earlier one found
 * still shows.
 *
 * Drawing it notes that it shows, so its proposal is read and kept current (see `refreshProposals`). With `closed`,
 * whoever draws it adds a divider after it, so the last section leaves out its own.
 *
 * Keys: `<id>-section-<change>:<n>`, `<id>-section-chevron-…`, `<id>-section-count-…`, `<id>-section-children-…`,
 * `<id>-section-guide-…`, `<id>-section-end-…` and `<id>-section-end-space-…` for the nth section, from 1, its
 * chevron, its count and the parts of its open branch; `<id>-section-text-<change>:<n>` for its text, by block, and
 * `<id>-capability-<change>:<n>:<i>` for its ith capability and the text about it (see `prose`);
 * `<id>-proposal-intro-<change>` for the text before the sections, by block; `<id>-proposal-whole-<change>` for a
 * proposal drawn whole; `<id>-view-<change>` for the line in its place, `<id>-proposal-none-<change>:<n>` for
 * "None.", `<id>-proposal-open-error-<change>` for the line about the file, and `<id>-proposal-error-<change>` for the
 * one about a later read.
 */
export function proposalView({
  id,
  change,
  state,
  labelStart,
  closed,
}: {
  id: string
  change: Change
  state: ChangeListState
  labelStart: number
  closed: boolean
}): OrcaNode[] {
  const key = changeKey(change)
  noteProposalView(change)
  const sectionInset = childInset(labelStart, 'chevron')
  const lineInset = sectionInset + slot
  const openError = openErrorOf(key)
  const known = proposalOf(key)
  const above = [
    ...(openError === ''
      ? []
      : [mutedLine(`${id}-proposal-open-error-${key}`, lineInset, `Couldn't open the proposal: ${openError}`)]),
    ...(known?.answer && known.error !== ''
      ? [mutedLine(`${id}-proposal-error-${key}`, lineInset, `Couldn't read the proposal again: ${known.error}`)]
      : []),
  ]
  const line = (text: string) => [...above, mutedLine(`${id}-view-${key}`, lineInset, text)]

  if (!known?.answer) return line(known?.error ? `Couldn't read the proposal: ${known.error}` : 'Reading the proposal…')
  if (known.answer.kind === 'too-long') return line('The proposal is too long to show here.')
  if (known.answer.kind !== 'proposal') return line('No proposal yet.')
  const { proposal } = known.answer
  if (isDrawnWhole(proposal)) {
    const blocks = [{ kind: 'markdown' as const, content: proposal.text }]
    return [...above, ...prose({ key: `${id}-proposal-whole-${key}`, blocks, inset: labelStart })]
  }

  const states = sectionStates(key, proposal, read(state.sectionChoices))
  const sections = states.flatMap(({ section, sectionId, open, empty }, index) => {
    const at = `${key}:${index + 1}`
    const { blocks, capabilities } = section
    const title = oneLine(section.title)
    const count = itemCount(section)
    return treeNode({
      key: `${id}-section-${at}`,
      inset: sectionInset,
      lead: {
        chevron: {
          key: `${id}-section-chevron-${at}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${title}`,
          onToggle: () => chooseSection(key, sectionId, !open),
        },
      },
      text: title,
      ...(count === 0
        ? {}
        : {
            trailing: (
              <Box key={`${id}-section-count-${at}`} shrink={false}>
                <Text size="xs" muted>
                  {`${count}`}
                </Text>
              </Box>
            ),
          }),
      children: {
        key: `${id}-section-children-${at}`,
        guideKey: `${id}-section-guide-${at}`,
        // The last section's divider would stand right on the one that ends the details: that one alone.
        ...(closed && index === proposal.sections.length - 1
          ? {}
          : { end: { key: `${id}-section-end-${at}`, spaceKey: `${id}-section-end-space-${at}` } }),
        empty,
        rows: ({ labelStart: inset }) => [
          ...(capabilities ?? []).flatMap((capability, i) =>
            capabilityRows(`${id}-capability-${at}:${i + 1}`, capability, inset)
          ),
          ...prose({ key: `${id}-section-text-${at}`, blocks, inset }),
          ...(capabilities?.length === 0 && blocks.length === 0
            ? [mutedLine(`${id}-proposal-none-${at}`, inset, 'None.')]
            : []),
        ],
      },
    })
  })
  return [
    ...above,
    ...prose({ key: `${id}-proposal-intro-${key}`, blocks: proposal.intro, inset: labelStart }),
    ...sections,
  ]
}
