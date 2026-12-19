# Design

## Context

See proposal.md for why. The code for this change was written before this change existed, as UI tweaks on the branch `aleksei-reznichenko/improvements`, so this design records the decisions as they were made. Constraints that shaped them:

- **The panel can't read files.** Anything derived from `timing.jsonl` has to come from the worker, inside the `Change` it already sends.
- **Orca refuses a layout over 5,000 nodes.** "Expand all" only expands what `countThatFit()` estimates will fit, so every node a time adds has to be counted there.
- **Choices persist per scope.** `panelMemory` keeps them for `sample` or `worktree:<id>`, and only presses write.
- **The time split has one source.** `npm run timing` already splits a change's busy time between items. The panel has to agree with it.

## Goals / Non-Goals

**Goals:**
- Show busy times where they help: summed in dashboards and month dividers, and per row on demand.
- Keep one source for how busy time is split between tasks, shared by the worker and `npm run timing`.

**Non-Goals:**
- Making the progress row's (i) do anything. It stays a placeholder for a later time-details view.
- Showing rough spans (`~3d`) in sums or at the ends of rows: days can't be added to busy minutes.
- Changing how `timing.jsonl` is written. The pending `record-exact-change-time` change in another worktree may do that.

## Decisions

### Per-task times come from the worker, in `Task.busyMs`
`taskTimes(text)` in `src/shared/openspec/timing.ts` returns each ticked task's busy time by id. `readChange` in `src/openspec-reader/scan.ts` attaches it to the parsed tasks as an optional `busyMs`.
- **Why here:** `timing.ts` is erasable TypeScript that imports nothing, so `npm run timing` can share it.
- **Rejected:** computing the split in the panel. It would have meant sending the raw log events to the panel, which weighs on the 1 MiB / 10,000-object answer limit for no gain.
- **Leftover:** the script still has its own copy of the split. Switching it to `taskTimes` is a follow-up, not part of this change.

### One remembered `rowTimes` flag per scope, not one per change
The first version stored `times` on each change's memory and toggled it from the progress row's (i). It moved to the Spent cells, so one press shows every row's time.
- **Shared across views:** the archived list, the Active, Todo and Done lists and both change pages read and write the same `ScopeMemory.rowTimes` (`toggleRowTimes()` in `src/widgets/changes/state.ts`).
- **Why one flag:** times are a way of looking at the panel, not a fact about one change, so a flag per view would only add presses.
- **Migration:** an absent flag means hidden, so memory saved before this change needs none.

### The Spent cell's button lives in the dashboard
`DashboardCell` gained an optional `info` (`ProgressInfo`). `dashboard()` draws an `xs` ghost `IconButton` after the heading, outlined while `on`, inside a row 16px tall so the cells' values stay level. `spentInfo(key, state)` builds the button for every page.
- **When it shows:** a list shows it when its "Spent" isn't "–". A change's page shows it when some task has a time, because those are the rows it can affect.

### Where a row's time goes
- **Change and group rows:** the time goes into the row's `trailing` slot, before the count, as `<time> ·`.
- **Task rows:** the time goes before the expander.
- **Open task:** the time moves to the end of its wrapped text through `treeNode`'s `wrap.after` and `inlineLine({ after })`. No-break spaces join the dot and the time to the last word, so they wrap together.
- **Rounding:** `rowTime()` drops a time that rounds to "0s", so a task ticked in the same edit as the one before it shows nothing.

### Month dividers are drawn by the list, from consecutive runs
`monthStarts()` groups consecutive archived changes by `archiveMonth()`.
- **Why runs are enough:** the archive comes newest first, so each month starts once.
- **Text:** a divider's text is the month label, plus ` · <spentTotal>` when the month has logged time. Its lines are separators that give way before the text truncates.

### Colors
- **Rows:** `countText()` in `src/shared/ui/progress.tsx` picks the warning tone while some tasks are left, a muted total with none checked, and the success tone once all are done.
- **Dashboards:** `tonedValue(text, tone)` colors the "Tasks" cells the same way, except an archived change's page, which keeps `0/<total>` orange.
- **Unchanged:** the progress row's own count stays muted, so the row and its details don't repeat the same color.

### Dashboard spacing
An 8px spacer between a change page dashboard's cells and its progress row keeps the row from reading as part of the last cell. List dashboards have no progress row.

## Risks / Trade-offs

- **The layout estimate goes stale.** If a time's nodes change, "expand all" could build a layout Orca refuses. → `countThatFit` counts 3 nodes per timed row, 3 per group and 5 per open group's task. A test with 100 archived changes keeps the drawn size under 4,500, and the code comments in `list.tsx` name the node counts.
- **`taskTimes` depends on today's log format.** → It mirrors `npm run timing`, and its test covers the split. `record-exact-change-time` will have to update both together.
- **Narrow panels.** In the four-cell dashboards (Todo, and Active with its Done cell), the button cuts the "Spent" heading short below about 380px ("Spe…" at 340px). → The value was already truncated at 300px. Moving the button after the value, or hiding it at small widths, remains an option.
- **Shared flag surprise.** Turning times off on a page also turns them off in the lists. → This is intended (one way of looking at the panel), and the button's state shows it everywhere.
