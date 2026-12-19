import type { ArtifactStatus, Change } from '../../shared/openspec'
import { localDate } from './time'

const minute = 60_000
// Fixed at load, so the times visibly age while the panel is open.
const loadedAt = Date.now()
/** `minutes` before load, as the ISO time `openspec list --json` gives. */
const ago = (minutes: number) => new Date(loadedAt - minutes * minute).toISOString()
/** The local date `days` before load, as `YYYY-MM-DD`, as the CLI writes `created:`. */
function daysBefore(days: number): string {
  const day = new Date(loadedAt)
  day.setDate(day.getDate() - days)
  return localDate(day)
}

/** `groups` with a busy time for each of their tasks in order, from `seconds`, as a timing log gives them. */
function withTaskTimes(groups: Change['taskGroups'], seconds: readonly number[]): Change['taskGroups'] {
  let next = 0
  return groups.map((group) => ({
    ...group,
    tasks: group.tasks.map((task) => ({ ...task, busyMs: (seconds[next++] ?? 0) * 1000 })),
  }))
}

/** The spec-driven schema's artifacts, in its order, with the given states. */
function artifacts({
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

/**
 * Placeholder changes, until the data change loads real ones from the plugin's worker. The Changes
 * view starts with them, and the gallery's table samples show the same changes. Newest first, as
 * `openspec list` sorts them. Each one covers a case of the change list:
 * - `add-view-switcher`: still planning, with no tasks yet;
 * - `add-openspec-panel`: complete, with the groups and tasks of this repository's archived change
 *   of that name, including its notes-only "Workflow follow-up" section, and a busy time, its tasks'
 *   own included;
 * - `add-data-worker`: being applied, with its current group second, and no timing log, so a rough
 *   span from its creation date;
 * - `update-readme`: specs skipped, with a single group, and neither a busy time nor a creation date.
 * The counts are written out, as the CLI reports them; a test checks them against the tasks.
 */
export const sampleChanges: readonly Change[] = [
  {
    name: 'add-view-switcher',
    completedTasks: 0,
    totalTasks: 0,
    lastModified: ago(5),
    status: 'no-tasks',
    created: daysBefore(0),
    artifacts: artifacts({ proposal: 'done', specs: 'ready', design: 'ready', tasks: 'blocked' }),
    taskGroups: [],
  },
  {
    name: 'add-openspec-panel',
    completedTasks: 16,
    totalTasks: 16,
    lastModified: ago(90),
    status: 'complete',
    created: daysBefore(1),
    busyMs: 73 * minute,
    artifacts: artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'done' }),
    taskGroups: withTaskTimes(
      addOpenspecPanelGroups(),
      [95, 40, 210, 125, 300, 65, 180, 45, 240, 90, 150, 30, 270, 60, 120, 35]
    ),
  },
  {
    name: 'add-data-worker',
    completedTasks: 4,
    totalTasks: 11,
    lastModified: ago(3 * 24 * 60),
    status: 'in-progress',
    created: daysBefore(3),
    artifacts: artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'done' }),
    taskGroups: [
      {
        title: '1. Worker entry',
        tasks: [
          {
            id: '1.1',
            done: true,
            text: 'Add `"main": "src/worker.ts"` and `"execution": "trusted-worker"` to `orca-plugin.json`. Verify that `orca plugin validate . --json` exits 0.',
          },
          {
            id: '1.2',
            done: true,
            text: 'Re-run `orca plugin dev watch .` and, when it stops with `approval_required`, show the person what the higher execution level grants before approving.\nVerify that the watch prints `reloaded`.',
          },
        ],
      },
      {
        title: '2. Load changes',
        tasks: [
          {
            id: '2.1',
            done: true,
            text: 'Run `openspec list --json` from the worker and parse its `changes` into `Change` values. Verify with a worker test that feeds it recorded CLI output.',
          },
          {
            id: '2.2',
            done: true,
            text: "Parse each change's `tasks.md` into task groups:\n- `## ` headings start a group;\n- `- [ ] X.Y` and `- [x] X.Y` lines are its tasks.\n\nVerify with fixtures that include a notes-only group.",
          },
          {
            id: '2.3',
            done: false,
            text: "Map `openspec status --change <name> --json` onto each change's artifacts. Verify that skipped specs come through as `skipped`.",
          },
          {
            id: '2.4',
            done: false,
            text: 'Report a missing or failing `openspec` CLI as an error the panel can show. Verify with a worker test that runs without `openspec` on the path.',
          },
        ],
      },
      {
        title: '3. Wire Refresh',
        tasks: [
          {
            id: '3.1',
            done: false,
            text: 'Replace `loadNothing` in `src/panel.tsx` with a request to the worker. Verify that pressing Refresh fills `panelData`.',
          },
          {
            id: '3.2',
            done: false,
            text: 'Show a load error under the views in place of the list. Verify with a panel test whose loader rejects.',
          },
          {
            id: '3.3',
            done: false,
            text: 'Load once when the panel first shows. Verify that the Changes view fills without a press.',
          },
          {
            id: '3.4',
            done: false,
            text: 'Remove the sample changes from `src/sample-changes.ts`. Verify that `npx -p typescript tsc -p .` exits 0.',
          },
          {
            id: '3.5',
            done: false,
            text: 'Walk the scenarios with the person in Orca. Verify that each one is observed or covered by a passing test.',
          },
        ],
      },
    ],
  },
  {
    name: 'update-readme',
    completedTasks: 0,
    totalTasks: 2,
    lastModified: ago(6 * 24 * 60),
    status: 'in-progress',
    artifacts: artifacts({ proposal: 'done', specs: 'skipped', design: 'done', tasks: 'done' }),
    taskGroups: [
      {
        title: '1. README',
        tasks: [
          {
            id: '1.1',
            done: false,
            text: 'Add a screenshot of the panel to `README.md`. Verify that it shows on GitHub.',
          },
          {
            id: '1.2',
            done: false,
            text: "List the panel's views in `README.md`. Verify that the names match the panel's.",
          },
        ],
      },
    ],
  },
]

