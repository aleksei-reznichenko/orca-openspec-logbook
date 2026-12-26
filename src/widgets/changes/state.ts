import type { ReadonlyAtom } from 'orca'
import { derived, read, set } from 'orca'
import type { ChangeMemory, RowAmount } from '../../entities/change'
import {
  changeView,
  rememberChange,
  rememberChanges,
  rowAmountChoice,
  rowAmountText,
  rowTasksChoice,
  shownMemory,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'

/**
 * What a change list remembers, read from the person's choices for the changes that show (see
 * `shownMemory`), which last across panel runs and Orca restarts: the changes whose details the person
 * showed (true) or hid (false) themselves, by `<change>`, the task groups the person opened (true) or collapsed (false)
 * themselves, by `<change>\n<title>\n<index>` (see `groupKey`), and the tasks showing their details,
 * as `<change>:<n>:<i>` for the ith task of the nth shown group, the view the person chose for each
 * change in its artifact strip and the artifact chosen in its Artifacts row, both by `<change>` (see
 * `chooseView` and `chooseArtifact`), what rows show at their end and the Spent views measure (see `rowAmount`), the phases of
 * Spent views the person opened (true) or collapsed (false), by `<change>\n<phase>` (see `choosePhase`), and the
 * branches of Spent views' footers they opened or collapsed, by `<change>\n<branch>` (see `chooseFooter`), and the
 * sections of proposals they opened or collapsed, by `<change>\n<title>\n<index>` (see `chooseSection`), and
 * the rows of designs, by `<change>\n` and the row's id (see `chooseDesignRows`). `<change>` is the change's key (see
 * `changeKey`), so an active and an archived change in folders of the same name each keep their own.
 * Changes missing from `detailChoices` follow the current change, and groups missing from
 * `groupChoices` the current group, so a list nobody has touched shows the work to do next, and
 * changes missing from `views` show Tasks, and those missing from `artifacts` their first artifact.
 *
 * The list and the change pages share one, so a change shows the same choices in both. They change
 * only through the functions below, which remember them.
 */
export type ChangeListState = {
  detailChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
  groupChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
  taskDetails: ReadonlyAtom<readonly string[]>
  views: ReadonlyAtom<Readonly<Record<string, string>>>
  artifacts: ReadonlyAtom<Readonly<Record<string, string>>>
  rowAmount: ReadonlyAtom<RowAmount>
  phaseChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
  footerChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
  sectionChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
  designChoices: ReadonlyAtom<Readonly<Record<string, boolean>>>
}

/** The remembered changes, by key, with their choices. */
const rememberedChanges = (): [string, ChangeMemory][] =>
  Object.entries(read(shownMemory).changes)

/** A change list's state, read from what the panel remembers. Create it once, outside rendering. */
export function changeListState(): ChangeListState {
  return {
    detailChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { details }]) =>
          details === undefined ? [] : [[key, details]]
        )
      )
    ),
    groupChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { groups = {} }]) =>
          Object.entries(groups).map(([group, open]) => [
            `${key}\n${group}`,
            open,
          ])
        )
      )
    ),
    taskDetails: derived(() =>
      rememberedChanges().flatMap(([key, { tasks = [] }]) =>
        tasks.map((task) => `${key}:${task}`)
      )
    ),
    views: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, memory]) => {
          const { view } = changeView(memory)
          return view ? [[key, view]] : []
        })
      )
    ),
    artifacts: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, memory]) => {
          const { artifact } = changeView(memory)
          return artifact ? [[key, artifact]] : []
        })
      )
    ),
    rowAmount: derived(() => rowAmount()),
    phaseChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { phases = {} }]) =>
          Object.entries(phases).map(([phase, open]) => [
            `${key}\n${phase}`,
            open,
          ])
        )
      )
    ),
    footerChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { footer = {} }]) =>
          Object.entries(footer).map(([branch, open]) => [
            `${key}\n${branch}`,
            open,
          ])
        )
      )
    ),
    sectionChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { sections = {} }]) =>
          Object.entries(sections).map(([section, open]) => [
            `${key}\n${section}`,
            open,
          ])
        )
      )
    ),
    designChoices: derived(() =>
      Object.fromEntries(
        rememberedChanges().flatMap(([key, { design = {} }]) =>
          Object.entries(design).map(([row, open]) => [`${key}\n${row}`, open])
        )
      )
    ),
  }
}

