# Design

## Context

See `proposal.md` for the motivation, and the specs for the guides. What the design builds on:
- **The rows today.** `changeRow` in `src/widgets/changes/list.tsx` and `groupRow` and `taskRow` in `details.tsx`. Each is a row box holding, in order:
  - an indent box, on groups and tasks only;
  - a lead: an `xs` IconButton chevron, or a task's 16px mark box;
  - the text, after a muted prefix that keeps its width (`prefixedText()`: an archived change's date, a group's or a task's number);
  - a count at the right (`countBadge()`);
  - an end: a change's open button 2px on (`openGap`), a group's 26px of room in the list (`countInset`), or a task's details expander.
- **The rows are flat.** `changeList()` draws every change's row, its details and the divider after them as siblings in one box, `changes-rows`. The tests read that order (`rowKeys()`, the divider test) and the rows' own children: the details button first, the 2px box and the open button last, and a task's 37px indent box.
- **The indent rule** (`refine-changes-view`): a child's lead starts under its parent's text. `detailIndents()` derives the indents from `slot`, 24px, and the chevron's ink, which starts about 10px into its button. In the list, a group's chevron box starts 14px in, its title 38px in, and a task's mark box 1px before that, 37px in. On a change's page they are 0, 24 and 23.
- **The layout budget.** `countThatFit()` counts each part's layout nodes to stay under Orca's 5,000: 18 for a change's row, 18 for a group's, 13 for a task's and 16 for the rest of a change's details. The test "expands only the first changes that fit" checks that the total lands between 3,500 and 4,500.
- **Orca's renderer** (its bundle in `app.asar`, read on 2026-12-18):
  - a vertical `Separator` is `shrink-0 bg-border w-px h-full`, so it is only as tall as its box, which is why the dashboard's row sets 56px;
  - a `Box` with `align="stretch"` is `items-stretch`;
  - `background="muted"` is `bg-muted`: #f5f5f5 in the light theme, fainter than the border's #e5e5e5, and #262626 in the dark, brighter than the border's white at 7%.
- **The dashboards' first line.** Both dashboards pass `inset: slot / 2`, so their first line's left edge is 12px in, over the middle of a 24px chevron button at the left edge.

## Goals / Non-Goals

**Goals:**
- One node in `shared/ui` for every row of a tree, which the Specs tab and later views can draw with.
- A first step that changes no pixel, key or test, so the guides are the only visible difference and the second step's checks see them alone.

**Non-Goals:**
- A data-driven tree that walks items, as the gallery's `listRowTree` does (see Decisions).
- Orca's `Tree`, arrow keys, or a highlight that follows the pointer: Orca tells a panel nothing about the pointer.
- The changes and groups buttons, whose three-step logic stays where it is.
- The gallery's tree samples and the Specs tab.

## Decisions

### One node, a branch or a leaf

`treeNode()` in `src/shared/ui/tree.tsx` draws one row and, while the row is open, its children. It takes plain values and knows nothing of changes:
- `key`: the row's key, as the callers name rows today: `changes-row-<change>`, `changes-group-<change>:<n>` and `changes-task-<change>:<n>:<i>`.
- `inset`: where its lead starts. Left out, the row has no indent box, as a change's row has none today, while a group's has one even at 0, on a change's page.
- `lead`: either a chevron, `{ key, open, label, onToggle }`, drawn as today's `xs` ghost IconButton showing "next" or "expand", with the tooltip "Expand" or "Collapse"; or a mark, done or not, in a 16px box.
- `prefix` and `text`: the muted prefix that keeps its width, and the 12px text that ends in an ellipsis.
- `trailing` and `end`: what sits at the row's right end, such as a count, and what ends the row: the open button, the details expander or empty room.
- `children`: `rows`, a function of where the node's text starts, called only while the node is open. From the second step on, it also holds `key` and `guideKey`, the keys of the boxes the rows move into (see "The guide is a separator in a stretched box"): the callers name them, as the node knows nothing of changes.

In the first step it returns its row and its children as one flat array, so `changeList()` and `changeDetails()` keep the boxes, keys and node counts they have now. A task's details line still comes from the task's caller, after the task's row.

Alternatives:
- **A row alone**, with the callers drawing the children themselves. The first step would look the same, but the guides need the node to hold its children, so every caller would change again in the second step.
- **A data-driven `tree({ items, state })`**. The levels differ too much: a change's children start with an artifact strip and a progress row, each level opens by its own default (the current change, the current group), and an open change ends with a divider. Each difference would need a hook.
- **Orca's `Tree`**, rejected in `add-change-list` for the counts at the right, its 16px chevrons and its data-only items. That still holds.

### The children learn where the text starts

`children` receives `{ labelStart }`, where the node's text starts. A change's details put its artifact strip and progress row there. A child branch's chevron box starts 10px before it, and a leaf's mark box 1px before it (`childInset()`), so a child's lead sits under its parent's text. This is the rule `detailIndents()` holds today: it moves into the node with its constants (`chevronInset`, `markWidth`), and `detailIndents()` goes. `expanderTooltip()` and a task's mark move into `tree.tsx` with it.

On a change's page the groups have no parent node. `changeDetails()` starts them from a `labelStart` of 0, as its `inset` of 0 does today, and `childInset()` keeps a chevron box from starting before the left edge.

Because the children are a function, the second step can move them into a box of their own and hand them a `labelStart` measured from that box. The callers change only to name those boxes: `children` goes from the function alone to `{ key, guideKey, rows }`.

### The guide is a separator in a stretched box

An open branch's children go in a row box of their own, right under the branch's row, with `align="stretch"`. It holds:
- first, the guide's box, as wide as the node's inset plus half a slot plus 1px, with a vertical Separator at its right end, so the line's left edge is 12px into the chevron's button, under its middle;
- then the children's box, which takes the rest of the width and holds the children.

The guide's box stretches to the children's height. CSS counts a stretched item's height as definite, so the Separator's `h-full` should fill it. A change's line therefore starts right under its row, runs along everything its details show, and ends with them. The divider stays after that box, outside it, so the line ends before the divider. A task's details expander is not a chevron, and a task's details line stays among its group's children.

Every line falls in an indent that is empty now:
- a change's line is at 12px, and its children start at 14px or later;
- a group's line is at 26px in the list and 12px on a change's page, and its tasks' marks start 11px after it.

Inside the children's box, `labelStart` is measured from the box, so every row starts where it does now, as "Guides take no room" asks.

Keys: `<id>-children-<change>` and `<id>-guide-<change>` for a change's boxes, with `:<n>` after them for its nth group's. They don't start with a row's key, because tests find a row's parts by the path through it (`/changes-row-`), and `rowKeys()` doesn't list them.

Alternatives:
- **Segments drawn by each row**, as tall as the row, one for each open level above it. That costs about 2 more nodes per row and per level, and every kind of row would have to know the levels above it. It is the fallback if the stretched box can't hold the line (see Risks).
- **A 1px box with `background="muted"`**. It stretches for sure, but it is fainter than the dividers in the light theme and brighter in the dark.
- **A box with a border**. The color is right, but the line is 2px wide, as a box draws its border on all four sides.

### Counting the guides

An open branch adds 4 nodes: the box around its children, the guide's box, the line and the children's box. `tree.tsx` exports that count. `countThatFit()` adds it for each change whose details it counts and for each open group, so a press of the changes button still stops short of Orca's 5,000.

### Tests

The first step changes no test: the test names and count stay as before it, and `git diff` shows no test file.

The second step changes two kinds of test: those that read the rows as siblings in `changes-rows` (the divider test, and the order of a change's details), and those that read an indent from a row's first child (a task's 37px). A helper in `src/testing/`, `startOf(view, key)`, adds up the fixed widths before a node in each row box around it, so those tests keep asserting 14, 37 and 23, the places the rows keep.

New tests follow the deltas' scenarios:
- each line's boxes and keys, and its column: 12px for a change, 26px for a group in the list, 12px on a change's page;
- the divider after a change's line;
- no line under a collapsed chevron or a task's expander;
- the nodes the guides add.

### Checks in shots

Tests see props, not layout. Shots of the Active and Archived tabs and of both kinds of change page, at 241, 280, 313 and 330px, are taken three times:
- before the first step;
- after the first step, which must match the first set;
- after the second step, where only the lines may be new. The lines' places are measured in this set.

## Risks / Trade-offs

- [The stretched box may not give the Separator a height in Orca, and no line would show] → The second step starts with a shot of one guide. If it fails, the person chooses a fallback, since every fallback but the segments changes the line the spec describes, and the segments cost more nodes.
- [Fewer changes fit when every change is expanded, as each open change or group costs 4 nodes] → `countThatFit()` counts them, and the budget test keeps the total within Orca's limit. The number the changes button expands drops most where the details are small. In the budget test it drops from 59 to 54 for changes without tasks, and from 50 to 46 for changes with two collapsed groups and no artifacts. In its other cases it stays at 13 and 11.
- [The second step churns the structural tests] → The first step leaves them alone, so the churn comes from the nesting alone, and `startOf()` keeps the positions they assert.
- [The geometry still hard-codes Orca's sizes: the 24px button, the chevron's 10px ink and the mark's 1px] → They move into one file, `tree.tsx`, and the tests assert the places they give.
