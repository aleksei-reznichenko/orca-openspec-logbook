# Design

## Context

See `proposal.md` for the motivation, and the specs for the behavior. This change records work done first, in direct edits, so the decisions below are the ones made along the way, with what was tried and dropped.

What it builds on:
- `src/app/` derives the route and hands each page its key, its callbacks and the list state the list and change pages share. Nothing below `app/` reads the route, and the layer rules keep pages from importing `app/`.
- `shownTab` is persisted. A plain `atom` is not, and Orca unloads a hidden panel, so a plain atom starts over each time the panel is shown.
- `dashboard()` in `src/shared/ui/dashboard.tsx` draws every dashboard: the lists' and the change pages'. `slot`, 24px, is the width of the extra-small button whose chevron starts a change's row in the list and a group's row on a page.
- The CLI gives a change the status `complete` once every task is checked, `no-tasks` without tasks and `in-progress` otherwise, and its counts agree with it.

## Goals / Non-Goals

**Goals:**
- The tab's state lives in `app/`. The Active page gets it as a plain value and filters the changes itself, so no page reads navigation.
- One `dashboard()` for every dashboard, so the lists' and the change pages' can't drift apart.

**Non-Goals:**
- Remembering the tab's state from one showing of the panel to the next (see Decisions).
- A state of its own for changes without tasks.

## Decisions

### The tab's label is its state, and a press on the selected tab steps it

A press on the tab that is already selected did nothing, so it was free, and the label shows the state where the person already looks. A press on another tab only selects it, so moving between tabs never changes what a list shows.

Alternatives: a segmented control or filter buttons in a row under the tabs, which costs a row and adds nodes on every tab; a menu, which hides the states behind a second press.

### "Active", "Todo" and "Done"

- "Done" over "Closed", which was offered: the dashboard's "Done" cell and the CLI's `complete` already say done, and "Closed" reads as archived.
- "Active" over "All", which the full list was named for a while: next to "Archived", "All" reads as everything the panel holds. "Active" is already the panel's word for a change that isn't archived ("No active changes", the "Active changes" button), as it is OpenSpec's. Its weak spot is that next to "Done" it can read as "being worked on".
- In code the states stay `all`, `todo` and `done` (`ActiveView` in `src/app/navigation.ts`), and their names are in `activeViewNames`, so a rename touches the names alone. An `active` state of the Active tab would read worse than `all`.

### The order is Active, Todo, Done

That is the order in which the person named the states. From "Todo", where the tab usually starts, one press shows what is done and the next everything.

### "Todo" is a change with an unchecked task, and "Done" the CLI's `complete`

`hasTasksLeft()` and `isDone()` in `src/entities/change/progress.ts` tell the states apart. A change without tasks is in neither, as its work is still to plan, so it shows on "Active" alone. `currentChange()`, the first incomplete change that the changes button opens, uses `hasTasksLeft()` too, so it is always a change that "Todo" lists.

The first version listed on "Todo" every change that wasn't done, those without tasks included. The person asked to leave those out.

### The default follows the reads, and a choice lasts one showing

`activeChoice` is a plain atom, `null` until the person picks a state, and `activeView` derives the state from it: the choice, or "Todo" while any active change has an unchecked task, and "Active" otherwise. The empty states' button, `showAllActive()`, picks "Active".

The choice isn't persisted as `shownTab` is: a list left on "Done" would hide the work to do the next time the panel opens, and the default already opens on it. Orca resets a plain atom when it unloads a hidden panel, so one showing needs no code.

### The page gets the state as a value

`routes.ts` passes `activePage()` the state as `listing`, and `onShowAll`. The page filters the changes of `panelData`, draws the dashboard of what it lists, and picks the empty state: "No active changes" without any active change, whatever the state, and otherwise the state's own. The changes button and its counts take the listed changes, so they act on what shows.

### A dashboard per state, with one cell of its own

Every state keeps "Updated", "Changes" and "Tasks" where they are and changes only the third cell, so the dashboard doesn't shift as the state does: "Done" on "Active", the changes that can be archived; "Left" on "Todo", the tasks still unchecked; and "Oldest" on "Done", how long the done change updated least recently has waited to be archived. Each sums up the listed changes. With nothing listed, it shows dashes and zeros above the empty state, as an empty "Active" list did already.

Alternatives: "Started" on "Todo", the changes with a task checked, as "Left" follows from "Tasks"; no third cell on "Done", where "Oldest" repeats "Updated" while only one change is done. The person kept "Left" and "Oldest".

### The dashboard's layout

- **Equal cells.** Each cell grows from a width of 0, with no minimum, and its two texts end in an ellipsis. Before, cells gave way in a set order, the time first. Equal cells keep the lines between them still while a value changes, and Orca updates "Updated" every second at first.
- **No progress row in the lists.** The rows below already show each change's progress, and a change's page keeps its own.
- **A line before every cell, and an inset.** `inset` starts the row of cells that far in and puts a line before the first cell as before the others. The lists and the change pages pass `slot / 2`, 12px, so the first line stands over the middle of the 24px buttons whose chevrons start the rows below. A line keeps 8px from the text before it and 11px before the text after it, `slot / 2 - 1`, so with the 1px line the first cell's text starts 24px in, where the rows' names start, right after their buttons.
- **Height and padding.** Each cell keeps 8px above and below its text, and the row is 56px tall, two lines of text and that space, as Orca's vertical separator is only as tall as the height its row is given.
- **The progress row from the edge.** On a change's page it starts at the left edge, whatever the inset, as the person asked.
- **Tried and dropped:** a divider under the cells while there is no progress row, and a progress row indented with the cells.

### The specs take the page's status words

A change's page says "Done", "Ongoing", "Partial" and "No tasks" (`statusLabel()` in `src/entities/change/labels.ts`), and its tests check those words, while its spec said "Completed", "In progress" and "Incomplete" from before this change. The specs take the page's words, which are short for cells that are equally wide. This was a non-goal at first; the person chose to settle it here, before archiving.

### The time is rebuilt from the transcript

The edits came before any OpenSpec phase, so the timing hook kept none of their turns. `timing.jsonl` gets them from the session's transcript: a prompt where each prompt was typed, a stop at the turn's last entry, an "apply" phase at the first prompt, and a tick for each task at the end of the turn that finished it. Each of these events is marked `"src": "transcript"`. The report sorts events by time, so they sit among the hook's own. The tasks were written already ticked, which the hook doesn't count as ticks.

## Risks / Trade-offs

- [Equal cells cut a value that is long for its cell, such as "Ongoing" on a change's page, which ends in "Ongoi…" at the panel's usual width, where cells that gave way in order cut the time first] → The values are short words and numbers; shots at 280px and at the usual width show what is cut.
- [The Active tab is as wide as its label, so "Archived" and "Specs" move a few pixels when the state changes] → Accepted. The tabs still keep their places when the changes button comes and goes.
- [A choice isn't remembered, so someone who works from "Done" picks it at each showing] → The default opens on the work to do. Remembering it would be a small change if asked for.
- ["Active" can read as "being worked on" next to "Done"] → It is the panel's word for unarchived changes, and "Archived" stands beside it.
- [The rebuilt time is approximate: a turn ends at its last entry in the transcript, and messages sent during a turn count toward that turn] → Marked as rebuilt, and limited to this session.
