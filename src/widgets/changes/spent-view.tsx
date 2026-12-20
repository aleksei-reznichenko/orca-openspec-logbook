import type { OrcaNode } from 'orca'
import { IconButton, read } from 'orca'
import type { RowAmount, TimeMeasure } from '../../entities/change'
import { changeKey, noteSpentView, timingOf } from '../../entities/change'
import type { Change, TimingAmounts, TimingBreakdown, TimingItem, TimingPhase, TimingUse } from '../../shared/openspec'
import { costText, minuteDuration } from '../../shared/openspec'
import { childInset, mutedLine, progressPercent, shareBadge, slot, treeNode } from '../../shared/ui'
import type { ChangeListState } from './state'
import { choosePhase, choosePhaseStates } from './state'

/**
 * The measure a change's Spent view shows, from what rows show at their end (see `ChangeListState.rowAmount`),
 * which a Spent cell's info button steps: the costs while they show costs, unless no request of the change
 * can be priced, else the busy times.
 */
export function shownMeasure(breakdown: TimingBreakdown, amount: RowAmount): TimeMeasure {
  return amount === 'cost' && breakdown.anyPriced ? 'cost' : 'busy'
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

/** A model's family as a label shows it, from its id: "Opus" for `claude-opus-5-5`; an id of another form as it is. */
function modelFamily(model: string): string {
  const family = /^claude-([a-z]+)-/.exec(model)?.[1]
  return family ? family.charAt(0).toUpperCase() + family.slice(1) : model
}

/**
 * What a part's requests ran on, for its row's end (see `amountBadge`): its usage rows (see `TimingUse`)
 * as model families and efforts, such as "Opus high", that with the most output tokens, then the most
 * requests, and "+<n>" for the n others, as "Opus max +1". `undefined` without usage rows.
 */
export function useLabel(use: readonly TimingUse[]): string | undefined {
  const runs = new Map<string, { out: number; req: number }>()
  for (const row of use) {
    const name = row.effort ? `${modelFamily(row.model)} ${row.effort}` : modelFamily(row.model)
    const run = runs.get(name) ?? { out: 0, req: 0 }
    runs.set(name, { out: run.out + (row.out ?? 0), req: run.req + (row.req ?? 0) })
  }
  const [top] = [...runs].sort(([, a], [, b]) => b.out - a.out || b.req - a.req)
  if (!top) return undefined
  return runs.size > 1 ? `${top[0]} +${runs.size - 1}` : top[0]
}

/** A part's share as `amountBadge` shows it with `shareOnly`: "24%", after what its requests ran on and a dot. */
function shareText(part: TimingAmounts, percent: number): string {
  const ran = useLabel(part.use)
  return ran === undefined ? `${percent}%` : `${ran} · ${percent}%`
}

/**
 * A part's amount at a row's end in the shown `measure` (see `shareBadge`), keyed `key`: its busy time or
 * its cost (see `costText`), muted, then a line filled to its share of the change's, the busy time or
 * the cost of the requests that can be priced, named for screen readers as "<share>% of the busy time" or
 * "<share>% of the cost". With `shareOnly`, the share in its place, as "24%", after what its requests
 * ran on and a dot when they are recorded (see `useLabel`), as "Opus max +1 · 24%". A
 * cost the rates can't give shows nothing: `null` keeps the row's layout.
 */
function amountBadge({
  key,
  part,
  breakdown,
  measure,
  shareOnly,
}: {
  key: string
  part: TimingAmounts
  breakdown: TimingBreakdown
  measure: TimeMeasure
  shareOnly: boolean
}): OrcaNode {
  const [amount, whole] = measure === 'busy' ? [part.ms, breakdown.ms] : [part.cost, breakdown.pricedCost]
  if (amount === undefined) return null
  const share = whole > 0 ? amount / whole : 0
  const what = measure === 'busy' ? 'busy time' : 'cost'
  const percent = progressPercent(share, 1)
  return shareBadge({
    key,
    text: shareOnly ? shareText(part, percent) : measure === 'busy' ? minuteDuration(amount) : costText(amount),
    share,
    label: `${percent}% of the ${what}`,
  })
}

/**
 * A button that opens every phase of the Spent view of `change` while any is collapsed, and collapses
 * them all once every one is open. It reads the phases as they show, so it follows phases opened or
 * collapsed by their chevrons too.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named "Expand
 * all phases" or "Collapse all phases" for screen readers, with the short tooltip "Expand all" or
 * "Collapse all", as the groups button's (see `groupsToggle`). Pressing it records the choice for each
 * phase in `state`, as pressing each phase's chevron would, so the list and the change's page show the
 * phases the same way. Phases without items, whose chevrons are disabled, don't count. Null until the
 * change's time is read, and for a change without a phase with items.
 *
 * Key: `<id>-phases-<change>`, after the change's key (see `changeKey`).
 */
export function phasesToggle({ id, change, state }: { id: string; change: Change; state: ChangeListState }): OrcaNode {
  const key = changeKey(change)
  const answer = timingOf(key)?.answer
  if (answer?.kind !== 'timing' || answer.breakdown.phases.length === 0) return null
  const { breakdown } = answer
  // Phases without items have nothing to open (see `treeNode`): it leaves them out.
  const phases = breakdown.phases.filter((phase) => phase.items.length > 0)
  if (phases.length === 0) return null
  const choices = read(state.phaseChoices)
  const collapse = phases.every((phase) => isPhaseOpen({ choices, key, breakdown, phase }))
  return (
    <IconButton
      key={`${id}-phases-${key}`}
      icon={collapse ? 'collapse' : 'expand'}
      label={collapse ? 'Collapse all phases' : 'Expand all phases'}
      tooltip={collapse ? 'Collapse all' : 'Expand all'}
      size="xs"
      variant="ghost"
      onPress={() => choosePhaseStates(key, Object.fromEntries(phases.map((phase) => [phase.phase ?? '', !collapse])))}
    />
  )
}

/** The mark of an artifact item by how the timing log says it was written (see `LeafMark`). */
const writeMarks: Readonly<Record<string, 'added' | 'changed'>> = { created: 'added', edited: 'changed' }

/**
 * The rows of a change's Spent view, under its artifact strip: what its time breakdown holds (see
 * `timingOf`), noted as shown so it is read (see `noteSpentView`). `labelStart` is where the change's
 * details start, as for `changeDetails`; `taskTitle` gives a task's first line by its id, '' for none.
 *
 * - Until the first answer, "Reading the time…", and after a read that failed with none before it,
 *   "Couldn't read the time: <reason>", muted, keyed `<id>-time-reading-<change>` and
 *   `<id>-time-error-<change>`, where a phase's name would start; "No timing log." for a change whose
 *   log is gone, keyed `<id>-time-none-<change>`.
 * - Otherwise each phase, a branch keyed
 *   `<id>-phase-<change>:<n>` (from 1) with its chevron `<id>-phase-chevron-<change>:<n>`, named "Expand
 *   <Phase>" or "Collapse <Phase>", and its amount `<id>-phase-amount-<change>:<n>` (see `amountBadge`).
 *   An open phase's items are its leaves, keyed `<id>-time-item-<change>:<n>:<i>` (from 1), with their
 *   amounts `<id>-time-amount-<change>:<n>:<i>`, beside a guide (`<id>-phase-children-<change>:<n>`,
 *   `<id>-phase-guide-<change>:<n>`, ending with a divider, `<id>-phase-end-<change>:<n>`, and a space,
 *   `<id>-phase-end-space-<change>:<n>`, see `treeNode`): a task with the done mark, its number, muted, and
 *   its first line; an artifact with a mark for how it was written, "+" created, "~" edited, "◇" for
 *   any other (see `writeMarks`), its file and, muted after a dot, how it was written; the rest, "After the last of these", muted, with no mark. A task ticked with the one before
 *   it shows "with <number>", muted, with no line. In the measure the Spent cells choose (see `shownMeasure`),
 *   while rows show an amount at their end; while they show nothing, each phase and item shows only its
 *   share of the busy time, as "24%", with its line (see `amountBadge`).
 * - Last, the change's wall time, the time from its first line to its last, drawn as an item is, under
 *   the phases' names, whatever rows show: a leaf keyed `<id>-wall-<change>` with no mark, "Wall time", muted, and the time,
 *   muted, at its end, keyed `<id>-wall-amount-<change>`, with no line.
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
  const rowAmount = read(state.rowAmount)
  const measure = shownMeasure(breakdown, rowAmount)
  // While rows show nothing at their end, the phases and items show only their shares of the busy time.
  const shareOnly = rowAmount === 'none'
  const choices = read(state.phaseChoices)

  const itemNode = (item: TimingItem, at: string, inset: number): OrcaNode[] => {
    const amount =
      item.kind === 'task' && item.with !== undefined
        ? shareBadge({ key: `${id}-time-amount-${at}`, text: `with ${item.with}` })
        : amountBadge({ key: `${id}-time-amount-${at}`, part: item, breakdown, measure, shareOnly })
    const common = { key: `${id}-time-item-${at}`, inset, inlinePrefix: true, trailing: amount }
    if (item.kind === 'task') {
      return treeNode({ ...common, lead: { mark: { done: true } }, prefix: item.id, text: taskTitle(item.id) })
    }
    if (item.kind === 'artifact') {
      const mark = { kind: writeMarks[item.op] ?? 'artifact' } as const
      return treeNode({ ...common, lead: { mark }, text: item.file, after: item.op })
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
      trailing: amountBadge({ key: `${id}-phase-amount-${key}:${n}`, part: phase, breakdown, measure, shareOnly }),
      children: {
        key: `${id}-phase-children-${key}:${n}`,
        guideKey: `${id}-phase-guide-${key}:${n}`,
        end: { key: `${id}-phase-end-${key}:${n}`, spaceKey: `${id}-phase-end-space-${key}:${n}` },
        // Said up front, so a collapsed phase without items shows its chevron disabled too.
        empty: phase.items.length === 0,
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return phase.items.flatMap((item, i) => itemNode(item, `${key}:${n}:${i + 1}`, markInset))
        },
      },
    })
  }

  // Where an open phase's items start, as `treeNode` places them beside its guide.
  const wall = treeNode({
    key: `${id}-wall-${key}`,
    inset: childInset(phaseInset + slot, 'mark'),
    inlinePrefix: true,
    lead: { mark: { kind: 'blank' } },
    prefix: 'Wall time',
    text: '',
    trailing: shareBadge({ key: `${id}-wall-amount-${key}`, text: minuteDuration(breakdown.wallMs) }),
  })
  return [...breakdown.phases.flatMap((phase, index) => phaseNode(phase, index + 1)), ...wall]
}
