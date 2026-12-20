# Design

## Context

See proposal.md for why. Today:

- `stripViews()` (`src/widgets/changes/details.tsx`) lists one entry per artifact, Tasks first, then `time`. `artifactStrip()` draws every entry but `time` as a tab through `tabStrip()`, and `timeButton()` draws `time` as the zap button at the strip's end.
- `shownView(change, chosen)` gives the one view a change shows: the chosen entry while it is enabled, otherwise `tasks`. `changeDetails()` draws that view under the strip, and so does the change's page through `page-parts.tsx`.
- `ChangeMemory.view` (`src/entities/change/memory.ts`) holds the chosen entry's id: `proposal`, `specs`, `design`, `time` or `tasks`. `ChangeListState.views` (`src/widgets/changes/state.ts`) derives it, and `chooseView()` writes it.
- The Time view (`timeView()` in `src/widgets/changes/time-view.tsx`) starts with its measure row (`measureRow()`), already a second row of entries drawn by `tabStrip()`. Its reading is driven by `noteTimeView()` and `refreshTimes()` in `src/entities/change/data.ts`.
- `countThatFit()` (`src/widgets/changes/list.tsx`) counts 7 nodes for each artifact's tab and 1 for the zap button, and the Time view's nodes with `timeViewNodes()`.

## Goals / Non-Goals

**Goals:**
- A top strip of three entries and an Artifacts row, both drawn by `tabStrip()`, so they look like the panel's tabs and the measure row.
- The two-level memory of option (b): `view` holds the top entry, and a new `artifact` field holds the row's choice. Views saved before this change are read into that shape without writing anything.
- One name for the view, "Spent", from its entry through its id, its code and its specs.

**Non-Goals:**
- No change to what the Spent view shows, its measure row, or how a change's time is read: only how it is reached, and its name.
- No content for the Proposal, Specs and Design views.
- No strip for a change without artifacts.

## Decisions

### Naming: the view is Spent, the data stays time

The entry, the view and the code that draws it are all named Spent. Anything that describes time itself keeps its name. The line falls between the view and its data:

- **Renamed:**
  - the view id `time`, which becomes `spent`;
  - `time-view.tsx` and `time-view.test.tsx`, which become `spent-view.tsx` and `spent-view.test.tsx`;
  - `timeView()`, `timeViewNodes()` and `noteTimeView()`, which become `spentView()`, `spentViewNodes()` and `noteSpentView()`;
  - the doc comments and CLAUDE.md lines that say "Time view";
  - in the specs, the requirements "Time view", "Time measure", "Time amounts", "Time items", "Remembered time measure" and change-page's "Time view on a change's page". These are RENAMED to their Spent names and MODIFIED, with every mention reworded.
- **Kept:**
  - the timing data layer: `timingData`, `refreshTimes()`, `staleTimes()`, `timingOf()`, `sampleTimings`, `readTiming()`, `TimingBreakdown`, `timing.jsonl` and the worker's `openspec.timing`;
  - `TimeMeasure` and `chooseMeasure()`, as a measure of busy time or cost;
  - `startDrawing()`, as it notes every view drawn;
  - spec names that mean time itself, such as "Reading a change's time", "A change's time breakdown", "Unpriced time", and busy and wall time;
  - the user-facing texts "Reading the time…" and "Couldn't read the time: …";
  - scenario names. OpenSpec refuses a MODIFIED requirement that drops one of its current scenario names, so "Two changes' Time views" keeps its name, with its steps reworded.

*Alternative:* renaming only the view id (option A in explore). Rejected by the person in favor of one name throughout.

### Entry ids: `tasks`, `artifacts`, `spent`

`stripViews()` returns the top entries:
- Tasks: disabled while the tasks artifact is blocked or skipped, as today.
- Artifacts: present when the change has an artifact other than tasks, and disabled while every such artifact is blocked or skipped.
- Spent: disabled without `busyMs`.

A new `artifactViews(change)` returns the row's entries: the artifacts other than tasks, in the change's order.

### What shows: `shownView()` and `shownArtifact()`

- **`shownView(change, chosen)`** keeps its rule: the chosen top entry while it is enabled, otherwise `tasks`.
- **`shownArtifact(change, chosen)`** is new. It gives the artifact the chosen one while it is enabled, otherwise the first enabled one.

The fallback goes to the first enabled artifact rather than to Tasks, so that an Artifacts view never shows an empty row. As with the view, the stored choice stays as it is, so it comes back once it is enabled again.

