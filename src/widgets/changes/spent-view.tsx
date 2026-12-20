import type { OrcaNode } from 'orca'
import { Box, read, Text } from 'orca'
import type { TimeMeasure } from '../../entities/change'
import { changeKey, noteSpentView, timingOf } from '../../entities/change'
import type { Change, TimingAmounts, TimingBreakdown, TimingItem, TimingPhase } from '../../shared/openspec'
import { formatDuration } from '../../shared/openspec'
import { childInset, mutedLine, progressPercent, shareBadge, slot, tabStrip, treeNode } from '../../shared/ui'
import type { ChangeListState } from './state'
import { chooseMeasure, choosePhase } from './state'

/** A cost as the Spent view writes it, as `pnpm run timing` does: "~$" and two decimals, as in "~$13.36". */
export function costText(dollars: number): string {
  return `~$${dollars.toFixed(2)}`
}

/**
 * The measure a change's Spent view shows: the one chosen, `measure`, except that a change with no request
 * the rates can price shows its busy time, whatever was chosen.
 */
export function shownMeasure(breakdown: TimingBreakdown, measure: TimeMeasure): TimeMeasure {
  return measure === 'cost' && breakdown.anyPriced ? 'cost' : 'busy'
}

/** A phase's name as its row shows it: capitalized, as "Apply", or "Before a phase" for the lines before the first. */
export function phaseName(phase: TimingPhase): string {
  const name = phase.phase ?? ''
  return name === '' ? 'Before a phase' : name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Whether a phase is open: as the person last left it (see `choosePhase`), by its name, otherwise only
 * while it is the phase that started last.
 */
export function isPhaseOpen({
  choices,
  key,
  breakdown,
  phase,
}: {
  choices: Readonly<Record<string, boolean>>
  key: string
  breakdown: TimingBreakdown
  phase: TimingPhase
}): boolean {
  const chosen = choices[`${key}\n${phase.phase ?? ''}`]
  return chosen ?? phase.phase === breakdown.current
}

/**
 * A part's amount at a row's end in the shown `measure` (see `shareBadge`), keyed `key`: its busy time or
 * its cost (see `costText`), muted, then a line filled to its share of the change's, the busy time or
 * the cost of the requests that can be priced, named for screen readers as "<share>% of the busy time" or
 * "<share>% of the cost". A cost the rates can't give shows nothing: `null` keeps the row's layout.
 */
function amountBadge({
  key,
  part,
  breakdown,
  measure,
}: {
  key: string
  part: TimingAmounts
  breakdown: TimingBreakdown
  measure: TimeMeasure
}): OrcaNode {
  const [amount, whole] = measure === 'busy' ? [part.ms, breakdown.ms] : [part.cost, breakdown.pricedCost]
  if (amount === undefined) return null
  const share = whole > 0 ? amount / whole : 0
  const what = measure === 'busy' ? 'busy time' : 'cost'
  return shareBadge({
    key,
    text: measure === 'busy' ? formatDuration(amount) : costText(amount),
    share,
    label: `${progressPercent(share, 1)}% of the ${what}`,
  })
}

/**
 * The Spent view's measure row, keyed `<id>-measure-<change>`, `inset` in: two entries drawn as the
 * artifact strip's (see `tabStrip`), "Busy <busy time>" and "Cost <cost>", or "Cost" alone while some
 * requests can't be priced, disabled when none can, the one shown current; then the change's wall time,
 * muted, as "59m wall", keyed `<id>-wall-<change>`, which a narrow row shortens first (see `entriesWidth`).
 * A press chooses the measure for every Spent view (see `chooseMeasure`).
 */
function measureRow({
  id,
  key,
  breakdown,
  measure,
  inset,
}: {
  id: string
  key: string
  breakdown: TimingBreakdown
  measure: TimeMeasure
  inset: number
}): OrcaNode {
  const entry = (name: TimeMeasure, text: string, disabled: boolean) => ({
    rowKey: `${id}-measure-${key}:${name}`,
    slotKey: `${id}-measure-slot-${key}:${name}`,
    name: text,
    current: measure === name,
    disabled,
    onPress: () => {
      if (!disabled) chooseMeasure(name)
    },
  })
  const tabs = [
    entry('busy', `Busy ${formatDuration(breakdown.ms)}`, false),
    entry('cost', breakdown.cost === undefined ? 'Cost' : `Cost ${costText(breakdown.cost)}`, !breakdown.anyPriced),
  ]
  return (
    <Box key={`${id}-measure-${key}`} direction="row" align="center" gap="none">
      {[
        <Box width={entriesWidth(inset, tabs)} minWidth={0}>
          {tabStrip({ key: `${id}-measure-tabs-${key}`, inset, end: [], tabs })}
        </Box>,
        <Box key={`${id}-wall-${key}`} grow width={0} direction="row" justify="end">
          <Text size="xs" muted truncate>
            {`${formatDuration(breakdown.wallMs)} wall`}
          </Text>
        </Box>,
      ]}
    </Box>
  )
}

/**
 * How wide the characters of the measure row's names draw in 12px Geist, the panel's font, in px, its
 * 0.01em letter spacing included: read from the font Orca bundles (its advance widths, at regular
 * weight). Any other character counts as 8px, wider than all of these.
 */
const nameWidths: Record<string, number> = {
  B: 8.3,
  C: 8.6,
  u: 7.1,
  s: 6.4,
  y: 6.6,
  o: 7,
  t: 4.9,
  h: 7.1,
  m: 10.7,
  ' ': 3.2,
  '~': 6.4,
  $: 7.7,
  '.': 2.6,
  0: 8.1,
  1: 4.8,
  2: 7.6,
  3: 7.5,
  4: 7.5,
  5: 7.7,
  6: 7.3,
  7: 6.5,
  8: 7.4,
  9: 7.3,
}

/**
 * The room the measure row's entries need to show their names whole, `inset` in, as Orca draws them
 * (see `tabStrip`): each name's own width (see `nameWidths`) and 9px on each side of it, the 8px of
 * its row and 1 to spare for rounding, 4px between the entries, and the 9px the strip keeps at its
 * end. Each name is measured, as an average would fail one: the shorter entry doesn't shrink, so an
 * average that is short for "Busy 20m" took its room from "Cost ~$9.71". A panel can't learn its
 * width, so this keeps the entries that wide, shrinking only in a row narrower than that, and the wall
 * time takes the room left, at the right end, shortened with an ellipsis when it doesn't fit.
 */
export function entriesWidth(inset: number, tabs: readonly { name: string }[]): number {
  const width = (name: string) => [...name].reduce((sum, char) => sum + (nameWidths[char] ?? 8), 0)
  const names = tabs.reduce((sum, { name }) => sum + Math.ceil(width(name)) + 18, 0)
  return inset + names + 4 * (tabs.length - 1) + 9
}

/**
 * The rows of a change's Spent view, under its artifact strip: what its time breakdown holds (see
 * `timingOf`), noted as shown so it is read (see `noteSpentView`). `labelStart` is where the change's
 * details start, as for `changeDetails`; `taskTitle` gives a task's first line by its id, '' for none.
 *
 * - Until the first answer, "Reading the time…", and after a read that failed with none before it,
 *   "Couldn't read the time: <reason>", muted, keyed `<id>-time-reading-<change>` and
 *   `<id>-time-error-<change>`, where a phase's name would start; "No timing log." for a change whose
 *   log is gone, keyed `<id>-time-none-<change>`.
 * - Otherwise the measure row (see `measureRow`), then each phase, a branch keyed
 *   `<id>-phase-<change>:<n>` (from 1) with its chevron `<id>-phase-chevron-<change>:<n>`, named "Expand
 *   <Phase>" or "Collapse <Phase>", and its amount `<id>-phase-amount-<change>:<n>` (see `amountBadge`).
 *   An open phase's items are its leaves, keyed `<id>-time-item-<change>:<n>:<i>` (from 1), with their
 *   amounts `<id>-time-amount-<change>:<n>:<i>`, beside a guide (`<id>-phase-children-<change>:<n>`,
 *   `<id>-phase-guide-<change>:<n>`, see `treeNode`): a task with the done mark, its number, muted, and
 *   its first line; an artifact with the artifact mark, its file and, muted after a dot, how it was
 *   written; the rest, "After the last of these", muted, with no mark. A task ticked with the one before
 *   it shows "with <number>", muted, with no line.
 *
 * Phases start as the groups do and items as the tasks, so the view lines up with the Tasks view.
 */
export function spentView({
  id,
  change,
  state,
  labelStart,
  taskTitle,
}: {
  id: string
  change: Change
  state: ChangeListState
  labelStart: number
  taskTitle: (taskId: string) => string
}): OrcaNode[] {
  const key = changeKey(change)
  noteSpentView(key, change.busyMs)
  const phaseInset = childInset(labelStart, 'chevron')
  const lineInset = phaseInset + slot
  const data = timingOf(key)
  const answer = data?.answer
  if (!answer) {
    return data?.error
      ? [mutedLine(`${id}-time-error-${key}`, lineInset, `Couldn't read the time: ${data.error}`)]
      : [mutedLine(`${id}-time-reading-${key}`, lineInset, 'Reading the time…')]
  }
  if (answer.kind !== 'timing') return [mutedLine(`${id}-time-none-${key}`, lineInset, 'No timing log.')]
  const { breakdown } = answer
  const measure = shownMeasure(breakdown, read(state.measure))
  const choices = read(state.phaseChoices)

  const itemNode = (item: TimingItem, at: string, inset: number): OrcaNode[] => {
    const amount =
      item.kind === 'task' && item.with !== undefined
        ? shareBadge({ key: `${id}-time-amount-${at}`, text: `with ${item.with}` })
        : amountBadge({ key: `${id}-time-amount-${at}`, part: item, breakdown, measure })
    const common = { key: `${id}-time-item-${at}`, inset, inlinePrefix: true, trailing: amount }
    if (item.kind === 'task') {
      return treeNode({ ...common, lead: { mark: { done: true } }, prefix: item.id, text: taskTitle(item.id) })
    }
    if (item.kind === 'artifact') {
      return treeNode({ ...common, lead: { mark: { kind: 'artifact' } }, text: item.file, after: item.op })
    }
    return treeNode({ ...common, lead: { mark: { kind: 'blank' } }, prefix: 'After the last of these', text: '' })
  }

  const phaseNode = (phase: TimingPhase, n: number): OrcaNode[] => {
    const open = isPhaseOpen({ choices, key, breakdown, phase })
    const name = phaseName(phase)
    return treeNode({
      key: `${id}-phase-${key}:${n}`,
      inset: phaseInset,
      lead: {
        chevron: {
          key: `${id}-phase-chevron-${key}:${n}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${name}`,
          onToggle: () => choosePhase(key, phase.phase ?? '', !open),
        },
      },
      text: name,
      trailing: amountBadge({ key: `${id}-phase-amount-${key}:${n}`, part: phase, breakdown, measure }),
      children: {
        key: `${id}-phase-children-${key}:${n}`,
        guideKey: `${id}-phase-guide-${key}:${n}`,
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return phase.items.flatMap((item, i) => itemNode(item, `${key}:${n}:${i + 1}`, markInset))
        },
      },
    })
  }

  return [
    measureRow({ id, key, breakdown, measure, inset: labelStart }),
    ...breakdown.phases.flatMap((phase, index) => phaseNode(phase, index + 1)),
  ]
}
