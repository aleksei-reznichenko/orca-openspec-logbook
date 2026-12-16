# Proposal

## Why

A change's details only show inline, under its row in the Changes view. In a narrow sidebar, an expanded change pushes the other changes down and shares its width with the list's indents. There's no way to focus on one change. A page of its own gives one change the panel's full width and height. The inline details stay for a quick look at one or several changes.

## What Changes

- Pressing a change's name opens the change's page in place of the Changes view. The details button still shows and hides the details inline, as before. **BREAKING** (for the spec): the name no longer shows or hides the inline details.
- Every change's name is pressable, including the name of a change without tasks. **BREAKING** (for the spec): that name is no longer muted, and the missing count is now its only cue.
- The page has a title row under the header, in place of the views row. The row holds a back button, a 24px "×" named "Back to Changes" with the tooltip "Back"; then the change's name, in 16px text and lined up with the names in the list; then a button that steps the change's task groups through three states: only the first incomplete group open, every group open, every group collapsed. The title row stays in place while the page scrolls. Pressing back returns to the Changes view.
- While the page shows, the header reads "OpenSpec · Changes", with " · Changes" muted.
- Below the title row, the page shows the same details as the inline view, starting at the page's left edge: artifact strip, progress row, task groups and tasks. The artifact strip stays in place under the title row, and the rest scrolls. Groups opened and task details shown on the page show the same way inline, and the other way round.
- If a reload no longer finds the open change, the page stays and shows a warning in place of the details: "No longer active". If a later reload finds the change again, its details come back.

## Capabilities

### New Capabilities

- `change-page`: the page for one active change. It covers how the page opens from the Changes view and closes with its back button, its header text, its title row and the button for the change's task groups, the details it shows, and the warning when the change is no longer active.

### Modified Capabilities

- `change-list`:
  - "Change rows": a change without tasks no longer has a muted name.
  - "Expanding a change": the name opens the page instead of showing or hiding the details.
- `sidebar-panel`: "Views": the views row and the selected view's content hide while a change's page shows.

## Impact

- `src/panel.tsx`: the page's state, the header text, and the title row in place of the views row.
- `src/change-list.tsx`: names open the page, every name is a link, the details can be drawn on the page as well as inline, and the groups button.
- A new `src/change-page.tsx`, with `src/change-page.test.tsx`; tests in `src/change-list.test.tsx` and `src/panel.test.tsx`.
- No data, manifest or capability changes, and no new Orca approval: the panel stays at `sandboxed-ui`. (The `workspace:read` capability now in the manifest belongs to the follow-up worktree overview change.)
- **Ordering:** `add-progress-lines`, which also modifies "Change rows" and "Expanding a change", was archived first, and this change's deltas build on its versions. The follow-up worktree overview change modifies the same requirements again, so archive this change before it.
- **Known limitation:** going back to the Changes view may not keep its scroll position, because Orca gives plugins no way to read or set it. Which changes show their details is kept.
