# Proposal

## Why

A count's dot or circle only says whether a change or group is finished. "2/11" and "10/11" get the same hollow circle, and a reader has to do the sums to see how far along the work is. Trying the panel in Orca also showed three smaller snags:

- Open changes ran into the next change's row.
- A task's mark sat slightly off its group title's first letter.
- Pressing a change's name only printed "Opened: …", while the details it shows sat one button away.

The Changes view on this branch has been reworked to fix these. The `change-list` spec still describes the dots and circles, so this change brings the spec in line before the work is merged.

## What Changes

- Follow every count, a change's and its groups' alike, with a small progress line filled to the share of checked tasks. The line replaces the count's mark. **BREAKING** (for the spec): the done dot and the hollow circle after a count are gone.
- Keep a count's text muted until every task is checked, then show it in full colour ("16" stands out, "2/11" stays muted).
- Below a change's artifact strip, show a progress row as wide as the strip: a line, then "<checked>/<total> · <percent>%". The percent is rounded but never reads 0% while a task is checked, nor 100% while one is not. Its numbers turn full colour once every task is checked, and the dot between them stays muted. A change without tasks shows no progress row.
- Give every chevron and expander the same short tooltip, "Expand" or "Collapse" by its state, in place of its full name, which screen readers still read.
- End an open change's details with a divider, so they read apart from the next change's row.
- Line each task's mark up with the first letter of its group's title.
- Make a change's name show and hide its details, as the details button does. **BREAKING** (for behavior): pressing a name no longer "opens" the change. Pressing an artifact still does. The name of a change without tasks stays muted text that doesn't respond to presses.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`:
  - Change rows: a progress line instead of a mark, and finished counts in full colour.
  - The change done mark is removed, replaced by a new count progress line requirement.
  - Expanding a change: the name toggles the details.
  - Task groups: they now follow the progress row, and group counts get the progress line.
  - Task rows: marks line up under their group's title.
  - Counts in one column is replaced by "Progress lines in one column": the lines take the marks' column. It is a replacement rather than an edit because a modified requirement can't drop its "Marks lined up" scenario.
  - New requirements for the change's progress row, the expanders' shared tooltip, and the divider after open details.

## Impact

- `src/change-list.tsx` and its tests in `src/change-list.test.tsx`. Already implemented on this branch.
- `src/panel.test.tsx`: the expected row text loses its mark ("2/8" instead of "2/8 ○"), and pressing a name now shows the details instead of an "Opened: …" line.
- No data, manifest or capability changes, and no new Orca approval: the panel stays at `sandboxed-ui`. The panel header is unchanged. A toggle for the progress rows was tried and dropped.
