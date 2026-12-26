import type { OrcaNode } from 'orca'
import { IconButton, read } from 'orca'
import type { RowAmount, TimeMeasure } from '../../entities/change'
import { changeKey, noteSpentView, timingOf } from '../../entities/change'
import type {
  Change,
  TimingAmounts,
  TimingBreakdown,
  TimingItem,
  TimingPhase,
  TimingUse,
} from '../../shared/openspec'
import {
  costOf,
  costText,
  minuteDuration,
  tokensText,
} from '../../shared/openspec'
import type { LeafMark } from '../../shared/ui'
import {
  childInset,
  endDivider,
  endDividerSpace,
  markWidth,
  mutedLine,
  progressPercent,
  shareBadge,
  slot,
  treeNode,
} from '../../shared/ui'
import { oneLine } from './document-view'
import { leftOut, pageRoom, rowNodes, rowsThatFit } from './room'
import type { ChangeListState } from './state'
import { chooseFooter, choosePhase, choosePhaseStates } from './state'

/**
 * The measure a change's Spent view shows, from what rows show at their end (see `ChangeListState.rowAmount`),
 * which a Spent cell's info button steps: the costs while they show costs, unless no request of the change
 * can be priced, else the busy times.
 */
export function shownMeasure(
  breakdown: TimingBreakdown,
  amount: RowAmount
): TimeMeasure {
  return amount === 'cost' && breakdown.anyPriced ? 'cost' : 'busy'
}

/**
 * A phase's name as its row shows it: capitalized, as "Apply", or "Before a phase" for the lines before the first. It
 * is cut as a document's titles are (see `oneLine`), as a log edited by hand can hold any.
 */
export function phaseName(phase: TimingPhase): string {
  const name = oneLine(phase.phase ?? '')
  return name === ''
    ? 'Before a phase'
    : name.charAt(0).toUpperCase() + name.slice(1)
}

/**
 * Whether a phase is open: as the person last left it (see `choosePhase`), by its name, otherwise only
 * while it is the phase that started last.
 */
