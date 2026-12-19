# Proposal

## Why

The panel already showed each change's time, but nothing summed the time up, and a change's time couldn't be broken down by task or group. Dashboards gave "Updated", "Last archived", "Oldest" and "Status", which say little the rows don't already show. Counts didn't separate work under way from work not started. The archive was one long list with a date on every row. These changes were made in code on this branch first, as UI tweaks; this change records them so the specs describe the panel as it is. It also catches up on the previous change to the progress row ("Spent" label, dimmed count, placeholder info button), which shipped without a spec update.

## What Changes

- **Dashboards show time spent.** The Active tab's "Updated" cell, in each of its states, and the Archived tab's "Last archived" become "Spent": the busy times of the listed changes that have a timing log, added up, or "–" without one. The Done state's "Oldest" cell goes. A change's page gives "Spent" (its time) instead of "Updated", and drops "Status": an active change's cells are "Spent", "Tasks", "Next"; an archived one's "Spent", "Archived", "Tasks".
- **Times at the end of rows.** A "Spent" cell with a time to show has an info button after its heading. A press shows the busy time at the end of each row that has one: a change's row (before its count, after a dot), a group's row (its tasks' times added up, before its count) and a task's row (at its end, or at the end of its full text while its details show). Another press hides them. One choice for every list and page, remembered per worktree and across restarts.
- **Per-task busy times.** The worker splits a change's busy time between its tasks as `npm run timing` does: a task ticked in `tasks.md` gets the busy time since the item before it.
- **Count colors.** A count with some tasks left shows in the warning color, orange, in every row; with none checked it shows only its total, muted; a finished count stays in the success color. The "Tasks" cell of every dashboard is orange while tasks are left. On an active change's page it shows only the total, muted, while none is checked.
- **Progress row.** Its start reads "Spent <time>" and, for an archived change, starts with its archive date: "Dec 11 · Spent 4m 50s". The count and percentage under the line stay muted, finished or not. An info button after the time is a placeholder that does nothing yet.
- **Archive by month.** The Archived tab divides its rows by the month they were archived in, each month starting with a divider line reading "<month> <year> · <spent>", as "── Dec 2026 · 4h 26m ──". An archived change's row shows its name without the date, which its progress row shows.
- **Dashboard spacing.** 8px of space separate a dashboard's cells from the progress row under them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: change rows' and group rows' count colors; the change progress row's text and time; archived change rows without the date; month dividers in the archive; the list dashboards' cells and values; the times at the end of rows and their remembered choice.
- `change-page`: the change dashboard's cells and values; the Spent cell's info button.
- `panel-data`: a busy time for each task ticked in a change's timing log.

## Impact

- **Panel:** `src/pages/active`, `archived`, `active-change`, `archived-change`; `src/widgets/changes` (`list.tsx`, `details.tsx`, `state.ts`); `src/entities/change` (`labels.ts`, `memory.ts`, sample data); `src/shared/ui` (`progress.tsx`, `dashboard.tsx`, `tree.tsx`).
- **Worker:** `src/openspec-reader/scan.ts`, `src/shared/openspec/timing.ts` (`taskTimes`), `Task.busyMs` in `src/shared/openspec/change.ts`.
- **Layout limit:** the "expand all" estimate (`countThatFit`) counts the time nodes.
- **Persisted memory:** a new `rowTimes` flag per scope in `panelMemory`. A missing flag reads as hidden, so nothing needs migrating.
- **Known follow-up:** `taskTimes` follows today's log format. The pending `record-exact-change-time` change in another worktree will need to update it.
