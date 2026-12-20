# Tasks

## 1. A view for each change

- [x] 1.1 Add `view?: string` to `ChangeMemory` (`src/entities/change/memory.ts`), and remove `ScopeMemory.opened`, `rememberOpened()` and their uses (design: "The view is a field of `ChangeMemory`"). Verify with `memory.test.ts`: a view written for one change in one scope reads back after `remount()`, not in another scope, and is gone after `forgetGone()` no longer finds its change; and that `npm run typecheck` passes.
- [x] 1.2 In `src/widgets/changes/state.ts`, replace `openArtifact()` and `state.opened` with `chooseView(key, view)` and a derived `views` record in `ChangeListState`, and remove the "Opened: …" lines from `list.tsx` and `page-parts.tsx`, with their tests. Verify that `npm test` passes and that no test or source file outside the gallery still reads "Opened:".
- [x] 1.3 Update `CLAUDE.md`'s "Memory" bullet: the person's choices include each change's view, and no longer the artifact opened last. Verify that `npm run lint` passes and that the bullet names `view` in `ChangeMemory`.

## 2. The strip switches the view

- [x] 2.1 Add `shownView(change, chosen)` and the Time entry to `artifactStrip()` (`src/widgets/changes/details.tsx`): Time after Design, enabled only with `busyMs`; the shown view's entry current; a press calls `chooseView()` (design: "The view shown is resolved at read time", "Time is an entry, not an artifact"). Verify with tests in `details.test.tsx` for change-list's "Artifact strip" and "Time entry" scenarios, and "An entry disabled since".
- [x] 2.2 Add `changeView()` and draw it from `changeDetails()`: Tasks as today, nothing for Proposal, and "Specs will show here.", "Design will show here." or "Time will show here." for the others (design: "The views live in `widgets/changes`"). Verify with tests for change-list's "Change views" scenarios, and change-page's "Another view on the page" and "The chosen view carries over".
- [x] 2.3 Pass the groups button to the strip only while the Tasks view shows (design: "The groups button follows the view"). Verify with tests for "Another view" in change-list's "Groups button in the list" and in change-page's "Expanding the change's groups", and that the entries' widths don't change.
- [x] 2.4 Cover "Remembered view" with panel tests: hidden and shown again (`remount()`), details hidden and shown, two worktrees, and a change removed and added again. Verify that `npm test` passes.
- [x] 2.5 Replace the Time tab with a zap icon button at the start of the strip's end buttons (design: "Time is a button, not a tab"): "Show time" or "Hide time", outlined while Time shows, disabled without a timing log, a second press back to Tasks; count its nodes in `countThatFit()` instead of a tab's. Verify with tests for change-list's "Time button" scenarios, change-page's "At the end of the artifacts", "Another view" and "Another view on the page", and that the expand-all tests pass.

## 3. Progress row first in the list

- [x] 3.1 In `changeDetails()`, with `head`, draw the progress row before the artifact strip, keeping 4px between the change's row and the line, and the strip's own padding under the line (design: "The list's order: progress row, strip, view"); update the comment and the doc comment. Verify with tests for change-list's "Change progress row" scenarios and the existing "Changes without artifacts" ones, and that `npm run check` reports no refused layout.

## 4. Expanding only what fits

- [x] 4.1 Give `countThatFit()` (`src/widgets/changes/list.tsx`) the views, and count each change by its own: 7 more nodes for the Time entry, groups' and tasks' costs only for Tasks, and a placeholder line as "No tasks yet." counts (design: "`countThatFit()` counts the view"); update its comment. Verify that the expand-all tests against the 5,000-node limit pass with changes on Tasks and on another view, and that a change on Design lets more changes fit than the same change on Tasks.

## 5. Live checks

- [x] 5.1 Load the plugin (`orca plugin dev watch .`) and take shots at `--width 220` and `--width 280` of the Active and Archived tabs with a change's details showing on Tasks and on Design, and of an active and an archived change's page on Tasks and on Time, with the samples and with the worktree's changes, in light and dark themes. Verify that the four entries stay on one row, each keeping at least a letter on the page (in the list the longest may shrink away below about 250px), that the progress row sits between the change's row and the strip with the spacing kept, that the groups button disappears off Tasks without moving the entries, and that the zap button is disabled for `add-data-worker` and `update-readme` and enabled for `show-change-time`. Light-theme shots need Orca's window hidden (`--theme` applies only then): ask the person, or say they weren't taken.
- [x] 5.2 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:hooks`, `npm run check`, `npm run validate` and `openspec validate add-change-views --strict`. Verify that all pass.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it's verified.
