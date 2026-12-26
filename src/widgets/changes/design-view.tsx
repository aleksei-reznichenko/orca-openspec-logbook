import type { OrcaNode } from 'orca'
import { IconButton, read } from 'orca'
import { changeKey } from '../../entities/change'
import type { Change, Decision, DesignSection } from '../../shared/openspec'
import {
  childInset,
  openBranchNodes,
  prose,
  proseNodes,
  treeNode,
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
import { chooseDesignRows } from './state'

/** The most characters of a decision's title that its row shows: more than any title of a line has. */
const longestDecision = 1000

/**
 * A design's section: empty without text and decisions; and each decision's row, 6 with its title, which counts for more
 * where it is long, its guide and divider, and its text.
 */
export const designShape: SectionShape<DesignSection> = {
  isEmpty: ({ blocks, decisions }) =>
    blocks.length === 0 && decisions === undefined,
  nodes: ({ decisions = [] }) =>
    decisions.reduce(
      (sum, { title, blocks }) =>
        sum
        + 6
        + Math.floor(Math.min(title.length, longestDecision) / 100)
        + openBranchNodes
        + proseNodes(blocks),
      0
    ),
}

/** A decision as its section shows it: its id, for the choice about it, whether it is open, and whether it is empty. */
type ShownDecision = {
  decision: Decision
  decisionId: string
  open: boolean
  empty: boolean
}

/**
 * The design of the change keyed `key` and its sections as they show (see `shownSections`), undefined without one, and
 * its decisions by their section's id, in order: each with the id its choice is remembered by, its section's, then
 * `\n<title>\n<index>` (the index among the section's decisions of that title, from 0), whether it is open, as the
 * person left it, or closed as each one starts, and whether it is empty, and so closed.
 */
function shownDesign(key: string, state: ChangeListState) {
  const choices = read(state.designChoices)
  const parsed = parsedOf(key, 'design')
  const sections =
    parsed && shownSections({ key, parsed, shape: designShape, choices })
  const decisions = new Map<string, ShownDecision[]>()
  for (const { section, sectionId } of sections ?? []) {
    /** How many decisions of each title came before. */
    const titles = new Map<string, number>()
    const shown = (section.decisions ?? []).map((decision): ShownDecision => {
      const nth = titles.get(decision.title) ?? 0
      titles.set(decision.title, nth + 1)
      const decisionId = `${sectionId}\n${decision.title}\n${nth}`
      const empty = decision.blocks.length === 0
      return {
        decision,
        decisionId,
        open: !empty && choices[`${key}\n${decisionId}`] === true,
        empty,
      }
    })
    decisions.set(sectionId, shown)
  }
  return { parsed, sections, decisions }
}

/**
 * A button that steps the rows of the design of `change` through three modes, for the end of its artifact strip while
 * its Design view shows: every section open and every decision closed, so their titles read as an outline, then all of
 * them open, then all closed, and round again. It reads the mode from the rows as they show, so it follows their
 * chevrons too:
 * - while a section is closed, it opens the sections and closes the decisions;
 * - once every section is open, but not every decision, it opens them all;
 * - once everything is open, it closes everything.
 * A design without decisions has the first and the last alone.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named "Expand the sections
 * alone", "Expand all sections and decisions" (without decisions, "Expand all sections") or "Collapse all sections" for
 * screen readers, with the short tooltip "Expand sections", "Expand all" or "Collapse all". Pressing it records the
 * choice for each row, as pressing each one's chevron would. Empty rows, whose chevrons are disabled, don't count. Null
 * while no row with something in it shows: until the design is read, for a change without one, and for one that is too
 * long or drawn whole (see `shownSections`).
 *
 * Key: `<id>-design-rows-<change>`, after the change's key (see `changeKey`).
 */
export function designToggle({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  const key = changeKey(change)
  const shown = shownDesign(key, state)
  const sections = (shown.sections ?? []).filter(({ empty }) => !empty)
  if (sections.length === 0) return null
  const decisions = [...shown.decisions.values()]
    .flat()
    .filter(({ empty }) => !empty)
  const isOpen = ({ open }: { open: boolean }) => open
  const next = !sections.every(isOpen)
    ? 'sections'
    : decisions.every(isOpen)
      ? 'none'
      : 'all'
  const [icon, label, tooltip] =
    next === 'none'
      ? (['collapse', 'Collapse all sections', 'Collapse all'] as const)
      : next === 'all'
        ? ([
            'expand',
            'Expand all sections and decisions',
            'Expand all',
          ] as const)
        : decisions.length > 0
          ? ([
              'expand',
              'Expand the sections alone',
              'Expand sections',
            ] as const)
          : (['expand', 'Expand all sections', 'Expand all'] as const)
  return (
    <IconButton
      key={`${id}-design-rows-${key}`}
      icon={icon}
      label={label}
      tooltip={tooltip}
      size="xs"
      variant="ghost"
      onPress={() =>
        chooseDesignRows(
          key,
          Object.fromEntries([
            ...sections.map(({ sectionId }) => [sectionId, next !== 'none']),
            ...decisions.map(({ decisionId }) => [decisionId, next === 'all']),
          ])
        )
      }
    />
  )
}

/**
 * The Design view of `change`: its `design.md` for reviewing, by its sections (see `documentView`). A section's row ends
 * with the number of its decisions, or of its lists' items (see `listItems`). Under it comes what the section says (see
 * `prose`), then, in "Decisions", a row for each decision: a branch of its own, closed until the person opens it, its
 * title whole, on as many lines as it takes, its chevron level with the first and under the first letter of the
 * section's title. What is under it starts where its title does. A decision's rows end with a divider, but for the
 * last one's, as the section's own follows right after it.
 *
 * Keys: those of `documentView`, its sections' starting with `<id>-design-section-`, and `<at>` in the others being
 * `<change>:<n>`, the nth section of the change's key; `<id>-design-text-<at>` for a section's text, by block (see
 * `prose`); and for its ith decision `<id>-decision-<at>:<i>`, `<id>-decision-chevron-…`, `<id>-decision-title-…`, the
 * column of its title, `<id>-decision-children-…`, `<id>-decision-guide-…`, `<id>-decision-end-…`,
 * `<id>-decision-end-space-…` and `<id>-decision-text-…`, for its text by block.
 */
export function designView({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode[] {
  const key = changeKey(change)
  const { parsed, sections, decisions } = shownDesign(key, state)

  const decisionRows = (
    { decision, decisionId, open, empty }: ShownDecision,
    { at, inset, last }: { at: string; inset: number; last: boolean }
  ): OrcaNode[] =>
    treeNode({
      key: `${id}-decision-${at}`,
      inset: childInset(inset, 'chevron'),
      lead: {
        chevron: {
          key: `${id}-decision-chevron-${at}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${oneLine(decision.title)}`,
          onToggle: () => chooseDesignRows(key, { [decisionId]: !open }),
        },
      },
      text: oneLine(decision.title, longestDecision),
      wrap: { key: `${id}-decision-title-${at}` },
      children: {
        key: `${id}-decision-children-${at}`,
        guideKey: `${id}-decision-guide-${at}`,
        ...(last
          ? {}
          : {
              end: {
                key: `${id}-decision-end-${at}`,
                spaceKey: `${id}-decision-end-space-${at}`,
              },
            }),
        empty,
        rows: ({ labelStart }) =>
          prose({
            key: `${id}-decision-text-${at}`,
            blocks: decision.blocks,
            inset: labelStart,
          }),
      },
    })

  return documentView({
    id,
    change,
    document: 'design',
    name: 'design-section',
    parsed,
    sections,
    count: ({ blocks, decisions: some }) => some?.length ?? listItems(blocks),
    choose: (sectionId, open) => chooseDesignRows(key, { [sectionId]: open }),
    rows: ({ section: { blocks }, sectionId, at, inset }) => {
      const shown = decisions.get(sectionId) ?? []
      return [
        ...prose({ key: `${id}-design-text-${at}`, blocks, inset }),
        ...shown.flatMap((decision, i) =>
          decisionRows(decision, {
            at: `${at}:${i + 1}`,
            inset,
            last: i === shown.length - 1,
          })
        ),
      ]
    },
  })
}
