import { env } from 'node:process'
import { localDate } from '../entities/change'
import type {
  ArtifactStatus,
  Change,
  ChatsAnswer,
  EarlierChat,
  HookState,
  OpenChat,
  PluginOrigin,
  Task,
  TaskGroup,
  VersionsAnswer,
} from '../shared/openspec'

// Changes for tests, as the worker would read them.

export function task(id: string, done: boolean, text = `Task ${id}`): Task {
  return { id, done, text }
}

export function group(title: string, ...tasks: Task[]): TaskGroup {
  return { title, tasks }
}

export function artifacts({
  proposal,
  specs,
  design,
  tasks,
}: Record<'proposal' | 'specs' | 'design' | 'tasks', ArtifactStatus>) {
  return [
    { id: 'proposal', status: proposal },
    { id: 'specs', status: specs },
    { id: 'design', status: design },
    { id: 'tasks', status: tasks },
  ]
}

/** A change with `groups`, its counts and status worked out as the CLI would. */
export function change(
  name: string,
  groups: TaskGroup[] = [],
  states = artifacts({
    proposal: 'done',
    specs: 'done',
    design: 'done',
    tasks: 'done',
  })
): Change {
  const tasks = groups.flatMap((item) => item.tasks)
  const completedTasks = tasks.filter((item) => item.done).length
  const totalTasks = tasks.length
  const status =
    totalTasks === 0
      ? 'no-tasks'
      : completedTasks === totalTasks
        ? 'complete'
        : 'in-progress'
  return {
    name,
    completedTasks,
    totalTasks,
    lastModified: new Date().toISOString(),
    status,
    artifacts: states,
    taskGroups: groups,
  }
}

/** An archived change, named as its folder is: usually with its date first. */
export function archived(name: string, groups: TaskGroup[] = []): Change {
  return { ...change(name, groups), archived: true }
}

/**
 * Runs the calling test file's local times in Europe/Kyiv, UTC+2 in winter, whatever the machine's
 * zone, so the days and hours of archive times are known. Call it at the top of the file: `node --test`
 * runs each file in a process of its own, so other files keep the machine's zone.
 */
export function pinTimeZone(): void {
  env.TZ = 'Europe/Kyiv'
}

/** `local`, as `YYYY-MM-DDTHH:MM` in the local time zone (see `pinTimeZone`), as an ISO time. */
export function localTime(local: string): string {
  return new Date(local).toISOString()
}

/**
 * The local calendar date `days` before today, as `YYYY-MM-DD`, as the CLI writes `created:`. Not the
 * first ten characters of an ISO time, which are UTC's day: the panel counts the days from `created:` to
 * a local day (see `changeTime`), so those would be a day off for the hours the two days differ.
 */
export function localDaysAgo(days: number): string {
  const day = new Date()
  day.setDate(day.getDate() - days)
  return localDate(day)
}

/**
 * A change being applied, `add-data-worker`: six tasks in three groups, the first `checked` of them
 * checked. By default those are group 1's, so group 2 is the current one.
 */
export function worker(checked = 2): Change {
  const done = (n: number) => n <= checked
  return change('add-data-worker', [
    group('1. Worker entry', task('1.1', done(1)), task('1.2', done(2))),
    group('2. Load changes', task('2.1', done(3)), task('2.2', done(4))),
    group('3. Wire Refresh', task('3.1', done(5)), task('3.2', done(6))),
  ])
}

/** Six archived changes, newest first. */
export const sixArchived = () =>
  [
    '2026-12-17-f',
    '2026-12-16-d',
    '2026-12-16-e',
    '2026-12-15-b',
    '2026-12-15-c',
    '2026-12-14-a',
  ].map((name) => archived(name, [group('1. Work', task('1.1', true))]))

// Versions, as the worker would find them (see src/installer/).

/** The hook, installed at `version` and turned on. */
export const hookAt = (version: string): HookState => ({
  kind: 'installed',
  version,
})

/**
 * The worker's answer to `openspec.versions`: `latest`, the latest release, or null for a failed check, the
 * plugin installed from its Git URL and the hook at 0.5.0 unless given, with the commands each state has.
 */
export function versions(
  latest: string | null,
  {
    origin = 'git',
    hook = hookAt('0.5.0'),
  }: { origin?: PluginOrigin; hook?: HookState } = {}
): VersionsAnswer {
  const install = [
    'claude plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook',
  ]
  const update = [
    'claude plugin marketplace update openspec-logbook',
    'claude plugin update openspec-timing@openspec-logbook --scope user',
  ]
  const byState = {
    installed: update,
    missing: install,
    'no-claude': install,
    off: [],
    unknown: [],
  }
  return {
    origin,
    hook,
    commands: {
      plugin:
        origin === 'git'
          ? ['orca plugin update arigalil.openspec-logbook']
          : [],
      hook: byState[hook.kind],
    },
    latest,
  }
}

// Chats, as the worker would find them (see `listChats` in src/worker.ts).

/** An open chat titled "Chat <id>", idle and with no change unless `more` says. */
export const openChat = (
  id: string,
  more: Partial<OpenChat> = {}
): OpenChat => ({
  id,
  title: `Chat ${id}`,
  status: 'idle',
  changes: [],
  moreChanges: 0,
  ...more,
})

/** A closed chat titled "Chat <id>", last active `hours` ago, that worked on the changes keyed `changes`. */
export const earlierChat = (
  id: string,
  hours: number,
  ...changes: string[]
): EarlierChat => ({
  id,
  title: `Chat ${id}`,
  activeAt: Date.now() - hours * 3_600_000,
  changes,
  moreChanges: 0,
})

/** The answer to `openspec.chats` that lists `open` and `earlier`, and leaves none out unless `more` says. */
export const chatsAnswer = (
  open: OpenChat[],
  earlier: EarlierChat[] = [],
  more: Partial<Extract<ChatsAnswer, { kind: 'chats' }>> = {}
): Extract<ChatsAnswer, { kind: 'chats' }> => ({
  kind: 'chats',
  open,
  openCount: open.length,
  needYou: open.filter(({ status }) => status === 'needs-you').length,
  earlier,
  earlierCount: earlier.length,
  ...more,
})

// What Orca tells the panel of its workspaces and their agents.

/** The context Orca sends as it focuses the workspace `id`. */
export const focus = (id: string) => ({
  context: { workspaceId: id, branch: id, displayName: id, terminals: [] },
})

/**
 * What Orca says of the agent of the session `sessionId`: in the workspace `at`, "workspace-main" unless given, or
 * with '' in one it doesn't name.
 */
export const agentEvent = (
  sessionId: string,
  state: 'working' | 'waiting' | 'done',
  at: string | undefined = 'workspace-main'
) => ({
  workspaceId: null,
  ...(at === '' ? {} : { workspaceListId: at }),
  paneKey: 'pane',
  state,
  receivedAt: Date.now(),
  sessionId,
})

/**
 * The most chats the Sessions footer lists, each on `changes`, three at most, with lines that count what was left out.
 * With a `title`, each chat has that one.
 */
export function mostChats(changes: string[], title?: string): ChatsAnswer {
  const ten = Array.from({ length: 10 }, (_, n) => n)
  const more = { moreChanges: 1, ...(title === undefined ? {} : { title }) }
  return chatsAnswer(
    ten.map((n) =>
      openChat(`open-${n}`, { changes, status: 'needs-you', ...more })
    ),
    ten.map((n) => ({
      ...earlierChat(`earlier-${n}`, n + 1, ...changes),
      ...more,
    })),
    { openCount: 11, earlierCount: 11 }
  )
}