/**
 * Placeholder archived changes, which the Archived tab lists in place of the sample changes.
 * Newest first by the dates in their names, as the worker lists a worktree's. Each one covers a case
 * of an archived change's row:
 * - `pin-header-and-scroll-body`: every task checked, as most changes are when they are archived, and
 *   archived the day it was created, with no timing log, so no archive time;
 * - `try-html-panel`: archived with a task left unchecked, its specs skipped, with a busy time and an
 *   archive time on the day after its folder's date, at midday UTC so it is that day in every zone from
 *   UTC−11 to UTC+11: its row and its page show both days;
 * - `note-panel-limits`: archived without tasks, with no timing log.
 */
export const sampleArchivedChanges: readonly Change[] = [
  {
    name: '2026-12-11-pin-header-and-scroll-body',
    archived: true,
    completedTasks: 5,
    totalTasks: 5,
    lastModified: ago(8 * 24 * 60),
    status: 'complete',
    created: '2026-12-11',
    artifacts: artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'done' }),
    taskGroups: [
      {
        title: '1. Layout',
        tasks: [
          { id: '1.1', done: true, text: 'Give the root `Box` a height of 100%. Verify that it fills the panel.' },
          {
            id: '1.2',
            done: true,
            text: 'Put the header above a body that grows and scrolls. Verify with a list taller than the panel.',
          },
          { id: '1.3', done: true, text: 'Add a test that fails if the header moves inside the body.' },
        ],
      },
      {
        title: '2. Checks',
        tasks: [
          { id: '2.1', done: true, text: 'Run `orca plugin check .`. Verify that it reports no refused layout.' },
          {
            id: '2.2',
            done: true,
            text: 'Scroll the list in Orca, in light and dark themes. Verify that the header stays in place.',
          },
        ],
      },
    ],
  },
  {
    name: '2026-12-09-try-html-panel',
    archived: true,
    completedTasks: 2,
    totalTasks: 3,
    lastModified: ago(10 * 24 * 60),
    created: '2026-12-06',
    busyMs: 2 * minute + 5_000,
    archivedAt: '2026-12-10T12:00:00.000Z',
    status: 'in-progress',
    artifacts: artifacts({ proposal: 'done', specs: 'skipped', design: 'done', tasks: 'done' }),
    taskGroups: [
      {
        title: '1. Trial',
        tasks: [
          {
            id: '1.1',
            done: true,
            text: 'Draw the change list as an `html` panel. Verify that it shows in Orca.',
            busyMs: 85_000,
          },
          {
            id: '1.2',
            done: true,
            text: 'Compare it with the components panel in light and dark themes.',
            busyMs: 40_000,
          },
          {
            id: '1.3',
            done: false,
            text: "Follow Orca's theme without a reload. Verify by switching themes while the panel shows.",
          },
        ],
      },
    ],
  },
  {
    name: '2026-12-08-note-panel-limits',
    archived: true,
    completedTasks: 0,
    totalTasks: 0,
    lastModified: ago(11 * 24 * 60),
    status: 'no-tasks',
    artifacts: artifacts({ proposal: 'done', specs: 'ready', design: 'ready', tasks: 'blocked' }),
    taskGroups: [],
  },
]

