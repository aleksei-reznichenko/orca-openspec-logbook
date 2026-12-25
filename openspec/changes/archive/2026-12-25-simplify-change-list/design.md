# Design

## Context

See proposal.md for the why. What shapes the approach:

- `changeDetails()` (`src/widgets/changes/details.tsx`) draws a change's content in both places. Three of its arguments exist for the list alone: `head` (the goal, the progress row and the strip, which the page pins above instead), `openButton` and `closed` (the last branch leaves out its divider, as the list's own follows). `closed` also runs through `spentView()` and `proposalView()`.
- `countThatFit()` (`src/widgets/changes/list.tsx`) adds up what every part of every expanded change could draw, so "Expand all" stays under Orca's 5,000 nodes. It takes seven arguments and counts groups, tasks, wrapped texts, phases, footer branches and proposals.
- About 100 tests in `details.test.tsx`, `spent-view.test.tsx` and `proposal-view.test.tsx` reach the task groups and the views through the list, by keys that start with `changes-`. On a page, the same parts have keys that start with `change-page-`.
- A change's time and proposal are read only for the views that a draw notes (`noteSpentView()`, `noteProposalView()`).

## Goals / Non-Goals

**Goals:**
- The list and the page each have code of their own for what they show, with no flag that says which one is drawing.
- What an expanded change costs in a layout depends on the change alone, not on choices made about it.
- The tests pass after each group of tasks, so the move of the tests is checked before the list changes.

**Non-Goals:**
- Changing how the page looks, or its keys.
- Changing the panel's saved memory, the worker or the protocol.
- Raising the limit from which a proposal is drawn whole (`mostNodes`), though a page now has more room for one.

## Decisions

### The list gets a function of its own

`changeSummary()`, in a new `src/widgets/changes/summary.tsx`, returns an expanded row's rows: the goal with the change's days, and "No tasks yet." or "No goal recorded." where the change lacks them. `changeDetails()` then serves the page alone and loses `head`, `openButton`, `closed` and `labelStart`, which is always 0 there. `spentView()` and `proposalView()` lose `closed` too. The progress row stays with the page's dashboard, and loses the arguments that only the list set, `inset` and `paddingY`.

Alternative: a `short` flag on `changeDetails()`. It would be the fourth flag for the same question, and most of the function would sit behind it.

### The open button is the row's `end`

`treeNode()` already has an `end` slot after `trailing`, where the Sessions footer puts the same button on a change's row. The list uses it too, so names, counts, progress lines and buttons line up between the list and the footer. A count's progress line moves 24px in from the right edge, and a long name is cut that much sooner. The key stays `changes-open-<change>`.

Alternative: the button in the expanded row. It keeps the names' room, but opening a page from a collapsed row takes two presses, and that is now the only way to a change's tasks.

### An expanded row is the goal and its days

The plan first kept the progress row and added a "Next" line with the first unchecked task. While they were being built, the person dropped the bar, the line of text under it and "Next", and asked for the text of the page's header instead, without its count of artifacts and the time of the last sync. The row already ends with the count and a small bar, and with the time or the cost when the Spent cell's button asks for them. The page has the rest one press away.

The page's header and the list draw it with one function, `goalAndFacts()` in `summary.tsx`: the goal, then the facts it is given. `changeDays()` gives the days, and `changeFacts()`, for the page, adds the artifacts to them.

What the list no longer tells without a page: a change's rough span in days, the day it was archived (the month's divider stays) and its next task.

A change with neither a goal nor a `created:` date says "No goal recorded.", as a row that opens on nothing looks broken. The CLI writes the date, so few changes need it.

Alternative: no details button for such a change. Rows would then differ in form, and "Expand all" would skip some without saying why.

### Room at the end of the text under a title

The person asked for it while this was being built. `underTitle()` draws every such text, the worktree's facts, a change's goal and facts on its page and its goal and days in a list, so it alone ends each with an empty box of 12px, half of the 24px icon button that ends the line above: the header's (i) button, or the row's open button. The box costs a node more for each expanded change.

### One yellow for a count and what is left

Also asked for then. `countCell()` gives the "+7" after "4/11" the warning tone of the count, in place of the danger tone: work that is left is no error. Its smaller text and its place at the cell's right end still tell the two apart.

### Two steps for the changes button

`changesToggle()` keeps its key and place. While every change that fits shows its details, a press hides them all, otherwise it shows those that fit. It no longer calls `chooseGroups()`. The first incomplete change still starts expanded through `showsDetails()`, so the list opens as before.

Alternative: keep the middle step without its groups. A step that leaves one short summary open isn't worth a press in every round.

### The count of what fits depends on the changes alone

`countThatFit(changes)` keeps the fixed parts: the 500 nodes left over, the Sessions footer, the month dividers, and each row with its busy time, mark and goal. To each row it adds the open button, and for an expanded change its one or two lines, the guide and the divider. `spentViewNodes()`, `proposalViewNodes()` and the counts of groups, tasks and wrapped lines go. `partNodes()` stays, as it decides when a proposal is drawn whole.

An expanded change costs 13 nodes over its row, or 17 with two lines, so 100 archived changes fit without a footer. With the largest footer, or with many active changes, they don't all fit, and "Expand first <number>" is still needed.

### Saved choices stay as they are

`ChangeMemory` keeps its shape and its version. `details` still says whether a row is expanded. `groups`, `tasks`, `view`, `artifact`, `phases`, `footer` and `sections` are read by the page alone, which already followed them. So nothing is migrated, and a person who goes back to an older version finds the choices there.

### Reads need no change

The list no longer draws a Spent or a Proposal view, so it notes none, and the heartbeat reads a change's time or proposal only for the open page. The maps by key in `timingData` and `proposalData` stay, though they now hold what one page at a time asks for.

### Tests move first, while both places still work

The tests of the groups and the views move to the page while the list still draws them. They pass against today's code, so a failure in this step is a mistake in the move, and one in a later step is a mistake in the change. `openPage()`, `pressChevron()` and `openGroups()` (`src/testing/panel.ts`) carry most of it. Tests of what the list alone did, such as two changes on different views at once, are rewritten to open one page after the other, or removed with the requirement they cover.

## Risks / Trade-offs

- [A person who worked from the list, with tasks expanded, now has to open the page] → One press on every row, and the page is remembered for each worktree.
- [A test is lost in the move, and with it a behavior of the page] → The specs' scenarios move one to one, so each scenario of `change-page` is checked against a test before the list changes.
- [The new count is too low, and Orca refuses the layout after "Expand all"] → The tests that draw 100 changes against the 5,000 nodes stay, with goals, marks, busy times and the longest footer.
- [Long names are cut sooner in a narrow panel] → Shots at 220, 280 and 320px before the change is done.
- [`change-page` grows to 89 requirements] → Accepted: it is one page with three views. A split by view, such as a capability for the Spent view, can come later without changing behavior.
- [The README's picture shows expanded rows that no longer exist] → It is replaced in this change, with its description.
