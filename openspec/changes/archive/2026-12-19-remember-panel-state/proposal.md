# Proposal

## Why

Orca unloads the panel while it is hidden, and everything the person opened goes with it: a change's page, the changes whose details they showed or hid, the groups they opened or collapsed, and the tasks showing their details. Each time the panel shows again, or Orca restarts, the person has to open them all again. Only the tab and the data choice are kept today.

## What Changes

- The change's page that shows SHALL show again when the panel is shown after being hidden, and after Orca restarts, as long as the same changes show: the sample changes, or the same worktree's. Each set of changes keeps its own page: focusing another worktree or pressing the data switch shows the page left open there, or its Changes view, and coming back shows the page left open before. Until the first read of a worktree's changes finishes, the reopened page shows a busy indicator, not the "No longer active" or "No longer in the archive" warning.
- The person's own choices in the Changes view and on a change's page SHALL be kept across panel reloads and Orca restarts: a change's details shown or hidden, a group opened or collapsed, and a task's details shown. The artifact opened last, shown under the list for now, is kept with them.
- Choices SHALL be kept separately for the sample changes and for each worktree, so a change of the same name elsewhere doesn't share them.
- The selected tab (Active, Archived or Specs) SHALL be kept separately for the sample changes and for each worktree too, in place of one choice for all of them: focusing another worktree shows the tab chosen last there, and changes the person never chose a tab for open on Active.
- Only the person's own choices are kept: a change or group they never touched still follows the current change and the current group (unchanged).
- The choices about a change SHALL be forgotten once a read that works no longer finds it. The choices of the change whose page shows are kept, so the page shows them again if the change comes back.
- Unchanged: the Active tab's state (Active, Todo or Done) still starts from its default each time the panel shows, and the component gallery isn't remembered.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`: "Remembered tab" keeps the tab chosen last for the sample changes and for each worktree, rather than one choice that covers them all.
- `panel-data`: "Following the focused worktree" shows the newly focused worktree's own page in place of closing the open one, and "Switching closes the change's page" gives way to "Switching keeps each set's page".
- `change-list`: "Remembered group choices" now lasts across panel reloads and Orca restarts, and is kept for each worktree. New requirements keep a change's details and a task's details across them in the same way, and forget the choices about changes that a read no longer finds.
- `change-page`: a new requirement keeps a change's page for each set of changes, reopening it when the panel shows again, Orca restarts or those changes show again, and waits for the first read before it shows a warning.

## Impact

- `src/widgets/changes/state.ts`: `ChangeListState` reads its choices from persisted state for the changes that show, and its writes go through functions that update that state; the widgets in `src/widgets/changes/` that call `set` on it change with it.
- `src/app/navigation.ts`, `src/app/routes.ts`, `src/app/setup.ts`: the open page is remembered with the changes it belongs to, and `shownTab` is derived from the shown scope's memory; `setup` tells which changes show (the sample ones, or the focused worktree by Orca's workspace id).
- `src/entities/change/data.ts`: a read that works prunes the choices about changes it no longer finds.
- `src/pages/active-change/`, `src/pages/archived-change/`: a busy indicator while the first read runs, in place of the not-found warning.
- Tests next to each, mounting with `persisted: { plugin: … }` to start from remembered state. No worker or protocol change; no new capability in the manifest (`workspace:read` is already granted).
