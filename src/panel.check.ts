// The panel's states that `orca plugin check` draws, each by its name, against a stand-in for Orca and for the
// plugin's worker; `orca plugin shot . --scenario <name>` takes a picture of one. Orca never loads this file.
//
// Each answers `openspec.versions` itself, so no check starts Claude Code or asks GitHub.

import type { CheckScenario } from 'orca/testing'
import { defineCheck } from 'orca/testing'
import { sampleDesigns } from './entities/change'
import type {
  ChatsAnswer,
  DocumentId,
  HookState,
  PluginOrigin,
  VersionsAnswer,
} from './shared/openspec'
import { parseDesign } from './shared/openspec'
import {
  archived,
  change,
  chatsAnswer,
  earlierChat,
  focus,
  group,
  hookAt,
  openChat,
  task,
  versions,
  worker,
} from './testing/fixtures'

/**
 * The About page over a worker that found `answer`, with version 0.5.0 of the plugin running. A check can't press
 * the (i) button, but the page also opens by itself once the plugin was updated under it (see `resumeAbout`).
 */
const about = (answer: VersionsAnswer): CheckScenario => ({
  persisted: { plugin: { aboutVersion: '0.4.4' } },
  requests: {
    'openspec.mode': { dev: false, version: '0.5.0' },
    'openspec.versions': answer,
  },
})

/** The same, with the hook in the state `hook` and the plugin from its Git URL, up to date. */
const aboutHook = (hook: HookState) => about(versions('0.5.0', { hook }))

/** The same, with the hook up to date and a copy of the plugin from elsewhere. */
const aboutCopy = (origin: PluginOrigin) => about(versions('0.5.0', { origin }))

/** The Sessions footer over the sample changes and chats, open or collapsed, its earlier chats shown or not. */
const footer = (sessions: {
  open: boolean
  earlier: boolean
}): CheckScenario => ({
  persisted: { plugin: { sessions } },
  requests: {
    'openspec.mode': { dev: true, version: '0.5.0' },
    'openspec.versions': versions('0.5.0'),
  },
})

/** The footer over a worktree without changes, all of it open, once the worker answered `chats`. */
const worktreeFooter = (chats: ChatsAnswer): CheckScenario => ({
  persisted: {
    plugin: { dataSource: 'worktree', sessions: { open: true, earlier: true } },
  },
  requests: {
    'openspec.mode': { dev: true, version: '0.5.0' },
    'openspec.versions': versions('0.5.0'),
    'openspec.changes': { kind: 'changes', changes: [] },
    'openspec.chats': chats,
  },
})

/** Active changes with a chat on each but one, of each status, one with a name too long for its row, and the footer. */
const marked = (['working', 'needs-you', 'idle'] as const).map((status, n) => {
  const name =
    status === 'working'
      ? 'show-a-dot-on-the-row-of-the-change-a-session-is-on'
      : `change-${status}`
  return {
    chat: openChat(status, { status, changes: [name] }),
    item: { ...worker(n + 1), name },
  }
})
const markedList: CheckScenario = {
  persisted: {
    plugin: {
      dataSource: 'worktree',
      sessions: { open: true, earlier: false },
    },
  },
  requests: {
    'openspec.mode': { dev: true, version: '0.5.0' },
    'openspec.versions': versions('0.5.0'),
    'openspec.changes': {
      kind: 'changes',
      changes: [
        ...marked.map(({ item }) => item),
        { ...worker(0), name: 'change-without-a-session' },
      ],
    },
    'openspec.chats': chatsAnswer(marked.map(({ chat }) => chat)),
  },
}

/**
 * Active changes with their details shown, one for each thing those can say: a goal and a day, a goal of 80
 * characters, as long as agents are told to write one at most, which takes several lines, a day alone, a goal over
 * "No tasks yet.", that line alone, and neither a goal nor a day. Every task is checked, as the Active tab opens on
 * "Todo", without the changes that have no tasks, while one is left. With `page`, the page of the one with the long
 * goal, under way.
 */
const expandedRows = ({
  page = false,
}: {
  page?: boolean
} = {}): CheckScenario => {
  const goal =
    'Read the changes of the focused worktree in the worker, and keep them up to date'
  const created = '2026-12-14'
  const noTasks = { completedTasks: 0, totalTasks: 0, taskGroups: [] }
  const changes = [
    { ...worker(page ? 3 : 6), created, goal },
    {
      ...worker(6),
      name: 'a-short-goal',
      created,
      goal: 'Show the time a change took',
    },
    { ...worker(6), name: 'without-a-goal', created },
    {
      ...worker(0),
      name: 'a-goal-without-tasks',
      goal: 'Try notes',
      ...noTasks,
    },
    { ...worker(0), name: 'without-tasks', ...noTasks },
    { ...worker(6), name: 'nothing-to-say' },
  ]
  const scope = {
    changes: Object.fromEntries(
      changes.map(({ name }) => [name, { details: true }])
    ),
    ...(page ? { page: 'add-data-worker' } : {}),
  }
  const context = {
    workspaceId: 'workspace-main',
    branch: 'main',
    displayName: 'main',
    terminals: [],
  }
  return {
    persisted: {
      plugin: {
        dataSource: 'worktree',
        memory: {
          scopes: { 'worktree:workspace-main': scope },
          recent: ['worktree:workspace-main'],
        },
      },
    },
    events: [{ event: 'workspace.changed', payload: { context } }],
    requests: {
      'openspec.mode': { dev: true, version: '0.5.0' },
      'openspec.versions': versions('0.5.0'),
      'openspec.changes': { kind: 'changes', changes },
      'openspec.chats': chatsAnswer([]),
    },
  }
}

