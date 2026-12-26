import type {
  ArtifactStatus,
  Change,
  TimingAmounts,
  TimingBreakdown,
  TimingItem,
  TimingUse,
} from '../../shared/openspec'
import { costOf, rates } from '../../shared/openspec'
import { changeKey } from './keys'
import { localDate } from './time'

const minute = 60_000
// Fixed at load, so the times visibly age while the panel is open.
const loadedAt = Date.now()
/** `minutes` before load, as the ISO time `openspec list --json` gives. */
const ago = (minutes: number) =>
  new Date(loadedAt - minutes * minute).toISOString()
/** The local date `days` before load, as `YYYY-MM-DD`, as the CLI writes `created:`. */
function daysBefore(days: number): string {
  const day = new Date(loadedAt)
  day.setDate(day.getDate() - days)
  return localDate(day)
}

/** The local day the sample changes are dated from, as `YYYY-MM-DD`: the day they loaded, in the zone they loaded in. */
export const sampleDay = daysBefore(0)

/** `groups` with a busy time for each of their tasks in order, from `seconds`, as a timing log gives them. */
function withTaskTimes(
  groups: Change['taskGroups'],
  seconds: readonly number[]
): Change['taskGroups'] {
  let next = 0
  return groups.map((group) => ({
    ...group,
    tasks: group.tasks.map((task) => ({
      ...task,
      busyMs: (seconds[next++] ?? 0) * 1000,
    })),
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
 * - `show-change-time`: being applied, with real timing data: the tasks of this repository's archived
 *   change of that name, ticked up to 4.2, and the busy times its `timing.jsonl` gives when cut at that
 *   tick (see `showChangeTimeGroups()`);
 * - `update-readme`: specs skipped, with a single group, and neither a busy time nor a creation date.
 * Two of them, `add-openspec-panel` and `update-readme`, have no goal, as a change looks whose agent wrote none,
 * and so have two of the archived ones.
 * The counts are written out, as the CLI reports them; a test checks them against the tasks. Their tasks'
 * costs come from their breakdowns (see `withTaskCosts` and `sampleChanges`).
 */
const activeSamples: readonly Change[] = [
  {
    name: 'add-view-switcher',
    goal: 'Switch between the Changes, Archive and Specs views',
    completedTasks: 0,
    totalTasks: 0,
    lastModified: ago(5),
    status: 'no-tasks',
    created: daysBefore(0),
    artifacts: artifacts({
      proposal: 'done',
      specs: 'ready',
      design: 'ready',
      tasks: 'blocked',
    }),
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
    cost: 36.5,
    artifacts: artifacts({
      proposal: 'done',
      specs: 'done',
      design: 'done',
      tasks: 'done',
    }),
    taskGroups: withTaskTimes(
      addOpenspecPanelGroups(),
      [95, 40, 210, 125, 300, 65, 180, 45, 240, 90, 150, 30, 270, 60, 120, 35]
    ),
  },
  {
    name: 'add-data-worker',
    goal: "Read the worktree's changes in the plugin's worker",
    completedTasks: 4,
    totalTasks: 11,
    lastModified: ago(3 * 24 * 60),
    status: 'in-progress',
    created: daysBefore(3),
    artifacts: artifacts({
      proposal: 'done',
      specs: 'done',
      design: 'done',
      tasks: 'done',
    }),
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
    name: 'show-change-time',
    goal: 'Show how long the agent worked on each change, from the log its hook writes',
    completedTasks: 7,
    totalTasks: 11,
    lastModified: ago(4 * 24 * 60),
    status: 'in-progress',
    created: daysBefore(4),
    busyMs: 800_102,
    cost: 5.8579,
    artifacts: artifacts({
      proposal: 'done',
      specs: 'done',
      design: 'done',
      tasks: 'done',
    }),
    taskGroups: showChangeTimeGroups(),
  },
  {
    name: 'update-readme',
    completedTasks: 0,
    totalTasks: 2,
    lastModified: ago(6 * 24 * 60),
    status: 'in-progress',
    artifacts: artifacts({
      proposal: 'done',
      specs: 'skipped',
      design: 'done',
      tasks: 'done',
    }),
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
 *   archived the day it was created, with a long timing log whose requests are all priced, so its
 *   progress row shows a cost in hundreds of dollars, and an archive time on its folder's date, at midday UTC;
 * - `show-archive-dates`: every task checked, with a timing log whose requests are all priced, so its
 *   progress row shows its cost after its busy time, and an archive time on its folder's date, at midday UTC;
 * - `try-html-panel`: archived with a task left unchecked, its specs skipped, with a busy time and an
 *   archive time on the day after its folder's date, at midday UTC so it is that day in every zone from
 *   UTC−11 to UTC+11: its row and its page show both days;
 * - `note-panel-limits`: archived without tasks, with a timing log whose requests are all priced, so it
 *   has a cost, and an archive time on its folder's date, at midday UTC.
 * Their tasks' costs come from their breakdowns (see `withTaskCosts` and `sampleArchivedChanges`).
 */
const archivedSamples: readonly Change[] = [
  {
    name: '2026-12-11-pin-header-and-scroll-body',
    goal: "Keep the panel's header in place while its body scrolls",
    archived: true,
    completedTasks: 5,
    totalTasks: 5,
    lastModified: ago(8 * 24 * 60),
    status: 'complete',
    created: '2026-12-11',
    busyMs: 4 * 60 * minute,
    cost: 736,
    archivedAt: '2026-12-11T12:00:00.000Z',
    artifacts: artifacts({
      proposal: 'done',
      specs: 'done',
      design: 'done',
      tasks: 'done',
    }),
    taskGroups: withTaskTimes(
      [
        {
          title: '1. Layout',
          tasks: [
            {
              id: '1.1',
              done: true,
              text: 'Give the root `Box` a height of 100%. Verify that it fills the panel.',
            },
            {
              id: '1.2',
              done: true,
              text: 'Put the header above a body that grows and scrolls. Verify with a list taller than the panel.',
            },
            {
              id: '1.3',
              done: true,
              text: 'Add a test that fails if the header moves inside the body.',
            },
          ],
        },
        {
          title: '2. Checks',
          tasks: [
            {
              id: '2.1',
              done: true,
              text: 'Run `orca plugin check .`. Verify that it reports no refused layout.',
            },
            {
              id: '2.2',
              done: true,
              text: 'Scroll the list in Orca, in light and dark themes. Verify that the header stays in place.',
            },
          ],
        },
      ],
      [14 * 60, 38 * 60, 22 * 60, 16 * 60, 46 * 60]
    ),
  },
  {
    name: '2026-12-10-show-archive-dates',
    archived: true,
    completedTasks: 3,
    totalTasks: 3,
    lastModified: ago(9 * 24 * 60),
    status: 'complete',
    created: '2026-12-10',
    busyMs: 520_000,
    cost: 2.58,
    archivedAt: '2026-12-10T12:00:00.000Z',
    artifacts: artifacts({
      proposal: 'done',
      specs: 'done',
      design: 'done',
      tasks: 'done',
    }),
    taskGroups: [
      {
        title: '1. Dates',
        tasks: [
          {
            id: '1.1',
            done: true,
            text: "Show an archived change's folder date before its name. Verify with a name without a date.",
            busyMs: 150_000,
          },
          {
            id: '1.2',
            done: true,
            text: 'Write the date as Orca writes its own, without the year while it is the current one.',
            busyMs: 95_000,
          },
        ],
      },
      {
        title: '2. Checks',
        tasks: [
          {
            id: '2.1',
            done: true,
            text: 'Run `pnpm test`. Verify that the archive tests pass in a pinned time zone.',
            busyMs: 55_000,
          },
        ],
      },
    ],
  },
  {
    name: '2026-12-09-try-html-panel',
    goal: 'Try the change list as an HTML panel',
    archived: true,
    completedTasks: 2,
    totalTasks: 3,
    lastModified: ago(10 * 24 * 60),
    created: '2026-12-06',
    busyMs: 2 * minute + 5_000,
    archivedAt: '2026-12-10T12:00:00.000Z',
    status: 'in-progress',
    artifacts: artifacts({
      proposal: 'done',
      specs: 'skipped',
      design: 'done',
      tasks: 'done',
    }),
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
    busyMs: 380_000,
    cost: 1.35,
    archivedAt: '2026-12-08T12:00:00.000Z',
    status: 'no-tasks',
    artifacts: artifacts({
      proposal: 'done',
      specs: 'ready',
      design: 'ready',
      tasks: 'blocked',
    }),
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

/**
 * The task groups of `openspec/changes/archive/2026-12-19-show-change-time/tasks.md`, ticked up to
 * 4.2, with the busy times its `timing.jsonl` gives them when cut at that tick. 1.1 was done before
 * the change was written, so no log line gives it a time.
 */
function showChangeTimeGroups(): Change['taskGroups'] {
  return [
    {
      title: '1. Count and percentage under the line',
      tasks: [
        {
          id: '1.1',
          done: true,
          text: 'In `progressRow()` (`src/shared/ui/progress.tsx`), draw the line across the row and, under it at the right end, "<count> · <percent>%" (see `countLabel()`), and drop `dashboard()`\'s own `Math.max(total, 1)`. Verify that the tests in `details.test.tsx`, `page-parts.test.tsx` and both change pages\' `page.test.tsx` expect the new text and layout, and that `npm test`, `npm run typecheck` and `npm run lint` pass. (Done before this change was written: 219 tests passed on 2026-12-19. Its nodes are counted in 4.2, its shots taken in 5.1.)',
        },
      ],
    },
    {
      title: '2. One busy time for the panel and the report',
      tasks: [
        {
          id: '2.1',
          done: true,
          text: 'Save the output of `npm run timing` to the scratchpad. Add `src/shared/openspec/timing.ts` (design: "The busy time lives in `src/shared/openspec/timing.ts`") with `readTimingLog()`, `busyIntervals()`, `busyTime()` and `formatDuration()`, exported from `src/shared/openspec/index.ts`. Verify with `timing.test.ts` beside it: the scenarios of panel-data\'s "A change\'s busy time" ("Two turns", "Overlapping sessions", "A turn under way", "A log without turns"), and `formatDuration()` giving "37s", "2m 05s", "13m" and "1h 13m".',
          busyMs: 50_270,
        },
        {
          id: '2.2',
          done: true,
          text: "Have `scripts/openspec-timing.mjs` import `busyIntervals()`, the log reading and `formatDuration()` from `../src/shared/openspec/timing.ts` in place of its own copies. Verify that `npm run timing` prints exactly the saved output (`diff`) and that `npm run test:hooks` passes. If Node refuses the import, follow the design's first risk instead.",
          busyMs: 37_833,
        },
      ],
    },
    {
      title: '3. The worker reads the time',
      tasks: [
        {
          id: '3.1',
          done: true,
          text: "Add `created?: string` and `busyMs?: number` to `Change` (`src/shared/openspec/change.ts`), and teach `readMetadata()` (`src/openspec-reader/scan.ts`) the `created:` line, plain or quoted, leaving out a value that isn't a `YYYY-MM-DD` date. Verify with tests in `scan.test.ts`: a plain and a quoted date, a value that isn't a date, and no `created:` line or no `.openspec.yaml`.",
          busyMs: 45_518,
        },
        {
          id: '3.2',
          done: true,
          text: 'In `readChange()`, read `timing.jsonl` with `readOptional()` and set `busyMs` from `busyTime()`. Verify with tests in `scan.test.ts`: an active and an archived change with a log ("An archived change"), a log without turns, and a linked `timing.jsonl`, which gives no busy time. Then run `orca plugin dev request . openspec.changes` and `openspec.archive`, and check that the 4 archived changes with a log have the busy time `npm run timing` reports, and that every change has its `created:` date.',
          busyMs: 54_678,
        },
      ],
    },
    {
      title: '4. The panel shows it',
      tasks: [
        {
          id: '4.1',
          done: true,
          text: 'Add `src/entities/change/time.ts` with `changeTime(change, today)` (design: "The panel computes the time"), and `changeTimeLabel()` in `labels.ts`, both exported from the slice\'s `index.ts`. Verify with `time.test.ts`, with `today` fixed: the scenarios of panel-data\'s "A change\'s rough span" ("An open change", "An archived change", "A finished change not yet archived", "No creation date", "A log takes precedence"), a span ending before it starts, and an archive folder whose date isn\'t one, and the labels "~3d", "<1d" and "1h 13m".',
          busyMs: 50_908,
        },
        {
          id: '4.2',
          done: true,
          text: 'Give `progressRow()` a `start` text, muted, at the left end under the line (design: "`progressRow()` takes a plain `start` text"), passed by `details.tsx` and by `dashboard()` through its `progress` argument. Add the row\'s new nodes to `countThatFit()` (1.1 added none) in `src/widgets/changes/list.tsx`, with its comment. Verify with tests for change-list\'s "Change progress row" and "Change time" scenarios and change-page\'s "Change dashboard" scenarios, and that the tests of "expand all" against the 5,000-node limit still pass.',
          busyMs: 170_026,
        },
        {
          id: '4.3',
          done: false,
          text: 'Give the sample changes in `src/entities/change/samples.ts`, active and archived, a mix of busy times and `created:` dates, with one change that has neither. Verify with `samples.test.ts` and `npm run check` that the samples show "h m", "~d" and "<1d" times.',
        },
        {
          id: '4.4',
          done: false,
          text: 'Update `CLAUDE.md`: the "Data" bullet says `Change` carries `busyMs` and `created`, and "Timing" says the panel shows the busy time, `npm run timing` and the panel share `src/shared/openspec/timing.ts`, and a change without a log shows a rough span. Verify that `npm run typecheck`, `npm run lint` and `npm test` pass.',
        },
      ],
    },
    {
      title: '5. Live checks',
      tasks: [
        {
          id: '5.1',
          done: false,
          text: "Load the plugin (`orca plugin dev watch .`) and take shots at `--width 220` and `--width 280` of the Active and Archived tabs with a change's details shown, and of an active and an archived change's page, with the worktree's changes and with the samples (see the memory on in-Orca checks). Verify that the time and \"<count> · <percent>%\" are both whole at both widths, that the line keeps its 4px above the texts, and that the busy times match `npm run timing`.",
        },
        {
          id: '5.2',
          done: false,
          text: 'Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:hooks`, `npm run check`, `npm run validate` and `openspec validate show-change-time --strict`. Verify that all pass.',
        },
      ],
    },
  ]
}

/**
 * A part of a sample change's time breakdown: `ms` of working time, and `cost` dollars when given, else
 * no cost, as for requests the rates can't price. Its usage rows come later, from its phase (see
 * `withUse`).
 */
function amounts(ms: number, cost?: number): TimingAmounts {
  return { ms, use: [], ...(cost === undefined ? {} : { cost }) }
}

/** A task item of a sample breakdown: its id, `ms` and `cost` (see `amounts`). */
const taskItem = (id: string, ms: number, cost?: number): TimingItem => ({
  kind: 'task',
  id,
  ...amounts(ms, cost),
})

/** An artifact item of a sample breakdown: its file, how it was written, `ms` and `cost` (see `amounts`). */
const artifactItem = (
  file: string,
  op: string,
  ms: number,
  cost?: number
): TimingItem => ({
  kind: 'artifact',
  file,
  op,
  ...amounts(ms, cost),
})

/** The rest of a sample breakdown's phase: `ms` and `cost` (see `amounts`). */
const restItem = (ms: number, cost?: number): TimingItem => ({
  kind: 'rest',
  ...amounts(ms, cost),
})

/** The model and effort a sample part ran on, by its phase: Fable at max effort to explore and propose, else Opus. */
const phaseModels: Readonly<Record<string, readonly [string, string]>> = {
  explore: ['claude-fable-5-2', 'max'],
  propose: ['claude-fable-5-2', 'max'],
  archive: ['claude-opus-5-5', 'max'],
}

/**
 * `part` with usage rows made up from its time and cost: a request every 30s or so, and an output token
 * every 20 ms, 2 in 5 of them thinking, on each of `models` by its share of the part, then as many tokens
 * written to and read from the cache as make the rows' price the part's cost (see `costOf`), 2 in 5 of that
 * for the writes. A part without a cost ran in fast mode, which the rates can't price.
 */
function withRows<T extends TimingAmounts>(
  part: T,
  models: readonly (readonly [string, string, number])[]
): T {
  const use = models.map(([model, effort, share]): TimingUse => {
    const out = Math.round((part.ms * share) / 20)
    const row = {
      model,
      effort,
      req: Math.max(1, Math.round((part.ms * share) / 30_000)),
      out,
      think: Math.round(out * 0.4),
    }
    const rate = rates[model]
    if (part.cost === undefined || !rate)
      return { ...row, fast: true, read: out * 100, w1h: out * 2 }
    const left = Math.max(0, part.cost * share - (costOf([row]) ?? 0)) * 1e6
    return {
      ...row,
      read: Math.round((left * 0.6) / rate.read),
      w1h: Math.round((left * 0.4) / rate.w1h),
    }
  })
  return { ...part, use }
}

/** The usage rows of `parts` added up by model, effort and speed, as the worker adds up a change's. */
function sumUse(parts: readonly TimingAmounts[]): TimingUse[] {
  const sum = new Map<string, TimingUse>()
  for (const row of parts.flatMap(({ use }) => use)) {
    const key = `${row.model} ${row.effort} ${row.fast}`
    const into = sum.get(key) ?? {
      ...row,
      req: 0,
      out: 0,
      think: 0,
      read: 0,
      w1h: 0,
    }
    for (const count of ['req', 'out', 'think', 'read', 'w1h'] as const) {
      into[count] = (into[count] ?? 0) + (row[count] ?? 0)
    }
    sum.set(key, into)
  }
  return [...sum.values()]
}

/**
 * `breakdown` with the usage rows of each part (see `phaseModels`), and its phases' added up for the
 * change; `show-change-time`'s explore phase also ran on Opus at high effort, for 30% of its time, so it
 * shows two models.
 */
function withUse(key: string, breakdown: TimingBreakdown): TimingBreakdown {
  const opus = ['claude-opus-5-5', 'high'] as const
  const phases = breakdown.phases.map((phase) => {
    const [model, effort] = phaseModels[phase.phase ?? ''] ?? opus
    const mixed = key === 'show-change-time' && phase.phase === 'explore'
    return withRows(
      {
        ...phase,
        items: phase.items.map((item) => withRows(item, [[model, effort, 1]])),
      },
      mixed
        ? [
            [model, effort, 0.7],
            [...opus, 0.3],
          ]
        : [[model, effort, 1]]
    )
  })
  return { ...breakdown, use: sumUse(phases), phases }
}

/**
 * The sample changes' time breakdowns, by key, which their Spent views show in place of reading the
 * worktree, for each sample change with a busy time, and with it:
 * - `show-change-time`: real data, the breakdown of this repository's archived change of that name cut
 *   at its tick of task 4.2, costs rounded to a hundredth of a cent;
 * - `add-openspec-panel`: made up to fit its task times, every request priced;
 * - `archive/2026-12-11-pin-header-and-scroll-body`: its five tasks over four hours, every request priced,
 *   $736 in all;
 * - `archive/2026-12-10-show-archive-dates`: its three tasks, every request priced;
 * - `archive/2026-12-09-try-html-panel`: its two tasks, with requests the rates can't price, so its
 *   Cost entry is disabled;
 * - `archive/2026-12-08-note-panel-limits`: a proposal written and archived, without tasks, every request
 *   priced.
 */
const timings: Readonly<Record<string, TimingBreakdown>> = {
  'show-change-time': {
    ...amounts(800_102, 5.8579),
    wallMs: 9_919_730,
    pricedCost: 5.8579,
    anyPriced: true,
    current: 'apply',
    phases: [
      { ...amounts(8_146, 0.0351), wallMs: 8_267, items: [] },
      { phase: 'propose', ...amounts(7_836, 0.107), wallMs: 35_180, items: [] },
      {
        phase: 'explore',
        ...amounts(374_887, 2718 / 1000),
        wallMs: 9_466_210,
        items: [
          artifactItem('proposal.md', 'created', 167_529, 1.5928),
          artifactItem('specs/change-list/spec.md', 'created', 35_611, 0.1399),
          artifactItem('specs/change-page/spec.md', 'created', 7_869, 0.067),
          artifactItem('specs/panel-data/spec.md', 'created', 12_845, 0.0616),
          artifactItem('specs/change-list/spec.md', 'edited', 31_081, 0.2144),
          artifactItem('specs/change-page/spec.md', 'edited', 0, 0),
          artifactItem('design.md', 'created', 62_483, 0.3256),
          artifactItem('tasks.md', 'created', 43_159, 0.2109),
          restItem(14_310, 0.1058),
        ],
      },
      {
        phase: 'apply',
        ...amounts(409_233, 2.9979),
        wallMs: 410_073,
        items: [
          taskItem('2.1', 50_270, 0.3714),
          taskItem('2.2', 37_833, 0.2023),
          taskItem('3.1', 45_518, 0.3359),
          taskItem('3.2', 54_678, 0.4874),
          taskItem('4.1', 50_908, 0.3177),
          taskItem('4.2', 170_026, 1.2832),
        ],
      },
    ],
  },
  'add-openspec-panel': {
    ...amounts(73 * minute, 36.5),
    wallMs: 5 * 60 * minute,
    pricedCost: 36.5,
    anyPriced: true,
    current: 'archive',
    phases: [
      {
        phase: 'explore',
        ...amounts(18 * minute, 9.9),
        wallMs: 70 * minute,
        items: [
          artifactItem('proposal.md', 'created', 6 * minute, 3.3),
          artifactItem(
            'specs/sidebar-panel/spec.md',
            'created',
            4 * minute,
            2.2
          ),
          artifactItem('design.md', 'created', 5 * minute, 2.75),
          artifactItem('tasks.md', 'created', 3 * minute, 1.65),
        ],
      },
      {
        phase: 'apply',
        ...amounts(2_175_000, 18.9),
        wallMs: 3 * 60 * minute,
        items: [
          ...(
            [
              ['1.1', 95, 0.9],
              ['1.2', 40, 0.3],
              ['1.3', 210, 1.8],
              ['1.4', 125, 1.1],
              ['1.5', 300, 2.6],
              ['2.1', 65, 0.6],
              ['2.2', 180, 1.6],
              ['2.3', 45, 0.4],
              ['3.1', 240, 2.1],
              ['3.2', 90, 0.8],
              ['4.1', 150, 1.3],
              ['4.2', 30, 0.2],
              ['4.3', 270, 2.3],
              ['5.1', 60, 0.5],
              ['6.1', 120, 1.1],
              ['6.2', 35, 0.3],
            ] as const
          ).map(([id, seconds, cost]) => taskItem(id, seconds * 1000, cost)),
          restItem(2 * minute, 1),
        ],
      },
      {
        phase: 'verify',
        ...amounts(10 * minute, 4.9),
        wallMs: 25 * minute,
        items: [],
      },
      {
        phase: 'archive',
        ...amounts(525_000, 2.8),
        wallMs: 25 * minute,
        items: [],
      },
    ],
  },
  'archive/2026-12-11-pin-header-and-scroll-body': {
    ...amounts(4 * 60 * minute, 736),
    wallMs: 11 * 60 * minute,
    pricedCost: 736,
    anyPriced: true,
    current: 'archive',
    phases: [
      {
        phase: 'explore',
        ...amounts(52 * minute, 164),
        wallMs: 4 * 60 * minute,
        items: [
          artifactItem('proposal.md', 'created', 18 * minute, 58),
          artifactItem(
            'specs/sidebar-panel/spec.md',
            'created',
            12 * minute,
            38
          ),
          artifactItem('design.md', 'created', 14 * minute, 44),
          artifactItem('tasks.md', 'created', 8 * minute, 24),
        ],
      },
      {
        phase: 'apply',
        ...amounts(146 * minute, 430),
        wallMs: 5 * 60 * minute,
        items: [
          taskItem('1.1', 14 * minute, 41),
          taskItem('1.2', 38 * minute, 112),
          taskItem('1.3', 22 * minute, 63),
          taskItem('2.1', 16 * minute, 47),
          taskItem('2.2', 46 * minute, 138),
          restItem(10 * minute, 29),
        ],
      },
      {
        phase: 'verify',
        ...amounts(24 * minute, 86),
        wallMs: 80 * minute,
        items: [],
      },
      {
        phase: 'archive',
        ...amounts(18 * minute, 56),
        wallMs: 40 * minute,
        items: [],
      },
    ],
  },
  'archive/2026-12-10-show-archive-dates': {
    ...amounts(520_000, 2.58),
    wallMs: 95 * minute,
    pricedCost: 2.58,
    anyPriced: true,
    current: 'archive',
    phases: [
      {
        phase: 'explore',
        ...amounts(180_000, 0.9),
        wallMs: 30 * minute,
        items: [
          artifactItem('proposal.md', 'created', 120_000, 0.6),
          artifactItem('tasks.md', 'created', 60_000, 0.3),
        ],
      },
      {
        phase: 'apply',
        ...amounts(300_000, 1.5),
        wallMs: 60 * minute,
        items: [
          taskItem('1.1', 150_000, 0.75),
          taskItem('1.2', 95_000, 0.45),
          taskItem('2.1', 55_000, 0.3),
        ],
      },
      {
        phase: 'archive',
        ...amounts(40_000, 0.18),
        wallMs: 5 * minute,
        items: [],
      },
    ],
  },
  'archive/2026-12-09-try-html-panel': {
    ...amounts(2 * minute + 5_000),
    wallMs: 40 * minute,
    pricedCost: 0,
    anyPriced: false,
    current: 'apply',
    phases: [
      {
        phase: 'apply',
        ...amounts(2 * minute + 5_000),
        wallMs: 40 * minute,
        items: [taskItem('1.1', 85_000), taskItem('1.2', 40_000)],
      },
    ],
  },
  'archive/2026-12-08-note-panel-limits': {
    ...amounts(380_000, 1.35),
    wallMs: 50 * minute,
    pricedCost: 1.35,
    anyPriced: true,
    current: 'archive',
    phases: [
      {
        phase: 'explore',
        ...amounts(330_000, 1.15),
        wallMs: 45 * minute,
        items: [
          artifactItem('proposal.md', 'created', 250_000, 0.85),
          restItem(80_000, 0.3),
        ],
      },
      {
        phase: 'archive',
        ...amounts(50_000, 0.2),
        wallMs: 5 * minute,
        items: [],
      },
    ],
  },
}

/** The sample changes' time breakdowns, as `timings` has them, with usage rows (see `withUse`). */
export const sampleTimings: Readonly<Record<string, TimingBreakdown>> =
  Object.fromEntries(
    Object.entries(timings).map(([key, breakdown]) => [
      key,
      withUse(key, breakdown),
    ])
  )

/**
 * `changes` with each ticked task given the cost of its item in its change's breakdown (see `sampleTimings`),
 * as the worker gives a task the cost of its item's requests (see `taskCosts`), so a task's cost and its
 * Spent view's row agree.
 */
function withTaskCosts(changes: readonly Change[]): readonly Change[] {
  return changes.map((change) => {
    const items =
      sampleTimings[changeKey(change)]?.phases.flatMap((phase) => phase.items)
      ?? []
    const costs = new Map(
      items.flatMap((item) =>
        item.kind === 'task' && item.cost !== undefined
          ? [[item.id, item.cost] as const]
          : []
      )
    )
    if (costs.size === 0) return change
    return {
      ...change,
      taskGroups: change.taskGroups.map((group) => ({
        ...group,
        tasks: group.tasks.map((task) => {
          const cost = costs.get(task.id)
          return cost === undefined ? task : { ...task, cost }
        }),
      })),
    }
  })
}

/** The project the sample changes are work on, this plugin, named where a worktree's name would be. */
export const sampleProject = 'OpenSpec Logbook'

/** The placeholder active changes (see `activeSamples`), with their tasks' costs. */
export const sampleChanges: readonly Change[] = withTaskCosts(activeSamples)

/** The placeholder archived changes (see `archivedSamples`), with their tasks' costs. */
export const sampleArchivedChanges: readonly Change[] =
  withTaskCosts(archivedSamples)
