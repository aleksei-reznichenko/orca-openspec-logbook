# Proposal

## Why

The OpenSpec panel shows only an empty state, so following a change still means running `openspec status` in a terminal and reading `tasks.md` by hand. The panel should show each active change and, on request, where it stands: which planning artifacts are done and which tasks are next.

The working tree already has a prototype of the views under the header and a Changes list with a placeholder for each row's details, but no spec describes them. This change specifies that layout and fills the details. It stays UI-only with sample data, so the layout can be judged before the data change adds a worker and asks the person for a higher execution level.

## What Changes

- Add three views under the header (Changes, Archive and Specs) that stay in place with the header while the content below them scrolls. The panel opens on Changes.
- In the Changes view, show one row per active change, with:
  - a mark that shows whether every task is done;
  - the change's name;
  - its task count;
  - a button that expands or collapses the change's details.
- An expanded change shows:
  - an artifact strip with the state of each planning artifact (proposal, specs, design, tasks);
  - its tasks, grouped as in `tasks.md`.

  The group holding the next unchecked task starts open and the other groups start collapsed. A group the person opens or closes stays that way across reloads.
- The checklist is read-only: it shows which tasks are done but cannot check them off.
- Each view without anything to show displays its own empty state. This replaces the single empty state the panel shows today.
- Until the data change loads real changes, the Changes view shows sample changes, and Archive and Specs show their empty states.
- Not in this change:
  - loading changes, archived changes or specs through a worker;
  - what pressing a change's name does (it stays a placeholder);
  - checking off tasks from the panel;
  - the component gallery. It stays in the panel as a temporary development aid that a later change removes, and it is not specified.

## Capabilities

### New Capabilities

- `change-list`: the list of active changes in the panel's Changes view. It covers each change's row, its expandable details (the artifact strip and the grouped task checklist), which task groups start open, and how the person's own choices of open groups are kept.

### Modified Capabilities

- `sidebar-panel`:
  - Adds the Changes, Archive and Specs views under the header, how the selected view is marked, and keeps the views in place while content scrolls.
  - Changes the empty-state requirement from one panel-wide empty state to one per view, each with its own description. The panel now opens on the Changes list rather than on an empty state.

## Impact

- Code:
  - `src/panel.tsx`: views and wiring.
  - `src/link-list.tsx`: becomes the expandable change list.
  - `src/sample-changes.ts`: gains artifact states and task groups.
  - `src/panel.test.tsx`, plus tests for the list.
- The change row's type is shared with `src/list-row-table.tsx` (the Archive view) and `src/gallery.tsx` (its Table sample), so reshaping it touches both.
- No manifest changes. The plugin stays at `sandboxed-ui` and requests no capabilities, so the person's approval does not change.
- No new dependencies.
