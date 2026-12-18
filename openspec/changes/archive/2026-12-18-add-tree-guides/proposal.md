# Proposal

## Why

The Changes view draws one tree, changes over task groups over tasks, but each level builds its rows by hand: a change's row in `list.tsx`, a group's and a task's in `details.tsx`, each with its own indents, chevron and keys. The gallery holds three more hand-built trees. The next tree the panel needs, such as the Specs tab's, would copy them again. And nothing ties what a chevron shows to the chevron: with a few changes and groups open, the eye has to work out from the indents alone which rows belong to which.

## What Changes

- One tree node draws every row of the panel's tree. A node is either a branch, which starts with a chevron and shows its children while open, or a leaf, which starts with a mark. The change rows, the group rows and the task rows are drawn by it exactly as now: the same places, sizes, keys and accessible names.
- While a chevron's content shows, a guide runs under the chevron. A guide is a vertical line, 1px wide and in the color of the panel's dividers, under the middle of the chevron. It runs from right under the chevron's row to the end of the last part of what the chevron shows.
- A change's details button gets a guide in the Active and Archived lists, and so does a group's chevron, in the lists and on a change's page. A task's details expander gets none.
- In the lists, a change's guide ends before the divider that ends its details.
- A guide takes no room: every row keeps its place, as each guide falls in an indent that is empty now. At the top level, a guide falls in the column of the dashboard's first line, which stands over the middle of the chevrons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: a new requirement for the guides under an open change's details button and an open group's chevron, in the Active and Archived lists.
- `change-page`: a new requirement for the guides under the open groups' chevrons on a change's page.

## Impact

- `src/shared/ui/tree.tsx`, new: the tree node and its geometry, with the chevrons' shared tooltip (`expanderTooltip()`, from `src/widgets/changes/details.tsx`) and a task's mark. `src/shared/ui/index.ts` exports it.
- `src/widgets/changes/list.tsx` and `details.tsx`: their rows come from the node. `detailIndents()` gives way to the node's geometry, and `countThatFit()` counts the nodes the guides add: 4 for each open change or group.
- The tests: the first part leaves them as they are. The guides change the ones that expect a change's details to be its row's siblings, as an open node's children move into a box of their own, and add tests of their own.
- `CLAUDE.md`: where the tree node lives, and that `countThatFit()` follows how it draws.
- Not in this change: the gallery's tree samples, the Specs tab, and the changes and groups buttons.
