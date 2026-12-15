# Proposal

## Why

Trying the Changes view in Orca showed that its rows were busy and hard to scan. Each change row carried two marks, one before the name and one implied by the count. The details button sat at the far right, away from the group chevrons it works like. Each artifact in the strip carried a mark of its own. Counts and marks didn't line up down the list. The panel on this branch has been reworked to read as one tree, and the `change-list` spec still describes the old layout, so this change brings the spec in line before the work is merged.

## What Changes

- Put a change row's details button at the row's start, where a group's chevron is, and drop the mark before the name.
- Show a count's mark after the count rather than at the row's start. A count shows one number when every task is checked ("16" rather than "16/16").
- Show no count and no mark for a change without tasks, and mute its name.
- Line up the marks of all counts, change and group alike, in one column at the right edge, the same column as the tasks' details expanders.
- Show the artifact strip as one row of pressable entries, each taking an equal share and shortening its name when the share is too narrow. The tasks entry shows as the current one, since the groups below are its content. Blocked and skipped artifacts are disabled. **BREAKING** (for the spec): artifacts no longer carry a mark per state, so done and ready artifacts now look the same.
- Mute a group title's leading number, as a task's number is muted, and give group counts the same count and mark as change rows.
- End each task row with a details expander that shows a line of details under the task. Until tasks have details to show, that line is a placeholder.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: change rows (button position, count format, no count without tasks), the change done mark (after the count, none without tasks), the artifact strip (entries instead of state marks), task groups (muted number, count format), task rows (details expander at the end), and a new requirement for showing a task's details.

## Impact

- `src/change-list.tsx` and its tests in `src/change-list.test.tsx`. Already implemented on this branch.
- `src/panel.test.tsx`: one expected row text changes with the new count format.
- No data, manifest or capability changes, and no new Orca approval: the panel stays at `sandboxed-ui`.
- Pressing an artifact or a change's name "opens" it. For now that only shows an "Opened: …" line under the list, as pressing a name already did, and what opening does is left to a later change.