function isPhaseOpen({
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

/** A model as its own row names it, its family and version: "Opus 5.5" for `claude-opus-5-5`, with or without a date after it; an id of another form as it is. */
function modelName(model: string): string {
  const [, major, minor] =
    /^claude-[a-z]+-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(model) ?? []
  if (major === undefined) return model
  return `${modelFamily(model)} ${minor === undefined ? major : `${major}.${minor}`}`
}

/** What a usage row ran on, in full: its model, its effort when recorded and "fast" for fast mode, as "Opus 5.5 high". */
export function runName({ model, effort, fast }: TimingUse): string {
  return [
    modelName(model),
    ...(effort ? [effort] : []),
    ...(fast ? ['fast'] : []),
  ].join(' ')
}

/**
 * What a part's requests ran on, for its row's end (see `amountBadge`): its usage rows (see `TimingUse`)
 * as model families and efforts, such as "Opus high", that with the most output tokens, then the most
 * requests, and "+<n>" for the n others, as "Opus max +1". `undefined` without usage rows.
 */
export function useLabel(use: readonly TimingUse[]): string | undefined {
  const runs = new Map<string, { out: number; req: number }>()
  for (const row of use) {
    const name = row.effort
      ? `${modelFamily(row.model)} ${row.effort}`
      : modelFamily(row.model)
    const run = runs.get(name) ?? { out: 0, req: 0 }
    runs.set(name, {
      out: run.out + (row.out ?? 0),
      req: run.req + (row.req ?? 0),
    })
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
  const [amount, whole] =
    measure === 'busy'
      ? [part.ms, breakdown.ms]
      : [part.cost, breakdown.pricedCost]
  if (amount === undefined) return null
  const share = whole > 0 ? amount / whole : 0
  const what = measure === 'busy' ? 'busy time' : 'cost'
  const percent = progressPercent(share, 1)
  return shareBadge({
    key,
    text: shareOnly
      ? shareText(part, percent)
      : measure === 'busy'
        ? minuteDuration(amount)
        : costText(amount),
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
export function phasesToggle({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  const key = changeKey(change)
  const answer = timingOf(key)?.answer
  if (answer?.kind !== 'timing' || answer.breakdown.phases.length === 0)
    return null
  const { breakdown } = answer
  // Phases without items have nothing to open (see `treeNode`): it leaves them out.
  const phases = breakdown.phases.filter((phase) => phase.items.length > 0)
  if (phases.length === 0) return null
  const choices = read(state.phaseChoices)
  const collapse = phases.every((phase) =>
    isPhaseOpen({ choices, key, breakdown, phase })
  )
  return (
    <IconButton
      key={`${id}-phases-${key}`}
      icon={collapse ? 'collapse' : 'expand'}
      label={collapse ? 'Collapse all phases' : 'Expand all phases'}
      tooltip={collapse ? 'Collapse all' : 'Expand all'}
      size="xs"
      variant="ghost"
      onPress={() =>
        choosePhaseStates(
          key,
          Object.fromEntries(
            phases.map((phase) => [phase.phase ?? '', !collapse])
          )
        )
      }
    />
  )
}

/** The branches of a Spent view's footer, by the ids their choices are remembered by (see `chooseFooter`). */
export type FooterBranch = 'models' | 'tokens' | 'wall'

/** Whether a branch of the footer of the change keyed `key` is open: only once the person opened it. */
function isFooterOpen(
  choices: Readonly<Record<string, boolean>>,
  key: string,
  branch: FooterBranch
): boolean {
  return choices[`${key}\n${branch}`] === true
}

/**
 * What a branch of the footer shows (see `spentFooter`): its name, `after` it, muted after a dot, and its
 * amount at the row's end, nothing when it has none; and its leaves, each with its text, what comes after
 * it, its amount, nothing when it isn't known, and its share, a fraction of 1 of what `of` names, such as
 * "cost".
 */
type FooterPart = {
  branch: FooterBranch
  name: string
  after?: string
  amount?: string
  of: string
  leaves: { text: string; after?: string; amount?: string; share: number }[]
}

/** `part` as a fraction of `whole`, 0 of nothing. */
const shareOf = (part: number, whole: number) => (whole > 0 ? part / whole : 0)

/**
 * What the change's requests ran on: a leaf for each model, effort and speed, that with the most output
 * tokens first, then the most requests, by its name (see `runName`) with its requests after it, as "Opus 5.5
 * high · 223 requests". A log records no time by model, so a leaf's amount is its output tokens, which
 * "Models" says; in the cost measure its cost, none when the rates can't price it, and its share that of
 * the requests that can be priced. With `shareOnly`, "Models" ends with what ran most (see `useLabel`).
 */
function modelsPart(
  breakdown: TimingBreakdown,
  measure: TimeMeasure,
  shareOnly: boolean
): FooterPart {
  const runs = [...breakdown.use].sort(
    (a, b) => (b.out ?? 0) - (a.out ?? 0) || (b.req ?? 0) - (a.req ?? 0)
  )
  const byCost = measure === 'cost'
  const whole = byCost
    ? breakdown.pricedCost
    : runs.reduce((sum, { out = 0 }) => sum + out, 0)
  const amountText = byCost ? costText : tokensText
  const amount = shareOnly ? useLabel(runs) : amountText(whole)
  return {
    branch: 'models',
    name: 'Models',
    ...(byCost ? {} : { after: 'output tokens' }),
    ...(amount === undefined ? {} : { amount }),
    of: byCost ? 'cost' : 'output tokens',
    leaves: runs.map((run) => {
      const { req = 0, out = 0 } = run
      const spent = byCost ? costOf([run]) : out
      return {
        text: runName(run),
        after: `${req} ${req === 1 ? 'request' : 'requests'}`,
        ...(spent === undefined ? {} : { amount: amountText(spent) }),
        share: shareOf(spent ?? 0, whole),
      }
    }),
  }
}

/** The kinds of token a request is billed for, by name, each as the counts of a usage row it takes. */
const tokenKinds: Readonly<
  Record<
    string,
    (row: TimingUse) => Pick<TimingUse, 'in' | 'out' | 'read' | 'w5m' | 'w1h'>
  >
> = {
  'Cache reads': ({ read = 0 }) => ({ read }),
  'Cache writes': ({ w5m = 0, w1h = 0 }) => ({ w5m, w1h }),
  Thinking: ({ think = 0 }) => ({ out: think }),
  // The output but for the thinking, which it includes.
  Answers: ({ out = 0, think = 0 }) => ({ out: Math.max(0, out - think) }),
  Input: (row) => ({ in: row.in ?? 0 }),
}

/**
 * What the change's tokens cost by kind (see `tokenKinds`), the most first: a leaf's count comes after its
 * name, as "Cache reads · 53M", and its amount is its cost, whatever rows show, as by their number the
 * tokens read from the cache, the cheapest, would leave the others nothing to see. The costs are those of the
 * requests that can be priced, and add up to theirs; with none, the leaves' amounts are their counts. A kind
 * under half a percent of the whole is left out, as is usual for the input that isn't cached.
 */
function tokensPart(
  breakdown: TimingBreakdown,
  shareOnly: boolean
): FooterPart {
  const byCost = breakdown.anyPriced
  const kinds = Object.entries(tokenKinds).map(([text, countsOf]) => {
    const rows = breakdown.use.map((row) => ({
      model: row.model,
      fast: row.fast,
      ...countsOf(row),
    }))
    const tokens = rows.reduce(
      (sum, row) =>
        sum
        + (row.in ?? 0)
        + (row.out ?? 0)
        + (row.read ?? 0)
        + (row.w5m ?? 0)
        + (row.w1h ?? 0),
      0
    )
    return {
      text,
      tokens,
      spent: byCost
        ? rows.reduce((sum, row) => sum + (costOf([row]) ?? 0), 0)
        : tokens,
    }
  })
  const whole = kinds.reduce((sum, { spent }) => sum + spent, 0)
  const amountText = byCost ? costText : tokensText
  return {
    branch: 'tokens',
    name: 'Tokens',
    ...(shareOnly ? {} : { amount: amountText(whole) }),
    of: byCost ? 'cost' : 'tokens',
    leaves: kinds
      .map(({ text, tokens, spent }) => ({
        text,
        ...(byCost ? { after: tokensText(tokens) } : {}),
        amount: amountText(spent),
        share: shareOf(spent, whole),
      }))
      .filter(({ share }) => share >= 0.005)
      .sort((a, b) => b.share - a.share),
  }
}

/**
 * The change's wall time, from its log's first line to its last, whatever rows show, and how much of it the
 * agent worked, as "Wall time · 61% busy": over 100% when sessions worked at once. Its leaves split it by
 * phase, in the phases' order, each with its busy time after its name, as "Explore · 22m busy".
 */
function wallPart({ ms, wallMs, phases }: TimingBreakdown): FooterPart {
  const busy =
    ms > wallMs
      ? Math.round(100 * shareOf(ms, wallMs))
      : progressPercent(shareOf(ms, wallMs), 1)
  return {
    branch: 'wall',
    name: 'Wall time',
    ...(wallMs > 0 ? { after: `${busy}% busy` } : {}),
    amount: minuteDuration(wallMs),
    of: 'wall time',
    leaves: phases.map((phase) => ({
      text: phaseName(phase),
      after: `${minuteDuration(phase.ms)} busy`,
      amount: minuteDuration(phase.wallMs),
      share: shareOf(phase.wallMs, wallMs),
    })),
  }
}

/**
 * The branches of a Spent view's footer (see `spentFooter`): "Models" (see `modelsPart`) and "Tokens" (see
 * `tokensPart`), both left out for a log that records no requests, and "Wall time" (see `wallPart`).
 */
function footerParts(
  breakdown: TimingBreakdown,
  measure: TimeMeasure,
  shareOnly: boolean
): FooterPart[] {
  const wall = wallPart(breakdown)
  if (breakdown.use.length === 0) return [wall]
  return [
    modelsPart(breakdown, measure, shareOnly),
    tokensPart(breakdown, shareOnly),
    wall,
  ]
}

/**
 * The end of a change's Spent view, under its phases, about the change as a whole: a divider across the
 * view, from the page's left edge to the right edge, then its branches, `parts` (see `footerParts`). Each is
 * drawn as a phase is, collapsed until the person opens it, and its leaves as items, with a bullet: a leaf ends
 * with its amount and a line filled to its share, named "<share>% of the <of>" for screen readers, or, with
 * `shareOnly`, with the share alone, as "69%", and with nothing when its amount isn't known. `counts` says how
 * many leaves of each branch fit (see `spentRoom`): a muted line under them counts the others.
 *
 * Keys: `<id>-footer-divider-<change>` and `<id>-footer-space-<change>` for the divider and the space after
 * it (see `endDivider`); for each branch, by its id, `<id>-<branch>-<change>`, `<id>-<branch>-chevron-<change>`
 * and `<id>-<branch>-amount-<change>` for its row, its chevron and its amount, `<id>-<branch>-children-<change>`,
 * `<id>-<branch>-guide-<change>`, `<id>-<branch>-end-<change>` and `<id>-<branch>-end-space-<change>` for what
 * an open one draws (see `treeNode`), `<id>-<branch>-leaf-<change>:<n>` and
 * `<id>-<branch>-leaf-amount-<change>:<n>` for its nth leaf (from 1) and its amount, and
 * `<id>-<branch>-rows-left-<change>` for the line about the leaves left out.
 */
function spentFooter({
  id,
  key,
  choices,
  parts,
  counts,
  shareOnly,
}: {
  id: string
  key: string
  choices: Readonly<Record<string, boolean>>
  parts: readonly FooterPart[]
  counts: readonly number[]
  shareOnly: boolean
}): OrcaNode[] {
  const partNode = (
    { branch, name, after, amount, of, leaves }: FooterPart,
    shown: number
  ): OrcaNode[] => {
    const keyOf = (part: string) => `${id}-${branch}-${part}-${key}`
    const open = isFooterOpen(choices, key, branch)
    const leafNode = (
      leaf: FooterPart['leaves'][number],
      n: number,
      markInset: number
    ): OrcaNode[] => {
      const percent = progressPercent(leaf.share, 1)
      return treeNode({
        key: `${keyOf('leaf')}:${n}`,
        inset: markInset,
        inlinePrefix: true,
        lead: { mark: { kind: 'bullet' } },
        text: leaf.text,
        ...(leaf.after === undefined ? {} : { after: leaf.after }),
        trailing:
          leaf.amount === undefined
            ? null
            : shareBadge({
                key: `${keyOf('leaf-amount')}:${n}`,
                text: shareOnly ? `${percent}%` : leaf.amount,
                share: leaf.share,
                label: `${percent}% of the ${of}`,
              }),
      })
    }
    return treeNode({
      key: `${id}-${branch}-${key}`,
      inlinePrefix: true,
      lead: {
        chevron: {
          key: keyOf('chevron'),
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${name}`,
          onToggle: () => chooseFooter(key, branch, !open),
        },
      },
      text: name,
      ...(after === undefined ? {} : { after }),
      trailing:
        amount === undefined
          ? null
          : shareBadge({ key: keyOf('amount'), text: amount }),
      children: {
        key: keyOf('children'),
        guideKey: keyOf('guide'),
        end: { key: keyOf('end'), spaceKey: keyOf('end-space') },
        empty: leaves.length === 0,
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return [
            ...leaves
              .slice(0, shown)
              .flatMap((leaf, i) => leafNode(leaf, i + 1, markInset)),
            ...leftOut({
              key: keyOf('rows-left'),
              inset: markInset + markWidth,
              count: leaves.length - shown,
              noun: 'row',
            }),
          ]
        },
      },
    })
  }

  return [
    endDivider(`${id}-footer-divider-${key}`),
    endDividerSpace(`${id}-footer-space-${key}`),
    ...parts.flatMap((part, i) => partNode(part, counts[i])),
  ]
}

/**
 * What the rows of a Spent view draw at most, as Orca counts a layout (see `rowsThatFit`): a phase's, an item's, that
 * of a task ticked with the one before it, which has no line to fill, a branch's of the footer and its leaf's, and the
 * footer's divider with the space after it. With long texts, a row counts for more (see `rowNodes`).
 */
export const spentNodes = {
  phase: 17,
  item: 22,
  tickedWith: 16,
  branch: 13,
  leaf: 22,
  divider: 3,
}

/** What an item's row says, as `treeNode` takes it. */
type ItemLabel = { prefix?: string; text: string; after?: string }

/**
 * How many items of each phase a Spent view draws, or `undefined` for a phase left out itself, and how many leaves of
 * each branch of its footer, `parts`, for all of it to fit in a layout (see `rowsThatFit`), and how many of the phases
 * it draws are open. The footer's leaves get their room first, then the items of the latest phase, which is never left
 * out. `itemLabel` gives what an item's row says, and `isOpen` which branches and phases are open. With `shareOnly`,
 * the rows of the phases and the items end with what they ran on (see `shareText`), whose names can be long.
 */
function spentRoom({
  key,
  breakdown,
  parts,
  itemLabel,
  shareOnly,
  isOpen,
}: {
  key: string
  breakdown: TimingBreakdown
  parts: readonly FooterPart[]
  itemLabel: (item: TimingItem) => ItemLabel
  shareOnly: boolean
  isOpen: {
    part: (branch: FooterBranch) => boolean
    phase: (phase: TimingPhase) => boolean
  }
}): { items: (number | undefined)[]; leaves: number[]; openPhases: number } {
  const ranOn = ({ use }: TimingAmounts) =>
    shareOnly ? useLabel(use) : undefined
  const itemNodes = (item: TimingItem) => {
    const tickedWith = item.kind === 'task' ? item.with : undefined
    return rowNodes({
      row: 'leaf',
      nodes: tickedWith === undefined ? spentNodes.item : spentNodes.tickedWith,
      texts: [...Object.values(itemLabel(item)), tickedWith ?? ranOn(item)],
      key,
    })
  }
  const phases = breakdown.phases.map((phase) => ({
    // A branch's name is in its chevron's name too.
    own: rowNodes({
      row: 'branch',
      nodes: spentNodes.phase,
      texts: [phaseName(phase), phaseName(phase), ranOn(phase)],
      key,
    }),
    rows: isOpen.phase(phase)
      ? phase.items.map((item) => ({ nodes: itemNodes(item) }))
      : [],
    first: phase.phase === breakdown.current,
  }))
  const footer = parts.map(({ branch, name, after, amount, leaves }) => ({
    own: rowNodes({
      row: 'branch',
      nodes: spentNodes.branch,
      texts: [name, name, after, amount],
      key,
    }),
    rows: isOpen.part(branch)
      ? leaves.map((leaf) => ({
          nodes: rowNodes({
            row: 'leaf',
            nodes: spentNodes.leaf,
            texts: [leaf.text, leaf.after, leaf.amount],
            key,
          }),
        }))
      : [],
    first: true,
  }))
  const counts = rowsThatFit(
    [...footer, ...phases],
    pageRoom() - spentNodes.divider
  )
  const items = counts.slice(footer.length)
  return {
    items,
    leaves: counts.slice(0, footer.length).map((shown) => shown ?? 0),
    openPhases: items.filter(
      (shown, i) => shown !== undefined && phases[i].rows.length > 0
    ).length,
  }
}

/**
 * The rows of a change's Spent view, under its artifact strip: what its time breakdown holds (see
 * `timingOf`), noted as shown so it is read (see `noteSpentView`). `taskTitle` gives a task's first line by its id, '' for none.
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
 *   `<id>-phase-end-space-<change>:<n>`, see `treeNode`, but for the last phase, which the
 *   footer's divider ends): a task with the done mark, its number, muted, and
 *   its first line; an artifact with a bullet, its file and, muted after a dot, how it was written, as
 *   "proposal.md · created"; the rest, "After the last of these", muted, with no mark. A task ticked with the one before
 *   it shows "with <number>", muted, with no line. In the measure the Spent cells choose (see `shownMeasure`),
 *   while rows show an amount at their end; while they show nothing, each phase and item shows only its
 *   share of the busy time, as "24%", with its line (see `amountBadge`).
 * - Last, a footer about the change as a whole, under a divider across the view: its models, its tokens and
 *   its wall time, a branch each (see `spentFooter`).
 *
 * Where a layout doesn't take the items of all the open phases, each phase shows its first ones, the latest phase
 * before the others (see `spentRoom`), and under them a muted line, keyed `<id>-items-left-<change>:<n>`, counts the
 * rest, from where their text starts: "13 items aren't shown. Collapse other phases to make room.", the last part only
 * while another phase is open. A log of so many phases that their rows don't fit has the last ones left out too, but
 * never the latest, counted under the others in a line keyed `<id>-phases-left-<change>`, with the same last part while
 * a phase is open.
 *
 * Phases start as the groups do and items as the tasks, so the view lines up with the Tasks view.
 */
export function spentView({
  id,
  change,
  state,
  taskTitle,
}: {
  id: string
  change: Change
  state: ChangeListState
  taskTitle: (taskId: string) => string
}): OrcaNode[] {
  const key = changeKey(change)
  noteSpentView(key, change.busyMs)
  const data = timingOf(key)
  const answer = data?.answer
  if (!answer) {
    return data?.error
      ? [
          mutedLine(
            `${id}-time-error-${key}`,
            slot,
            `Couldn't read the time: ${data.error}`
          ),
        ]
      : [mutedLine(`${id}-time-reading-${key}`, slot, 'Reading the time…')]
  }
  if (answer.kind !== 'timing')
    return [mutedLine(`${id}-time-none-${key}`, slot, 'No timing log.')]
  const { breakdown } = answer
  const rowAmount = read(state.rowAmount)
  const measure = shownMeasure(breakdown, rowAmount)
  // While rows show nothing at their end, the phases and items show only their shares of the busy time.
  const shareOnly = rowAmount === 'none'
  const choices = read(state.phaseChoices)

  const itemLabel = (item: TimingItem): ItemLabel => {
    if (item.kind === 'task')
      return { prefix: item.id, text: taskTitle(item.id) }
    if (item.kind === 'artifact')
      return { text: oneLine(item.file), after: item.op }
    return { prefix: 'After the last of these', text: '' }
  }
  const itemMarks: Readonly<Record<TimingItem['kind'], LeafMark>> = {
    task: { done: true },
    artifact: { kind: 'bullet' },
    rest: { kind: 'blank' },
  }
  const itemNode = (
    item: TimingItem,
    at: string,
    inset: number
  ): OrcaNode[] => {
    const amountKey = `${id}-time-amount-${at}`
    return treeNode({
      key: `${id}-time-item-${at}`,
      inset,
      inlinePrefix: true,
      lead: { mark: itemMarks[item.kind] },
      ...itemLabel(item),
      trailing:
        item.kind === 'task' && item.with !== undefined
          ? shareBadge({ key: amountKey, text: `with ${item.with}` })
          : amountBadge({
              key: amountKey,
              part: item,
              breakdown,
              measure,
              shareOnly,
            }),
    })
  }

  const isOpen = (phase: TimingPhase) =>
    isPhaseOpen({ choices, key, breakdown, phase })
  const footerChoices = read(state.footerChoices)
  const parts = footerParts(breakdown, measure, shareOnly)
  const { items, leaves, openPhases } = spentRoom({
    key,
    breakdown,
    parts,
    itemLabel,
    shareOnly,
    isOpen: {
      part: (branch) => isFooterOpen(footerChoices, key, branch),
      phase: isOpen,
    },
  })

  const phaseNode = (
    phase: TimingPhase,
    n: number,
    shown: number
  ): OrcaNode[] => {
    const open = isOpen(phase)
    const name = phaseName(phase)
    return treeNode({
      key: `${id}-phase-${key}:${n}`,
      lead: {
        chevron: {
          key: `${id}-phase-chevron-${key}:${n}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${name}`,
          onToggle: () => choosePhase(key, phase.phase ?? '', !open),
        },
      },
      text: name,
      trailing: amountBadge({
        key: `${id}-phase-amount-${key}:${n}`,
        part: phase,
        breakdown,
        measure,
        shareOnly,
      }),
      children: {
        key: `${id}-phase-children-${key}:${n}`,
        guideKey: `${id}-phase-guide-${key}:${n}`,
        // The last phase's divider would stand right on the footer's: that one alone.
        ...(n === breakdown.phases.length
          ? {}
          : {
              end: {
                key: `${id}-phase-end-${key}:${n}`,
                spaceKey: `${id}-phase-end-space-${key}:${n}`,
              },
            }),
        // Said up front, so a collapsed phase without items shows its chevron disabled too.
        empty: phase.items.length === 0,
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return [
            ...phase.items
              .slice(0, shown)
              .flatMap((item, i) =>
                itemNode(item, `${key}:${n}:${i + 1}`, markInset)
              ),
            ...leftOut({
              key: `${id}-items-left-${key}:${n}`,
              inset: markInset + markWidth,
              count: phase.items.length - shown,
              noun: 'item',
              others: openPhases > 1 ? 'phases' : undefined,
            }),
          ]
        },
      },
    })
  }

  return [
    ...items.flatMap((shown, index) =>
      shown === undefined
        ? []
        : phaseNode(breakdown.phases[index], index + 1, shown)
    ),
    ...leftOut({
      key: `${id}-phases-left-${key}`,
      inset: slot,
      count: items.filter((shown) => shown === undefined).length,
      noun: 'phase',
      others: openPhases > 0 ? 'phases' : undefined,
    }),
    ...spentFooter({
      id,
      key,
      choices: footerChoices,
      parts,
      counts: leaves,
      shareOnly,
    }),
  ]
}
