# Proposal

## Why

A task row shows only the first line of its task, cut with an ellipsis, and the tasks of this repo's own changes run to several hundred characters: at 280px the row shows about 40 of them. The details expander at the row's end, there for this, only shows a placeholder, "Details will show up here.", so there is no way to read a task in the panel.

## What Changes

- Pressing a task's details expander shows the task's full text in its own row, in place of the shortened first line; pressing it again shows the first line alone again.
- The full text shows each of the task's lines on a line of its own, wraps a line that does not fit onto the next, and, as the row does now, shows no Markdown code marks.
- While the full text shows, the task's number starts its first line, muted, as one block with the text, so what wraps starts under the number; the mark and the expander stay level with the first line.
- A task's number and its text, and a group's number and its title, are one line of text whether the task is expanded or not: the number, muted, then a space and the text, shortened with an ellipsis while collapsed. So the space after the number is the same in both states (an archived change's date keeps its own cell).
- The placeholder line "Details will show up here." goes away.
- The expander shows a plus while the details are hidden and a minus while they show, in place of the down and up arrows, and keeps its name ("Show details for task 2.1", "Hide details for task 2.1"), its tooltips and its place, and a task whose details the person left showing shows its full text.
- On a change's page, which draws the same rows, tasks behave the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: "Task rows" shortens the text to its first line only while the task's details are hidden; "Task details" shows the task's full text in its row instead of a placeholder line under it; a new "Full task text" says how that text shows; "Guides under open chevrons" and "Guides take no room" speak of the task's full text instead of its details line.

## Impact

- `src/shared/ui/tree.tsx`: `treeNode()` gets a way to draw its label wrapped, over several lines, with its row's parts aligned to the top.
- `src/widgets/changes/details.tsx`: a task row passes its full text while its details show, and no longer adds the placeholder line.
- Tests in `src/widgets/changes/details.test.tsx`, `src/shared/ui/tree.test.ts` and those that look for the placeholder.
- No change to the worker or to the data: `Task.text` already holds the full text, its lines joined by line breaks.
