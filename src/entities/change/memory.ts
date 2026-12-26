import { atom, derived, read, set } from 'orca'
import { readChangeKey } from './keys'
import { dataSource } from './source'

/**
 * What the panel remembers of one change, from the person's own presses alone: whether they showed
 * (true) or hid (false) its details, the groups they opened (true) or collapsed (false), by
 * `<title>\n<index>` (the index among the groups of that title, from 0), the tasks showing their
 * details, by `<n>:<i>`, the ith task of the nth shown group, from 1, the view chosen in its artifact
 * strip, by the entry's id (`tasks`, `artifacts` or `spent`), the artifact chosen in its Artifacts row,
 * by its id, such as `design`, the phases of its Spent view they opened (true) or collapsed
 * (false), by name, '' for the lines before its first phase, the branches of that view's footer they
 * opened or collapsed, by id (`models`, `tokens` or `wall`), and the sections of its proposal they opened or
 * collapsed, by `<title>\n<index>`, as its groups are, and the rows of its design (`design`): its sections, by
 * the same, and its decisions, by their section's `<title>\n<index>`, then `\n` and their own, which no title can be
 * taken for, as none holds a line break.
 * A choice the person never made has no
 * entry, so the change and its groups follow the current change and the current group, its view is
 * Tasks, its artifact the first it can show, its phases follow the phase that started last, its
 * footer's branches are collapsed, and its proposal's and its design's sections open, and
 * the design's decisions collapsed. A
 * memory saved before the strip had two levels can hold another view: read it with `changeView`.
 */
export type ChangeMemory = {
  details?: boolean
  groups?: Readonly<Record<string, boolean>>
  tasks?: readonly string[]
  view?: string
  artifact?: string
  phases?: Readonly<Record<string, boolean>>
  footer?: Readonly<Record<string, boolean>>
  sections?: Readonly<Record<string, boolean>>
  design?: Readonly<Record<string, boolean>>
}

/**
 * The view and the artifact a change's memory holds, as the strip shows them (see `ChangeMemory`). A
 * view saved before the strip had two levels reads as it shows now: `time` as `spent`, and an
 * artifact's id, such as `design`, as `artifacts` with that artifact, unless one is stored already.
 */
export function changeView({
  view,
  artifact,
}: ChangeMemory): Pick<ChangeMemory, 'view' | 'artifact'> {
  if (
    view === undefined
    || view === 'tasks'
    || view === 'artifacts'
    || view === 'spent'
  )
    return { view, artifact }
  if (view === 'time') return { view: 'spent', artifact }
  return { view: 'artifacts', artifact: artifact ?? view }
}

/**
 * What the panel remembers for the changes of one scope (see `shownScope`): each change's choices, by
 * its key (see `changeKey`), the tab the person chose last, by its id, none until they press one, the key of the change whose page was
 * left open, none while the Changes view shows, whether rows showed their busy times, written by a Spent
 * cell's info button before it chose for the whole panel (see `rowAmountChoice`) and read only until it
 * is pressed again. A `measure` an earlier version kept here for the Spent views is no longer read: they
 * follow `rowAmountChoice`.
 */
export type ScopeMemory = {
  changes: Readonly<Record<string, ChangeMemory>>
  tab?: string
  page?: string
  rowTimes?: boolean
}

/** What a Spent view's rows show: busy time or cost. */
export type TimeMeasure = 'busy' | 'cost'

/** What rows show at their end: their busy time, their cost, or neither. */
export type RowAmount = 'time' | 'cost' | 'none'

/**
 * What the changes', groups' and tasks' rows show at their end, chosen with a Spent cell's info button: one
 * choice for the whole panel, every list, page and set of changes, kept across panel runs and Orca restarts.
 * Null until the button is first pressed (see `rowAmount`).
 */
export const rowAmountChoice = atom<RowAmount | null>('rowAmount', null, {
  persist: 'plugin',
  version: 1,
})

/**
 * Whether the lists' rows show their changes' tasks, chosen with a list's Tasks cell's info button: one choice for
 * the whole panel, every list and set of changes, kept across panel runs and Orca restarts. They do until the button
 * is first pressed. A list with nothing to show in their place shows them whatever it says (see `rowEnd`).
 */