/**
 * The task groups of `openspec/changes/archive/2026-12-14-add-openspec-panel/tasks.md`, copied as
 * written: real tasks run over several lines and quote code.
 */
function addOpenspecPanelGroups(): Change['taskGroups'] {
  return [
    {
      title: '1. Scaffold the plugin at the repository root',
      tasks: [
        {
          id: '1.1',
          done: true,
          text: 'Scaffold Orca\'s `components` template into a new temporary folder outside the repository with `orca plugin create <tmp> --template components --id openspec-tracker --name "OpenSpec" --json`. Verify that the command reports `"ok": true` and lists `orca-plugin.json`, `src/panel.tsx`, `src/panel.test.tsx` and `tsconfig.json`.',
        },
        {
          id: '1.2',
          done: true,
          text: "Move `orca-plugin.json`, `src/`, `tsconfig.json`, `.gitignore` and `.gitattributes` into the repository root. Add the template README's development notes to the existing `README.md` instead of replacing it, then delete the temporary folder. Verify that `git status` shows only these additions and the `README.md` edit, and that `openspec/` and `CLAUDE.md` are untouched.",
        },
        {
          id: '1.3',
          done: true,
          text: 'Set the manifest as design decision 3 describes:\n- plugin `openspec-tracker` named "OpenSpec", version `0.1.0`, with a one-line description;\n- `engines.orca` `>=1.4.248` and no capabilities;\n- one panel `openspec` titled "OpenSpec", with icon `layers`, entry `src/panel.tsx` and `ui: "components"`.\n\nVerify that `orca plugin validate . --json` exits 0 and that `orca plugin inspect . --json` shows one panel and no capabilities.',
        },
        {
          id: '1.4',
          done: true,
          text: 'Generate the typings with `orca plugin types .`. Verify that `npx -p typescript tsc -p .` exits 0 and that `.orca/` stays out of `git status`.',
        },
        {
          id: '1.5',
          done: true,
          text: "In `CLAUDE.md`, replace the note saying there is no application code with the plugin's commands:\n- `orca plugin types .`\n- `npx -p typescript tsc -p .`\n- `orca plugin test .`\n- `orca plugin check .`\n- `orca plugin validate .`\n- `orca plugin dev watch . --check --shot .orca/shots`\n\nVerify that every listed command except `dev watch` runs as written.",
        },
      ],
    },
    {
      title: '2. Load the plugin and pin the header',
      tasks: [
        {
          id: '2.1',
          done: true,
          text: 'Load the plugin for development with `orca plugin dev watch . --check --shot .orca/shots --json` in a background terminal. When it stops with `approval_required`, show the person what the approval would grant, and re-run with `--approve <fingerprint>` only after they agree. Verify that the approval lists no capabilities and that the watch prints `reloaded` with no `check` issues.',
        },
        {
          id: '2.2',
          done: true,
          text: 'Replace the template\'s counter panel and its test with the layout from design decision 5:\n- a root `Box direction="column" height="100%"`;\n- a header row holding the title, as `Text size="xs" weight="semibold"` reading "OpenSpec";\n- a `Separator`;\n- a body `Box grow scroll="y"` filled with temporary lines taller than the panel.\n\nAdd a test that fails if the title moves inside the scrolling body. Verify that `orca plugin test . --json` passes.',
        },
        {
          id: '2.3',
          done: true,
          text: 'Check the pinned header in Orca. Verify that a panel shot (`orca plugin shot local.openspec-tracker --panel openspec --json`; panel shots take no `--height`) shows the header above a body that overflows the panel and is clipped at its own bottom edge, and that scrolling the panel in Orca keeps the header in place. If the header scrolls away, stop and re-plan the panel as an `html` panel (design decision 5) before starting group 3.',
        },
      ],
    },
    {
      title: '3. Header',
      tasks: [
        {
          id: '3.1',
          done: true,
          text: 'Add `IconButton icon="refresh" size="xs" label="Refresh"` inside a fixed 24x24 `Box` at the end of the header row. Extend the panel test to find a button labeled "Refresh" in the same row as the title. Verify that `orca plugin test . --json` passes with no errors and no warnings (warnings would mean props or components Orca drops).',
        },
        {
          id: '3.2',
          done: true,
          text: "Compare the header with the Agents panel at the same sidebar width, in light and dark themes, using `orca plugin shot . --window` or the person's side-by-side look. Verify that the title text and the Refresh button are the same size as the Agents panel's (12px semibold, 24px).",
        },
      ],
    },
    {
      title: '4. Refresh',
      tasks: [
        {
          id: '4.1',
          done: true,
          text: "Create `src/refresh.ts` as design decision 6 describes, exporting the `refreshing` atom and `refresh(load)`. Add `src/refresh.test.ts` with a loader the test settles by hand, covering three cases:\n- `refreshing` is true while the load is pending;\n- it returns to false after the load settles, including when the load rejects;\n- a second `refresh` call during a pending load doesn't call the loader again.\n\nVerify that `orca plugin test . --json` passes.",
        },
        {
          id: '4.2',
          done: true,
          text: 'Wire the header slot so that pressing Refresh calls `refresh` with a loader that resolves at once, and the slot shows `Spinner label="Refreshing" labelHidden` instead of the button while `refreshing` is true. Extend the panel test to cover two cases:\n- pressing Refresh reports no errors;\n- setting `refreshing` shows the spinner in place of the button.\n\nVerify that `orca plugin test . --json` passes.',
        },
        {
          id: '4.3',
          done: true,
          text: "Note in `CLAUDE.md` that `src/refresh.ts` is where loading plugs in: the data change replaces the instant loader with a request to the plugin's worker. Verify that the note names the file and its `refresh(load)` entry point.",
        },
      ],
    },
    {
      title: '5. Empty state',
      tasks: [
        {
          id: '5.1',
          done: true,
          text: 'Replace the temporary lines in the body with `EmptyState title="Nothing to show yet" description="OpenSpec changes will show up here."`. Extend the panel test to find the empty state on first mount and again after pressing Refresh. Verify that `orca plugin test . --json` and `orca plugin check . --json` pass.',
        },
      ],
    },
    {
      title: '6. Integration check',
      tasks: [
        {
          id: '6.1',
          done: true,
          text: 'Run the full set of checks:\n- `npx -p typescript tsc -p .`\n- `orca plugin validate . --json`\n- `orca plugin test . --json`\n- `orca plugin check . --json`\n- `openspec validate add-openspec-panel --strict`\n\nVerify that every command exits 0.',
        },
        {
          id: '6.2',
          done: true,
          text: 'Walk the scenarios in `specs/sidebar-panel/spec.md` with the person in Orca:\n- the OpenSpec tab opens the panel, and its tooltip reads "OpenSpec";\n- the header, Refresh button and empty state look right in light and dark themes;\n- `orca plugin inspect . --json` lists no capabilities.\n\nVerify that every scenario has either been observed or is covered by a passing test.',
        },
      ],
    },
    { title: 'Workflow follow-up', tasks: [] },
  ]
}