/**
 * A workspace on a branch of another name, with a note of 80 characters, which takes several lines, and right after
 * it the facts.
 */
const notedWorkspace: CheckScenario = {
  persisted: { plugin: { dataSource: 'worktree' } },
  events: [
    {
      event: 'workspace.changed',
      payload: {
        context: {
          workspaceId: 'workspace-main',
          branch: 'aleksei/payment-retries',
          displayName: 'payment-retries',
          terminals: [],
        },
      },
    },
  ],
  requests: {
    'openspec.mode': { dev: true, version: '0.5.0' },
    'openspec.versions': versions('0.5.0'),
    'openspec.changes': { kind: 'changes', changes: [worker(3)] },
    'openspec.chats': chatsAnswer([]),
    'openspec.note': {
      note: 'Retry the payments that failed, with a growing delay, and log each retry we make',
    },
  },
}

/**
 * The page of a change with more tasks than Orca draws, every group open, and two sessions. The group at work, the
 * second, has 500 of them and takes all the room, so the 49 others show the line that counts their ten, the first of
 * them at the top of the page, where a shot shows it.
 */
const longPage = (): CheckScenario => {
  const name = 'rewrite-the-importer'
  const tasksOf = (g: number) =>
    Array.from({ length: g === 2 ? 500 : 10 }, (_, i) =>
      task(
        `${g}.${i + 1}`,
        g === 1 || (g === 2 && i < 3),
        `Move part ${i + 1} over, with its tests, and remove the old one`
      )
    )
  const groups = Array.from({ length: 50 }, (_, i) =>
    group(`${i + 1}. Step ${i + 1} of the plan`, ...tasksOf(i + 1))
  )
  const opened = Object.fromEntries(
    groups.map(({ title }) => [`${title}\n0`, true])
  )
  const scope = { changes: { [name]: { groups: opened } }, page: name }
  const chats = (['working', 'idle'] as const).map((status) =>
    openChat(status, { status, changes: [name] })
  )
  return {
    persisted: {
      plugin: {
        dataSource: 'worktree',
        sessions: { open: true, earlier: false },
        memory: {
          scopes: { 'worktree:workspace-main': scope },
          recent: ['worktree:workspace-main'],
        },
      },
    },
    events: [{ event: 'workspace.changed', payload: focus('workspace-main') }],
    requests: {
      'openspec.mode': { dev: true, version: '0.5.0' },
      'openspec.versions': versions('0.5.0'),
      'openspec.changes': { kind: 'changes', changes: [change(name, groups)] },
      'openspec.chats': chatsAnswer(chats),
    },
  }
}

/**
 * The Archived tab once the person hid the lists' tasks, over busy times: finished changes, the longest first, one that
 * stopped part way, one without a timing log and one without tasks; and a session on an active change, whose row in the
 * footer ends in the same way.
 */
const hiddenTasks = (): CheckScenario => {
  const minute = 60_000
  const work = (checked: number, total: number) => [
    group(
      '1. Work',
      ...Array.from({ length: total }, (_, n) =>
        task(`1.${n + 1}`, n < checked)
      )
    ),
  ]
  const archive = [
    {
      ...archived('2026-12-24-track-the-change-of-each-session', work(24, 24)),
      busyMs: 379 * minute,
      cost: 96,
    },
    {
      ...archived('2026-12-23-show-proposals', work(31, 31)),
      busyMs: 75 * minute,
      cost: 40,
    },
    {
      ...archived('2026-12-22-stopped-part-way', work(3, 8)),
      busyMs: 150 * minute,
      cost: 51,
    },
    archived('2026-12-21-without-a-log', work(7, 7)),
    { ...archived('2026-12-20-without-tasks'), busyMs: 6 * minute, cost: 1.35 },
  ]
  return {
    persisted: {
      plugin: { dataSource: 'worktree', shownTab: 'archived', rowTasks: false },
    },
    requests: {
      'openspec.mode': { dev: true, version: '0.5.0' },
      'openspec.versions': versions('0.5.0'),
      'openspec.changes': {
        kind: 'changes',
        changes: [{ ...worker(3), busyMs: 31 * minute, cost: 10 }],
      },
      'openspec.archive': { kind: 'changes', changes: archive, older: 0 },
      'openspec.chats': chatsAnswer([
        openChat('working', {
          status: 'working',
          changes: ['add-data-worker'],
        }),
      ]),
    },
  }
}

/**
 * The view of `document` of the sample change keyed `key`, on its page, which shows at once, with the rows of a
 * design that `design` opens or collapses (see `ChangeMemory`). A check has no heartbeat, by which a worktree's
 * documents are read (see `refreshDocuments`).
 */