export const rowTasksChoice = atom<boolean>('rowTasks', true, {
  persist: 'plugin',
  version: 1,
})

/** What the panel remembers: each scope's memory, and the scopes from the one written last on. */
export type PanelMemory = {
  scopes: Readonly<Record<string, ScopeMemory>>
  recent: readonly string[]
}

/** The most scopes the panel remembers: a scope written after that many others is forgotten. */
export const rememberedScopes = 20

/**
 * The person's choices about the changes, kept across panel runs and Orca restarts. Orca unloads a
 * hidden panel, so without it every change would show as it starts again each time the panel shows.
 */
export const panelMemory = atom<PanelMemory>(
  'memory',
  { scopes: {}, recent: [] },
  { persist: 'plugin', version: 1 }
)

/**
 * The worktree focused in Orca, as its last context named it: Orca's id for it, when the context
 * gives one, and its branch; null while no worktree is focused, and undefined until the first context
 * arrives. `setup` keeps it current.
 */
export type FocusedWorktree = { id?: string; branch: string } | null
export const focusedWorktree = atom<FocusedWorktree | undefined>(undefined)

/**
 * Which changes show, as the panel remembers choices for them: `sample` for the sample changes,
 * `worktree:<id>` for a worktree's changes, by Orca's id for it, or `worktree-branch:<branch>` when its
 * context has no id; '' while the worktree's changes show but no worktree is known.
 */
export const shownScope = derived((): string => {
  if (read(dataSource) === 'sample') return 'sample'
  const focused = read(focusedWorktree)
  if (!focused) return ''
  return focused.id
    ? `worktree:${focused.id}`
    : `worktree-branch:${focused.branch}`
})

const emptyScope: ScopeMemory = { changes: {} }

/** What the panel remembers for the changes that show: nothing while no scope is known. */
export const shownMemory = derived((): ScopeMemory => {
  const scope = read(shownScope)
  return (scope && read(panelMemory).scopes[scope]) || emptyScope
})

/**
 * A change's memory with only the choices it holds, as plain JSON for Orca to store: no field left
 * undefined or empty. Null when it holds none, so it can go.
 */
function compact({
  details,
  groups,
  tasks,
  view,
  artifact,
  phases,
  footer,
  sections,
  design,
}: ChangeMemory): ChangeMemory | null {
  const memory: ChangeMemory = {
    ...(details === undefined ? {} : { details }),
    ...(groups && Object.keys(groups).length > 0 ? { groups } : {}),
    ...(tasks && tasks.length > 0 ? { tasks } : {}),
    ...(view ? { view } : {}),
    ...(artifact ? { artifact } : {}),
    ...(phases && Object.keys(phases).length > 0 ? { phases } : {}),
    ...(footer && Object.keys(footer).length > 0 ? { footer } : {}),
    ...(sections && Object.keys(sections).length > 0 ? { sections } : {}),
    ...(design && Object.keys(design).length > 0 ? { design } : {}),
  }
  return Object.keys(memory).length > 0 ? memory : null
}

/**
 * Replaces the shown scope's memory with what `update` makes of it, and moves the scope to the front
 * of the recent ones, forgetting those past `rememberedScopes`. Does nothing while no scope is known.
 */
function writeScope(update: (memory: ScopeMemory) => ScopeMemory): void {
  const scope = read(shownScope)
  if (scope === '') return
  const { scopes, recent } = read(panelMemory)
  const kept = [scope, ...recent.filter((item) => item !== scope)].slice(
    0,
    rememberedScopes
  )
  set(panelMemory, {
    scopes: {
      ...Object.fromEntries(
        kept
          .filter((item) => item !== scope && scopes[item])
          .map((item) => [item, scopes[item]])
      ),
      [scope]: update(scopes[scope] ?? emptyScope),
    },
    recent: kept,
  })
}

/**
 * Remembers, in one write, the choices each of `updates` makes of the change it is keyed by (see
 * `changeKey`), among the changes that show. A change left with no choice is forgotten. Call it from a
 * press, not while rendering.
 */
