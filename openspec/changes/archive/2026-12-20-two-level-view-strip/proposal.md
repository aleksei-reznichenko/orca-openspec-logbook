# Proposal

## Why

A change's strip mixes two kinds of choice on one level: Tasks, the view people use most, sits beside three planning artifacts, while the change's time hides behind a zap icon at the strip's end. In a narrow panel "Proposal" is the first name cut. The Time view already has a second row of its own, Busy or Cost, so a two-level strip is a pattern the panel already draws. Grouping the planning artifacts under one entry frees the room to make the time a named entry.

## What Changes

- **Three entries on the strip.** A change's strip shows "Tasks", "Artifacts" and "Spent", in that order. "Spent" is the name the dashboards' Spent cell and the progress row already give a change's time and cost.
- **An Artifacts row.** While Artifacts is the current entry, a second row of entries shows under the strip: the change's artifacts other than tasks, in their order, "Proposal", "Specs" and "Design" on spec-driven changes, drawn as the strip's entries are and spanning the row's width. The current one's view shows under that row: for now the same muted placeholder lines, such as "Design will show here."
- **Spent replaces the zap button.** The zap button goes; "Spent" shows the change's time and cost, unchanged, with its Busy and Cost row. It is disabled for a change without a timing log, as the zap button was.
- **The Time view becomes the Spent view.** It is named after its entry everywhere, in the specs and the code: "Time view", "Time measure", "Time amounts", "Time items" and "Remembered time measure" become "Spent view", "Spent measure" and so on. Names that mean time itself, such as a change's busy time, wall time and time breakdown, stay.
- **Artifacts remembers its own choice.** Pressing Artifacts shows the artifact last chosen in its row for that change, or the first enabled one. That choice is kept with the change's view: per change, for the sample changes and each worktree, across a hidden panel and restarts, and shared by the list and the change's page. A view saved before this change as Proposal, Specs or Design shows again as Artifacts with that artifact chosen.
- **Disabled entries.** Artifacts is disabled only when every artifact under it is blocked or skipped. In its row, a blocked or skipped artifact's entry is disabled, as on the strip today. A change whose only artifact is tasks shows no Artifacts entry.
- **On a change's page**, the strip stays pinned as before; the Artifacts row scrolls with the view under it, as the Spent view's measure row does.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the artifact strip holds Tasks, Artifacts and Spent; a new Artifacts row; the "Time button" requirement is replaced by a Spent entry; the change views, the groups button in the list, the remembered view and the reading of a change's time follow the new entries; the Time view's requirements are renamed to the Spent view's, and those that mention it reworded.
- `change-page`: the groups button's place, the page's content and the choices shared with the Changes view follow the new entries; the Artifacts row scrolls with the page's content; "Time view on a change's page" becomes "Spent view on a change's page".
- `panel-data`: "Reading one change's time" names the Spent view.

## Impact

- **Panel:** `src/widgets/changes/details.tsx` (`stripViews`, `shownView`, `artifactStrip`; `timeButton` goes; the Artifacts row before a placeholder line), `src/widgets/changes/list.tsx` (`countThatFit()`: the Artifacts row's nodes, no zap button), `src/widgets/changes/state.ts` (choosing an artifact), `src/widgets/changes/time-view.tsx` and its test renamed to `spent-view.tsx`, with `timeView()`, `timeViewNodes()` and `noteTimeView()` renamed after it, `src/entities/change/memory.ts` (an `artifact` field in `ChangeMemory`, and old views read as Artifacts).
- **Persisted memory:** `view` now holds `tasks`, `artifacts` or `spent`, and `artifact` the chosen artifact. A saved `proposal`, `specs` or `design` view is read as `artifacts` with that artifact, and a saved `time` as `spent`, so nothing is lost and nothing needs rewriting.
- **Docs:** CLAUDE.md's mentions of the Time view and its zap button.
- **Tests:** those that press the zap button or read "Show time" and "Hide time", the strip's entries, or a Proposal, Specs or Design entry on the strip.
- **Out of scope:** the content of the Proposal, Specs and Design views; a strip for a change without artifacts, which still shows none, so no Spent entry either.