### Memory: `view` plus `artifact`, normalized on read

`ChangeMemory` gains `artifact?: string`, and `compact()` keeps it. `ChangeListState` gains `artifacts`, derived as `views` is. A single function in `memory.ts`, `changeView(memory)`, reads a change's memory into `{ view, artifact }`:
- A `view` of `tasks`, `artifacts` or `spent` passes through.
- A saved `time` reads as `spent`.
- Any other value, the `proposal`, `specs` or `design` saved before this change, reads as `view: 'artifacts'` with that `artifact`, unless an `artifact` is already stored.

Writes:
- `chooseView(key, view)` writes the top entry and leaves `artifact` as it is.
- `chooseArtifact(key, artifact)` writes `view: 'artifacts'` and the artifact together, so a press in the row also selects Artifacts.

*Alternatives:*
- **Rewrite saved memories when the panel loads.** Rejected: only presses write `panelMemory`, and normalizing on read costs nothing.
- **Option (a), keeping the leaf in `view`.** Rejected in explore: pressing Artifacts would then need a second memory of the last artifact anyway.

*Rollback:* an older build finds no entry for a saved `artifacts` or `spent`, so `shownView()` falls back to Tasks. Nothing breaks, though a change last on Spent opens on Tasks.

### The Artifacts row: full width

`changeDetails()`, for the `artifacts` view, draws a row keyed `<id>-artifact-row-<change>`, then the current artifact's muted line, as now. The row:
- is drawn by `tabStrip()` at `labelStart` with `end: []`, right under the strip, which keeps its own 4px under it;
- has entries keyed `<id>-artifact-choice-<change>:<artifact>` and `<id>-artifact-choice-slot-<change>:<artifact>`;
- spans the row's width, keeping only the 9px `tabStrip()` leaves at the end of every strip. The Spent view's measure row leaves the same 9px, so both second-level rows end alike.

The row is part of the view, not of `head`, so on a change's page it lands in the scrolling body with the rest of the view (`page-parts.tsx` pins only the strip). That meets change-page's "Change page content" with no page-specific code.

*Alternative:* ending the row's entries where the strip's do, by passing `tabStrip()` as many null end buttons as the strip has. Rejected by the person: they wanted the full width.

### The strip's end

`timeButton()` goes. The end holds the open button, when given, and the groups button, as before, so the divider sits after "Spent". The strip loses a 24px slot and a 4px gap, which go to the tabs.

### Layout count

In `countThatFit()`:
- **The strip:** count 7 nodes for each of its entries, as `stripViews()` returns them, instead of 7 for each artifact and 1 for the zap button.
- **The Artifacts view:** its row costs the strip's boxes plus 7 for each entry, on top of the 5 for its muted line. `spentViewNodes()` counts what `timeViewNodes()` did.
- **A change without tasks:** its details have no progress row and no space by it (11), but on Tasks they draw "No tasks yet." (4). So the rest of its details counts 10 plus that line, not the flat 21 that assumed a progress row. Measured on 2026-12-20: such a change's details drew 39 nodes where 46 were counted. The overcount was there before, but cheaper strips let more changes fit, which took the unused room past the test's floor (3,473 drawn for 69 changes, under 3,500).

Keep `countThatFit()` in step with how the row draws (CLAUDE.md's Orca limits).

## Risks / Trade-offs

- **One more press to reach an artifact.** Reaching Design from Tasks now takes two presses. → The row remembers its choice, so after the first time it's one press on Artifacts, and the artifact views are placeholders for now.
- **Tasks still shows as current when its tab is disabled.** That's today's behavior when the tasks artifact is blocked. → Kept as is; the spec's "Blocked and skipped artifacts" scenario keeps it.
- **"Spent" no longer toggles.** A second press on Spent changes nothing, whereas a second press of the zap button went back to Tasks. → Tabs behave this way everywhere else in the panel; the REMOVED requirement's migration says so.
- **The rename mixes with behavior changes.** A file rename and new behavior in one diff are hard to review. → The rename is its own task group, done and tested first, before any behavior changes.
- **Uneven rows in a narrow panel.** The full-width row's entries are wider than the strip's above it, so the two rows' entry edges don't line up. → Accepted for the full width; check shots at 220, 280 and 320px.

## Migration Plan

Nothing to run. Saved views are read into the new shape (see above) and written in it on the next press. To roll back, revert the commit: a saved `view: 'artifacts'` or `'spent'` then shows Tasks.
