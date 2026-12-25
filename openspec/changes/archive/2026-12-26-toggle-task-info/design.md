# Design

## Context

See proposal.md for the why. What shapes the approach:

- `changeStatus()` (`src/widgets/changes/list.tsx`) draws the end of a change's row in the lists and in the Sessions footer. Both give it `amount`, what rows show at their end.
- `rowAmount()` (`src/widgets/changes/state.ts`) is one choice for the whole panel: `none`, `time` or `cost`. The lists, the change pages' groups and tasks, the Spent views and the "Spent" cells (`spentCell()`, `spentInfo()`) all read it.
- `shareBadge()` (`src/shared/ui/progress.tsx`) already draws an amount with a 24px line filled to a share, for the Spent view: its text is muted and its line in the theme's accent.
- `dashboard()` can draw an info button after any cell's heading, also in a cell with an addition such as "+4".
- Orca has five tones: neutral, accent, success, warning and danger. The accent is the theme's, so it isn't the same color for everyone: it is green in the theme this was planned in.
- Orca refuses a layout over 5,000 nodes, and `countThatFit()` counts what each row can draw at most.

## Goals / Non-Goals

**Goals:**
- One place decides what a list's rows show, and the rows, both cells and the footer follow it.
- With tasks shown, everything draws the same nodes as today, but for the new button.

**Non-Goals:**
- Changing `rowAmount()` for the change pages and the Spent views.
- Changing the worker, the protocol or what is read: times and costs are in the panel already.

## Decisions

### A choice of its own, beside the one for times and costs

`rowTasksChoice` in `src/entities/change/memory.ts` is a boolean atom next to `rowAmountChoice`, `true` until the person presses the button, and persisted for the whole panel in the same way. An older version of the panel ignores it, so nothing is migrated.

Alternative: more values of `RowAmount`, such as `time-alone`. The change pages and the Spent views read that type and would each have to map the new values back, though hiding tasks doesn't concern them.

### What a list's rows show is worked out, not stored

`rowEnd(listed)` in `state.ts` returns `{ tasks, amount }` for a list of changes:

- `tasks` is the choice, or `true` where `canHideTasks(listed)` says that no listed change has the amount its row would show: a cost while rows show costs, else a busy time. It asks `rowAmountText()`, which writes the rows' amounts, so a list hides its tasks only for something that shows;
- `amount` is `rowAmount()`, but `time` in place of `none` while `tasks` is `false`;
- `kept` is set where the tasks show against the choice.

`busyTotal(listed)` alone, whether a change has a log, isn't enough. A new log holds lines of 0 ms until the first tool or stop, and a log whose requests the rates can't price has a time and no cost. In both cases the rows would lose their progress lines for nothing.

The pages of the two lists call it once and hand the result to `changesContent()`, `spentCell()` and the new `tasksCell()`. A change's page hands `spentCell()` `{ tasks: true, amount: rowAmount() }`, so its button keeps three steps. `nextRowAmount()` takes the same object and skips `none` while tasks are hidden, and while they are `kept`: a press there from costs to `none` would be named "Hide costs" and show times. `canHideTasks()` also says whether the "Tasks" button shows.

So hiding tasks writes one boolean, and showing them again finds the stored `none` as it was. A press of a "Spent" button does write, and what it chose stays.

Alternative: write `time` as tasks are hidden. Showing them again would then leave times in rows that had none, unless a third value remembered what was there.

### A full bar is the largest change

A time or a cost has no 100% of its own. On this repository's 32 archived changes with a log (31h 52m and $760), as the shares of a 24px bar:

| A full bar is | The longest change, 6h 19m | Bars of about 2px or more |
|---|---|---|
| the total of the list | 5px | 3 of 32 |
| the largest change | 24px | 23 of 32 |

The person chose the largest. It is taken among all active changes, or all the archived ones the panel holds, not among those a state of the Active tab lists. So a bar keeps its length from "Todo" to "Done", and the footer's rows can use the same number. `largestAmounts` in `src/entities/change/` is a derived value for each of the two lists, so it is worked out again only when a read brings something new.

### The colors tell whether the change is done

The person first asked for blue, and then for the colors that counts have. No tone of Orca's is blue in every theme, so blue would have taken an image for the bar, and the text couldn't have had it at all. With the count's own colors, the color goes on saying whether a change is done and the length says how much it took.

The pairs stay those of a count today: text in the success tone over a line in the accent, or both in the warning tone. `isDone()` picks between them, so a change without tasks is yellow.

### One more way to draw a badge

`shareBadge()` takes an optional `tone`, `success` or `warning`, for its text and, through the rule above, its line; without it, it draws as today for the Spent view. While tasks are hidden, `changeStatus()` draws:

- with an amount, the box keyed `<id>-time-<change>` that it has today, holding the muted count and a dot, then `shareBadge()` keyed `<id>-amount-<change>`;
- without one, `shareBadge()` keyed `<id>-count-<change>` with the muted count and no share, which leaves the bar's place empty, so the texts of all rows still end in one column.

The words of a count, "2/11", or "4" for none of 4, move out of `countText()` into a function that both use.

### The footer asks the Active tab's list

A list without times keeps its tasks, and the footer's rows have to agree with it. So the footer needs the changes that the Active tab lists on its current state. The filter for them leaves `src/pages/active/page.tsx` for `listedActive()` in `src/entities/change/progress.ts`, and `src/app/sessions.tsx`, which may read `activeView`, calls `rowEnd()` with it.

Alternative: decide from all active changes. That is simpler, but on "Todo" with no logged change, while a done one has a log, a change would end one way in the list and another in the footer.

### The count of what fits

A row draws as many nodes at most as today: the count and the amount change places, and one bar replaces the other. But a bar of a time is filled for a change with no task checked too, and `countThatFit()` counts the 5 strips that fill a line only for changes with a checked task. It then counts them for those with a busy time as well, whether or not tasks are hidden, as it does for all that one press can turn on.

## Risks / Trade-offs

- [One long change makes the others' bars short, as 6h 19m does here] → Accepted with the largest as the measure. The exact amount stands before each bar.
- [A list of one change shows a full bar, which says nothing] → Accepted: a rule for that case would make bars mean two things.
- [A green bar that is only partly filled could read as unfinished work] → The count before it is muted and shows one number, as for every finished change, and the first cell is headed "Busy" or "Cost".
- [In a narrow panel, "Tasks" and its button may not fit beside a wide "Spent" cell] → The heading ends in an ellipsis and the button keeps its size, as in "Spent". Shots at 220, 280 and 320px before the change is done.
- [The person hides tasks and forgets the button] → It stays in the same place, named "Show tasks". The "Tasks" cell keeps its numbers.