/** Shows (true) or hides (false) the details of each change in `choices`, by its key, as the person chose. */
export function chooseDetails(
  choices: Readonly<Record<string, boolean>>
): void {
  rememberChanges(
    Object.fromEntries(
      Object.entries(choices).map(([key, details]) => [
        key,
        (memory: ChangeMemory) => ({ ...memory, details }),
      ])
    )
  )
}

/**
 * Opens (true) or collapses (false) each group in `groups` of the change keyed `key`, by
 * `<title>\n<index>`, as the person chose, and keeps its other groups as they were.
 */
export function chooseGroupStates(
  key: string,
  groups: Readonly<Record<string, boolean>>
): void {
  rememberChange(key, (memory) => ({
    ...memory,
    groups: { ...memory.groups, ...groups },
  }))
}

/** Opens (true) or collapses (false) the phases of the Spent view of the change keyed `key`, by their names, at once. */
export function choosePhaseStates(
  key: string,
  phases: Readonly<Record<string, boolean>>
): void {
  rememberChange(key, (memory) => ({
    ...memory,
    phases: { ...memory.phases, ...phases },
  }))
}

/** Shows the details of the task `task`, as `<n>:<i>`, of the change keyed `key`, or hides them while they show. */
export function toggleTaskDetails(key: string, task: string): void {
  rememberChange(key, ({ tasks = [], ...memory }) => ({
    ...memory,
    tasks: tasks.includes(task)
      ? tasks.filter((item) => item !== task)
      : [...tasks, task],
  }))
}

/**
 * What rows show at their end: the person's choice for the whole panel (see `rowAmountChoice`), or, until
 * they first make one, the busy times where they showed them for the changes that show before it was one
 * choice, and nothing elsewhere.
 */
export function rowAmount(): RowAmount {
  return read(rowAmountChoice) ?? (read(shownMemory).rowTimes ? 'time' : 'none')
}

/**
 * What rows end with: whether their tasks show, a count and its progress line, and the amount, before the count while
 * the tasks show, and in place of the line while they don't (see `changeStatus`). `kept` says that the tasks show though
 * the person hid them, as nothing could take their place (see `rowEnd`).
 */
export type RowEnd = { tasks: boolean; amount: RowAmount; kept?: true }

/** The amount that rows show in place of their tasks: what they show beside them, or busy times where that is nothing. */
function amountAlone(): Exclude<RowAmount, 'none'> {
  const amount = rowAmount()
  return amount === 'none' ? 'time' : amount
}

/**
 * Whether a list of `listed` can hide its tasks: only once some change's row would have an amount in their place, a cost
 * while rows show costs, else a busy time. A log has neither while its lines hold no time yet, as when its session has
 * just started, and no cost where the rates price none of its requests. The Tasks cell has its button only then.
 */
export function canHideTasks(listed: readonly Change[]): boolean {
  const amount = amountAlone()
  return listed.some((change) => rowAmountText(amount, [change]) !== undefined)
}

/**
 * What the rows of a list of `listed` end with, and the Sessions footer's with the Active tab's list. Their tasks show
 * unless the person hid them (see `rowTasksChoice`), and also then where nothing could take their place (see
 * `canHideTasks`), which `kept` says. While they are hidden, rows set to show no amount show their busy times. This is
 * worked out here and never stored, so showing the tasks again brings back what rows showed before (see `rowAmount`). A
 * change's page always shows its tasks, so it doesn't ask.
 */
export function rowEnd(listed: readonly Change[]): RowEnd {
  if (read(rowTasksChoice)) return { tasks: true, amount: rowAmount() }
  if (!canHideTasks(listed))
    return { tasks: true, amount: rowAmount(), kept: true }
  return { tasks: false, amount: amountAlone() }
}

/** Hides the tasks of the lists' rows, or shows them again, from a list's Tasks cell's info button (see `rowTasksChoice`). */
export function toggleRowTasks(): void {
  set(rowTasksChoice, !read(rowTasksChoice))
}

