# Tasks

## 1. Remembered choices

- [x] 1.1 Add `src/entities/change/memory.ts` (exported from the slice's `index.ts`): the `panelMemory` atom (key `memory`, `persist: 'plugin'`, version 1) with the shape of design Decision 1, `focusedWorktree`, the derived `shownScope` (Decision 2, with the `worktree-branch:<branch>` fallback), and functions that write one change's choices for the shown scope, drop writes while the scope is '', and keep `recent` to 20 scopes (Decision 6). Verify with `src/entities/change/memory.test.ts`: the scope for sample, worktree, no context yet and no `workspaceId`; a write lands under its scope and change; a 21st scope drops the oldest; and `npm run lint` passes the layer rules.
- [x] 1.2 In `src/app/setup.ts`, set `focusedWorktree` from each `workspace.changed` context, the first one included. Verify with a test in `src/app/panel.test.tsx` that mounts with `mockHost` sending two contexts and checks `shownScope` follows them.
- [x] 1.3 Make `ChangeListState`'s fields derived from `panelMemory` and `shownScope`, in the flat shapes the widgets read today, and replace the six `set` calls in `src/widgets/changes/list.tsx` and `details.tsx` with write functions in `state.ts` (Decision 3). Verify that `npm test` passes unchanged apart from the tests that set these atoms directly, and with new tests that carry `view.persisted.plugin` into a second mount for the `change-list` delta's scenarios "After the panel was hidden", "After a restart", "Details the person showed and hid", "An archived change", "A task's details" and "A change nobody touched".
- [x] 1.4 Test "Choices for each worktree": two worktrees with a change of the same name, by `workspaceId`, and the sample changes against a worktree's. Verify that both scenarios of the requirement pass as tests, and update `CLAUDE.md`'s "Reading" and "Views" to say which choices persist and by which scope, then `npm run typecheck`, `npm run lint` and `npm test` pass.

## 2. Remembered page

- [x] 2.1 Add `openPage` to `memory.ts` (key `openPage`, `persist: 'plugin'`, `{ scope, key }`), make `openChange` in `src/app/navigation.ts` derived from it and `shownScope`, have `open()` write it and `back()`, `switchData()` and a focus change after the first context in `setup.ts` clear it (Decision 4). Verify with tests for the `change-page` delta's "Remembered change page" scenarios, a second mount standing for the hidden panel and the restart, and the existing tests of going back, switching data and following the focused worktree still passing.
- [x] 2.2 In `src/pages/active-change/page.tsx` and `src/pages/archived-change/page.tsx`, show a busy indicator labeled "Reading changes" in place of the details while the worktree's changes show and their read hasn't answered since the panel showed (Decision 7). Verify with tests for both scenarios of "A reopened page waits for its first read", for an active and an archived page, with the worker's answer held back by a promise.

## 3. Forgetting

- [x] 3.1 In `src/entities/change/data.ts`, after a read of the active changes or of the archive lands with `kind: 'changes'`, drop the shown scope's choices about changes of that kind missing from the answer, except the open page's change (Decision 5). Verify with tests for the three scenarios of "Forgetting the choices about changes gone", plus one where the open page's change is missing from a read and its choices are kept, and that an answer of another kind forgets nothing.

## 4. Live checks

- [x] 4.1 Load the plugin with `orca plugin dev watch .`, show a change's details, collapse a group, open a task's details and open a change's page, then hide and show the panel (`orca plugin open cmdaltctr.openspec`, then `orca plugin open local.openspec-tracker`). Verify with shots before and after that the page and the choices are back, and that `~/Library/Application Support/orca/plugins-data/local.openspec-tracker/panel-state.json` holds `memory` and `openPage`.
- [x] 4.2 Check that `workspaceId` stays the same across an Orca restart (design: Risks): log the focused worktree's id, ask the person to restart Orca, and compare. Verify by a shot after the restart showing the remembered page and choices of the same worktree; if the id changed, stop and revise the design before archiving. (Confirmed 2026-12-19 from Orca's plugin audit log, which shows another worktree under the same id on 2026-12-12 and today, across Orca updates, and the person's OK; not by a restart in that session.)

## 5. Tab for each scope

- [x] 5.1 Add `tab` to `ScopeMemory` with a write function, make `shownTab` in `src/app/navigation.ts` derived from the shown scope's tab (Active without one) with the `lastTab` fallback while no scope is known, have `showTab()` write both, and have `setup` read the archive on the first context when the worktree's tab is Archived (design Decision 8). Verify with tests for the `sidebar-panel` delta's scenarios "Switching the data", "Another worktree focused" and "A worktree with no choice yet", with the tests that persist `shownTab` for the sample changes moved to the scope's memory, and with `npm run typecheck`, `npm run lint` and `npm test` passing.
- [x] 5.2 Update `CLAUDE.md`'s "Views" for the tab per scope. Load the plugin, select different tabs in two worktrees, and focus each in turn (`orca worktree activate`). Verify with shots that each shows its own tab, then put the person's tabs and focus back.

## 6. Page for each scope

- [x] 6.1 Move the open page into `ScopeMemory` as `page` and drop the `openPage` atom: `shownPage` reads the shown scope's page (an in-memory page while no scope is known, which `placeOpenPage()` moves into the first context's scope), `showPage()` writes it, and neither a focus change in `src/app/setup.ts` nor `switchData()` in `src/app/navigation.ts` clears it any more (design Decision 4). Verify with tests for the `change-page` scenarios "Another worktree focused at the restart" and "Moving between worktrees" and the `panel-data` scenarios "An open page", "Back to a worktree with a page left open" and "Switching from a page", with the tests that persist `openPage` moved to the scope's memory, and with `npm run typecheck`, `npm run lint` and `npm test` passing.
- [x] 6.2 Update `CLAUDE.md`'s "Memory" and "Views" for the page per scope. Load the plugin, open a change's page in this worktree, focus another worktree and then this one again (`orca worktree activate`), and verify with shots that the page shows again; put the person's stored state and focus back.

## Workflow follow-up

- Verify the change against its specs, then archive it with the `openspec-archive-change` skill once the person agrees.
