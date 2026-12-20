# Proposal

## Why

A change's artifact strip looks like tabs, but only Tasks shows anything. A press on Proposal, Specs or Design just leaves a muted "Opened: <change>/<artifact>" line behind. A change's time has no place of its own either: the "Time details" button that stood for it was removed from the code, and the spec still describes it. Making the strip switch what the change shows gives each artifact, and the change's time, a view to grow into. For now those views are placeholders.

## What Changes

- **The strip switches the view.** Each entry of a change's artifact strip shows its own view under the strip, in place, in the list and on the change's page alike. The chosen entry shows as the current one instead of always Tasks.
  - Tasks shows the task groups and tasks, as today.
  - Proposal, Specs, Design and Time each show a muted placeholder line.
- **A Time button.** A zap icon button right after the divider that follows Design shows the Time view, and a second press goes back to Tasks. It is enabled only for a change with a timing log, so it is disabled for one whose time is only a rough span, or that has no time at all. Live shots showed a fifth named tab doesn't fit: at 220px, two of the five shrank to nothing.
- **A remembered view for each change.** The view is kept per change, shared by its list row and its page, separately for the sample changes and each worktree, across a hidden panel and restarts, and forgotten with the change's other choices. A change nobody chose a view for shows Tasks. A remembered view whose entry is disabled shows Tasks instead.
- **The groups button follows the Tasks view.** It shows only while the Tasks view does. Its place stays empty in the other views, so the entries don't move.
- **The list's details start with the progress row.** In the list, a change's progress row now comes before its artifact strip, so the strip sits right on the view it switches, as on the change's page.
- **The "Opened" line goes.** It isn't in any spec, so this removes code only.
- **The "Time details button" requirement goes.** The button was already removed from the code; the zap button takes its place.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the artifact strip switches the view and gains a Time button, and a change's view is remembered; the progress row moves above the strip; the groups button in the list shows only with the Tasks view; the "Time details button" requirement is removed.
- `change-page`: the page's content follows the chosen view; the groups button shows only with the Tasks view; the view is shared with the Changes view.

## Impact

- **Panel:** `src/widgets/changes` (`details.tsx`: the strip, the views and the details' order; `list.tsx`: `countThatFit()` and the "Opened" line; `page-parts.tsx`: the page's content and its "Opened" line; `state.ts`: the view's state and its press), `src/entities/change/memory.ts` (a view per change in `panelMemory`; `opened` goes).
- **Layout limit:** `countThatFit()` counts each change by the view it shows, and the Time button's nodes.
- **Persisted memory:** a new optional view per change. A missing one reads as Tasks, and an `opened` value saved before is ignored, so nothing needs migrating.
- **Sample changes and tests:** the samples already cover a change with a log, one with only a rough span and one without either; tests that read the "Opened" line, the strip's entries or the details' order change.
- **Out of scope:** the content of the Proposal, Specs, Design and Time views.