/** The order a Spent cell's info button steps through what rows show (see `stepRowAmount`). */
const rowAmountOrder: readonly RowAmount[] = ['none', 'time', 'cost']

/**
 * What rows that end with `end` show after its amount, at the next press of a Spent cell's info button: none, time,
 * cost, then none again, or, while the person has their tasks hidden, time and cost in turn, also where the list keeps
 * them: none would show times there, in place of the tasks.
 */
export function nextRowAmount({ tasks, amount, kept }: RowEnd): RowAmount {
  const steps =
    tasks && !kept
      ? rowAmountOrder
      : rowAmountOrder.filter((step) => step !== 'none')
  return steps[(steps.indexOf(amount) + 1) % steps.length] ?? 'none'
}

/**
 * Steps what the rows show at their end, the changes', their groups' and their tasks', in the lists and on
 * the changes' pages: from nothing to their busy times, then their costs, then nothing again, which the button over
 * rows with their tasks hidden skips (see `nextRowAmount`). One choice for the whole panel, from any Spent cell's info
 * button, whose rows end with `end`, kept across panel runs and Orca restarts.
 */
export function stepRowAmount(end: RowEnd): void {
  set(rowAmountChoice, nextRowAmount(end))
}

/**
 * Shows the view `view` of the change keyed `key`, by its entry's id in the change's artifact strip,
 * `tasks`, `artifacts` or `spent`, as the person chose on the change's page. The
 * artifact chosen in its Artifacts row stays, so Artifacts shows it again, even one saved as the view
 * before the strip had two levels (see `changeView`).
 */
export function chooseView(key: string, view: string): void {
  rememberChange(key, (memory) => ({ ...memory, ...changeView(memory), view }))
}

/**
 * Shows the artifact `artifact` of the change keyed `key`, by its id, such as `design`, in its
 * Artifacts row, and so its Artifacts view, as the person chose on its page.
 */
export function chooseArtifact(key: string, artifact: string): void {
  rememberChange(key, (memory) => ({ ...memory, view: 'artifacts', artifact }))
}

/**
 * Opens (true) or collapses (false) the phase `phase` of the Spent view of the change keyed `key`, by its
 * name, '' for the lines before its first phase, as the person chose, and keeps its other phases as they
 * were.
 */
export function choosePhase(key: string, phase: string, open: boolean): void {
  rememberChange(key, (memory) => ({
    ...memory,
    phases: { ...memory.phases, [phase]: open },
  }))
}

/**
 * Opens (true) or collapses (false) the branch `branch` of the footer of the Spent view of the change keyed
 * `key`, by its id, such as `models`, as the person chose, and keeps its other branches as they were.
 */
export function chooseFooter(key: string, branch: string, open: boolean): void {
  rememberChange(key, (memory) => ({
    ...memory,
    footer: { ...memory.footer, [branch]: open },
  }))
}

/**
 * Opens (true) or collapses (false) the section `section` of the proposal of the change keyed `key`, by
 * `<title>\n<index>` (the index among the sections of that title, from 0), as the person chose, and keeps its other
 * sections as they were.
 */
export function chooseSection(
  key: string,
  section: string,
  open: boolean
): void {
  chooseSectionStates(key, { [section]: open })
}

/** Opens (true) or collapses (false) the sections of the proposal of the change keyed `key`, by their ids, at once. */
export function chooseSectionStates(
  key: string,
  sections: Readonly<Record<string, boolean>>
): void {
  rememberChange(key, (memory) => ({
    ...memory,
    sections: { ...memory.sections, ...sections },
  }))
}

/**
 * Opens (true) or collapses (false) rows of the design of the change keyed `key`, by their ids, at once, as the person
 * chose, and keeps its other rows as they were: a section by `<title>\n<index>`, a decision by its section's id and
 * then `\n<title>\n<index>`, each index among the rows of that title in the same place, from 0.
 */
export function chooseDesignRows(
  key: string,
  rows: Readonly<Record<string, boolean>>
): void {
  rememberChange(key, (memory) => ({
    ...memory,
    design: { ...memory.design, ...rows },
  }))
}
