# Proposal

## Why

The Active tab lists every active change at once, so the changes with work left mix with those that only wait to be archived and those not planned yet, and its dashboard counts them all whichever the person is after. The dashboards also sit apart from what they sum up: the lists' progress row repeats what the rows below already show, and the cells start at the edge rather than where the rows they describe start.

The work was done first, in direct edits during one session, and is recorded here afterwards so that the specs catch up with the panel. One rename is left to do. The session's time, which no log kept while the edits were direct, is rebuilt from its transcript in `timing.jsonl`.

## What Changes

- The Active tab gets three states, and its label names the one it is in: "Active" lists every active change, "Todo" only those with an unchecked task, and "Done" only those with every task checked. A change without tasks shows on "Active" alone.
- A press on the Active tab while it is selected moves it on, from "Active" to "Todo", "Done" and "Active" again. A press while another tab is selected selects it in the state it was left in.
- Until the person chooses a state, the tab is on "Todo" while any active change has an unchecked task, and on "Active" otherwise, following each read. A choice lasts until the panel is hidden or reloaded. Which tab is selected is still remembered, as now.
- "Todo" and "Done" each get an empty state for when there are active changes but none for the state: "Nothing to do" and "Nothing done yet", each over a button, "Active changes", that moves the tab to "Active". Without any active change, every state shows "No active changes", as the tab does now.
- The Active tab's dashboard sums up the changes listed, not every active change. Its third cell is the state's own: on "Active", "Done", the number of those with every task checked; on "Todo", "Left", the number of their unchecked tasks; on "Done", "Oldest", how long ago the least recently updated of them was last updated, as "Updated" gives the most recent.
- The dashboards of the Active and Archived tabs lose their progress row.
- Every dashboard's cells are equally wide, whatever their text, and a text too long for its cell ends in an ellipsis. No cell gives way before another, as the time, the date and a change's status did.
- Every dashboard starts with a line before its first cell, over the middle of the chevrons that start the rows below it, and its first cell's text starts where the rows' names do: in the lists over the changes' names, and on a change's page under the change's name and over its groups'. A change's page keeps its progress row, which starts at the left edge.
- The change-page spec takes the status words that a change's page shows: "Done", "Ongoing", "Partial" and "No tasks", where it said "Completed", "In progress" and "Incomplete". The page itself doesn't change.
- The full list was named "All" for a while, which reads as everything the panel holds. It goes back to "Active", and the empty states' button reads "Active changes". This rename is the task left.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`:
  - "Views": the Active tab is named after its state.
  - "Empty states": the empty states of "Todo" and "Done", whose button moves the tab to "Active".
  - "Selected view marking": the Active tab's label is no longer always "Active".
  - A new requirement for the Active tab's states: what each lists, their order, which one the tab starts on and how long a choice lasts.
- `change-list`:
  - "List dashboard": no progress row, equal cells, the line before the first cell, the alignment with the rows, and the cells of each state.
  - "List dashboard's values": they sum up the changes listed, with "Left" and "Oldest".
- `change-page`:
  - "Change dashboard": equal cells, laid out and aligned as the lists' are, a progress row from the left edge, and the page's status words in its scenarios.
  - "Change dashboard's values": "Status" reads "Done", "Ongoing", "Partial" or "No tasks", as the page does.

## Impact

- `src/shared/ui/dashboard.tsx`: equal cells with room above and below their text, an inset, a line before each cell, and a progress row from the edge.
- `src/app/navigation.ts`, `src/app/routes.ts` and `src/app/layouts.tsx`: the Active tab's state, what a press on the tab does, and its label.
- `src/pages/active/page.tsx`: the changes each state lists, their dashboard and the empty states. `src/pages/archived/page.tsx` and the change pages pass the dashboard's inset, and the lists no progress row.
- `src/entities/change/progress.ts`: `isDone()` and `hasTasksLeft()`, which tell the states apart.
- The tests of each, with helpers in `src/testing/` for the tab's states.
- The status words need no code change: the page and its tests use them already.