export function rememberChanges(
  updates: Readonly<Record<string, (memory: ChangeMemory) => ChangeMemory>>
): void {
  writeScope((memory) => {
    const changes = { ...memory.changes }
    for (const [key, update] of Object.entries(updates)) {
      const after = compact(update(changes[key] ?? {}))
      if (after) changes[key] = after
      else delete changes[key]
    }
    return { ...memory, changes }
  })
}

/** Remembers the choices `update` makes of the change keyed `key`, as `rememberChanges` does. */
export function rememberChange(
  key: string,
  update: (memory: ChangeMemory) => ChangeMemory
): void {
  rememberChanges({ [key]: update })
}

/**
 * Forgets the choices about the active changes or, with `archived`, the archived ones, among the
 * changes that show, that a read that worked no longer `found`, by key (see `changeKey`): all but the
 * change whose page shows, so its page shows them again if the change comes back. Writes only when it
 * forgets something, as each read calls it.
 */
export function forgetGone({
  found,
  archived,
}: {
  found: readonly string[]
  archived: boolean
}): void {
  const kept = new Set([...found, read(shownPage)])
  const gone = Object.keys(read(shownMemory).changes).filter(
    (key) => readChangeKey(key).archived === archived && !kept.has(key)
  )
  if (gone.length === 0) return
  writeScope((memory) => ({
    ...memory,
    changes: Object.fromEntries(
      Object.entries(memory.changes).filter(([key]) => !gone.includes(key))
    ),
  }))
}

/**
 * Remembers the tab the person chose last for the changes that show, by its id, which the panel's
 * navigation checks as it reads it back (see `shownTab`).
 */
export function rememberTab(tab: string): void {
  writeScope((memory) => ({ ...memory, tab }))
}

/**
 * The key of the change whose page was opened while no scope was known (see `shownScope`), before
 * Orca's first context named the worktree, for that context to place (see `placeOpenPage`); '' for none.
 */
const pageBeforeScope = atom('')

/**
 * The key (see `changeKey`) of the change whose page shows: the page left open among the changes that
 * show, kept for each scope across panel runs, Orca restarts, focus changes and data switches, so
 * each set of changes shows its own page again when it shows again. '' while the Changes view shows.
 */
export const shownPage = derived((): string =>
  read(shownScope) === ''
    ? read(pageBeforeScope)
    : (read(shownMemory).page ?? '')
)

/** Remembers `key` as the page left open in the shown scope; '' for none. */
function writePage(key: string): void {
  writeScope(({ page: _, ...memory }) =>
    key === '' ? memory : { ...memory, page: key }
  )
}

/**
 * Shows the page of the change keyed `key`, among the changes that show, in place of the list; ''
 * closes the page. Call it from a press, not while rendering.
 */
export function showPage(key: string): void {
  if (read(shownScope) === '') set(pageBeforeScope, key)
  else writePage(key)
}

/**
 * Moves the page left open from the change keyed `from` to the one keyed `to`, among the changes that show: the
 * same change, archived or brought back since, whose key that changed (see `changeKey`). The choices about it go
 * with it, in the same write: they name its groups and tasks by their titles and places, which its move leaves as
 * they were. Those `to` may have of its own stay only where `from` has none, so the page shows as it did. A read
 * calls it, once it finds where the change went.
 */
export function movePage(from: string, to: string): void {
  if (read(shownScope) === '') {
    set(pageBeforeScope, to)
    return
  }
  writeScope((memory) => {
    const { [from]: choices, ...changes } = memory.changes
    return {
      ...memory,
      changes: choices ? { ...changes, [to]: choices } : changes,
      page: to,
    }
  })
}

/**
 * Puts a page opened before any worktree was known (scope '') in the worktree now known, so the
 * first context, which names the worktree the panel opened on, doesn't close it.
 */
export function placeOpenPage(): void {
  const key = read(pageBeforeScope)
  set(pageBeforeScope, '')
  if (key !== '' && read(shownScope) !== '') writePage(key)
}