const sampleDocument = (
  key: string,
  document: DocumentId,
  design?: Readonly<Record<string, boolean>>
): CheckScenario => {
  const changes = {
    [key]: {
      view: 'artifacts',
      artifact: document,
      ...(design === undefined ? {} : { design }),
    },
  }
  const tab = key.startsWith('archive/') ? 'archived' : 'active'
  const scope = { changes, tab, page: key }
  return {
    persisted: {
      plugin: { memory: { scopes: { sample: scope }, recent: ['sample'] } },
    },
    requests: {
      'openspec.mode': { dev: true, version: '0.5.0' },
      'openspec.versions': versions('0.5.0'),
    },
  }
}

/** A design with every decision open, by the ids of its rows (see `chooseDesignRows`), its sections open already. */
const openDecisions = (key: string) => {
  const { sections } = parseDesign(sampleDesigns[key] ?? '')
  const ids = sections.flatMap(({ title, decisions = [] }) =>
    decisions.map((it) => `${title}\n0\n${it.title}\n0`)
  )
  return Object.fromEntries(ids.map((id) => [id, true]))
}

/** The same view of a worktree's change, with the line that shows in the place of a document, here until it is read. */
const unreadDocument = (document: DocumentId): CheckScenario => ({
  persisted: {
    plugin: {
      dataSource: 'worktree',
      memory: {
        scopes: {
          'worktree:workspace-main': {
            changes: {
              'add-data-worker': { view: 'artifacts', artifact: document },
            },
            page: 'add-data-worker',
          },
        },
        recent: ['worktree:workspace-main'],
      },
    },
  },
  events: [
    {
      event: 'workspace.changed',
      payload: {
        context: {
          workspaceId: 'workspace-main',
          branch: 'main',
          displayName: 'main',
          terminals: [],
        },
      },
    },
  ],
  requests: {
    'openspec.mode': { dev: true, version: '0.5.0' },
    'openspec.versions': versions('0.5.0'),
    'openspec.changes': { kind: 'changes', changes: [worker(3)] },
    'openspec.chats': chatsAnswer([]),
  },
})

/** As many chats as the footer lists at most, each with a title too long for its row and as many changes as fit. */
const tenOf = <T>(make: (n: number) => T): T[] =>
  Array.from({ length: 10 }, (_, n) => make(n))
const changesOf = (n: number) =>
  ['a', 'b', 'c'].map((part) => `archive/2026-12-01-change-${n}-${part}`)
const longest = chatsAnswer(
  tenOf((n) => ({
    ...openChat(`open-${n}`, {
      status: n < 3 ? 'needs-you' : n < 6 ? 'working' : 'idle',
      changes: changesOf(n),
    }),
    title: `${n + 1}. A chat whose title is far too long for its row, as its first message often is`,
    moreChanges: 2,
  })),
  tenOf((n) => ({
    ...earlierChat(`earlier-${n}`, n + 1, ...changesOf(n)),
    moreChanges: 2,
  })),
  { openCount: 12, needYou: 3, earlierCount: 14 }
)

export default defineCheck({
  changes: {
    requests: {
      'openspec.mode': { dev: true, version: '0.5.0' },
      'openspec.versions': versions('0.5.0'),
    },
  },
  'changes, sessions on them': markedList,
  'changes, expanded': expandedRows(),
  'changes, tasks hidden': hiddenTasks(),
  'workspace with a note': notedWorkspace,
  'change page, goal': expandedRows({ page: true }),
  'change page, more tasks than fit': longPage(),
  'proposal on a page': sampleDocument('add-data-worker', 'proposal'),
  'proposal with a table': sampleDocument(
    'archive/2026-12-08-note-panel-limits',
    'proposal'
  ),
  'proposal not read yet': unreadDocument('proposal'),
  'design on a page': sampleDocument('add-data-worker', 'design'),
  'design, everything open': sampleDocument(
    'add-data-worker',
    'design',
    openDecisions('add-data-worker')
  ),
  'design, numbered decisions open': sampleDocument(
    'add-openspec-panel',
    'design',
    openDecisions('add-openspec-panel')
  ),
  'design not read yet': unreadDocument('design'),
  'sessions, earlier chats shown': footer({ open: true, earlier: true }),
  'sessions, collapsed': footer({ open: false, earlier: false }),
  'sessions, longest': worktreeFooter(longest),
  'sessions, no chat': worktreeFooter(chatsAnswer([])),
  'about, up to date': aboutHook(hookAt('0.5.0')),
  'about, both outdated': about(versions('0.5.1', { hook: hookAt('0.4.4') })),
  'about, no hook': aboutHook({ kind: 'missing' }),
  'about, hook turned off': aboutHook({ kind: 'off', version: '0.4.4' }),
  'about, no Claude Code': aboutHook({ kind: 'no-claude' }),
  'about, hook unknown': aboutHook({
    kind: 'unknown',
    message: 'Not logged in',
  }),
  'about, development copy': aboutCopy('development'),
  'about, check failed': about(versions(null)),
})
