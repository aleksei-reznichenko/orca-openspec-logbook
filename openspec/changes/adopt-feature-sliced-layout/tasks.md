# Tasks

## 1. Baseline

- [x] 1.1 Start once the `add-space` branch has landed: from `main`, on a branch of its own, with a clean `git status`. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check` and `npm run validate`. Save the test names for task 7.2 with `grep -rhE "^test\(" src | sort > .orca/test-names-before.txt`. Verify that each command exits 0, and write the number of tests `npm test` reports at the end of this line, as the baseline count later tasks compare with. Baseline: 174 tests in 10 files. The branch is stacked on add-space's commit `e7a7126` rather than `main`, as the person chose, since add-space hadn't landed yet.
- [x] 1.2 Take "before" shots of every view: Active, Archived, Specs, an active change's page, an archived change's page and the gallery. Use the sample changes, at `--width 280` and `--width 400`, with `orca plugin shot local.openspec-tracker --width <w> --out .orca/shots/before-<view>-<w>.png --json`.

  First load the plugin with `orca plugin dev watch . --check --shot .orca/shots`. If Orca asks for approval again, show the person what it grants, and approve only after they agree.

  To reach a view:
  - press with `--act` while Orca's window is hidden or minimized;
  - otherwise, swap the read of `shownTab`, `openChange` or `showGallery` in `Panel()` for that view's value, for example `archive/2026-12-09-try-html-panel` for an archived change's page, then take the shot and restore the file.

  Leave the person's own choices as they were. Verify that the 12 images exist and each shows its view. The open changes were `add-data-worker` and `archive/2026-12-09-try-html-panel`.
- [x] 1.3 Turn on `suspicious/noImportCycles` and `performance/noReExportAll` in `biome.json`, and name them in the Biome line of `CLAUDE.md`'s Conventions (design: "Lint checks the rules"). From here on, every task's check includes `npm run lint`. Verify:
  - `npm run lint` passes on the code as it is;
  - two throwaway files that import each other fail it with `noImportCycles`;
  - a throwaway file holding `export * from './changes'` fails it with `noReExportAll`.

  Remove the throwaway files afterwards.

## 2. Files that move whole

- [x] 2.1 Move the files that keep their content with `git mv` (design: "The layout"):
  - `src/components/*` to `src/shared/ui/`;
  - `src/refresh.ts` and its test to `src/shared/lib/`;
  - `src/protocol.ts` to `src/shared/openspec/protocol.ts`;
  - `src/scan.ts` and its test to `src/openspec-reader/`;
  - `src/sample-changes.ts` and its test to `src/entities/change/samples.ts` and `samples.test.ts`;
  - `src/gallery.tsx` and its test to `src/pages/gallery/page.tsx` and `page.test.tsx`, with `src/list-row-table.tsx` and `src/list-row-tree.tsx` beside them.

  Change only the import paths. Give each new folder an `index.ts` that re-exports what other folders use; within a folder, files import each other directly.

  Verify:
  - `npm run typecheck`, `npm run lint` and `npm run check` pass;
  - `npm test` passes with the baseline count;
  - `git diff --cached -M --stat` lists each moved file as a rename.

  These moves should land in a commit before any split, so git follows the files. Ask the person before committing.
- [x] 2.2 Check the worker on Orca's own runtime, which the tests don't use, with `orca plugin dev request . openspec.changes` and `orca plugin dev request . openspec.archive`. Verify that they give the names and counts that `openspec list --json` and `openspec list --archived --json` report for this worktree.
- [x] 2.3 In `CLAUDE.md`, name the new paths:
  - `src/shared/ui/` for `src/components/`;
  - `src/openspec-reader/scan.ts` for `src/scan.ts`, under Data and Orca limits;
  - `src/shared/openspec/protocol.ts`;
  - `src/entities/change/samples.ts`;
  - `src/pages/gallery/page.tsx`.

  Verify that every `src/` path it names exists; this is the path check later tasks reuse:

  ```bash
  grep -oE 'src/[^` )]+' CLAUDE.md | sort -u | while read -r p; do test -e "$p" || echo "missing: $p"; done
  ```

  It should print nothing.

## 3. The shared OpenSpec model

- [x] 3.1 Split `src/changes.ts` (design: "Two runtimes, and the parts that could become packages"):
  - the types and `splitArchiveName` go to `src/shared/openspec/change.ts`;
  - `changeKey` and `readChangeKey` go to `src/entities/change/keys.ts`.

  Split `src/changes.test.ts` the same way, then remove both old files. `src/openspec-reader/scan.ts` now imports only `node:*` and the OpenSpec model.

  Verify:
  - `npm run typecheck` passes;
  - `npm test` passes with the baseline count;
  - `grep -rn "from '[./]*changes'" src` finds nothing;
  - `grep -n "^import" src/openspec-reader/scan.ts` shows only `node:` imports and `../shared/openspec`.
- [x] 3.2 In `CLAUDE.md`, name where `Change` and `changeKey()` now live. Verify with the path check of task 2.3.

## 4. Data and the changes widget

- [x] 4.1 Move the data from `src/panel.tsx` to `src/entities/change/data.ts` (design: "The layout"):
  - `dataSource`, still persisted under that name;
  - `panelData`, `worktreeData` and `archiveData`;
  - the read counters, `readWorktree`, `readArchived`, `dropReads` and `forgetWorktree`.

  `listState(archived)` becomes `activeListState()` and `archiveListState()`, with the same results. Tests that set `panelData` import it from `src/entities/change`.

  Verify:
  - `npm run typecheck` and `npm run check` pass;
  - `npm test` passes with the baseline count, including the tests mounted with `persisted: { plugin: { dataSource: 'worktree' } }`.
- [x] 4.2 Move `currentChange`, `currentGroup` and `shownGroups` to `src/entities/change/progress.ts`, and `archiveDate` and `statusLabel` to `src/entities/change/labels.ts`. Verify that `npm run typecheck` passes, and `npm test` with the baseline count.
- [x] 4.3 Split `src/change-list.tsx` into `src/widgets/changes/list.tsx`, `details.tsx` and `state.ts`, and move `src/change-page.tsx` to `src/widgets/changes/page-parts.tsx` (design: "One widget draws changes, wherever they show"). `countThatFit()` stays in `list.tsx`, and its comment names the parts in `details.tsx` that it counts. Move `src/change-list.test.tsx` and `src/change-page.test.tsx` into `src/widgets/changes/` as they are, changing only their imports.

  Verify:
  - `npm run typecheck`, `npm run lint` and `npm run check` pass;
  - `npm test` passes with the baseline count, with no assertion changed;
  - `grep -rn countThatFit src` finds it only under `src/widgets/changes/`.
- [x] 4.4 In `CLAUDE.md`, update:
  - the Reading and Views bullets;
  - the `countThatFit()` path under Orca limits;
  - the one-test-file command, which now names `src/widgets/changes/change-list.test.tsx`.

  Verify with the path check of task 2.3, and by running that command as written.

## 5. The app, its routes and the pages

- [x] 5.1 Move `Panel`, the header, `setup`, `worktreeName`, the route state and its presses from `src/panel.tsx` into `src/app/` (design: "The layout"). `src/panel.tsx` becomes `export { default, setup } from './app'`. `src/panel.test.tsx` moves to `src/app/panel.test.tsx`, with only its imports changed.

  First check that Orca accepts the re-exported default (design: "The entries stay where the manifest points"): run `npm run check`, and take a live shot after `orca plugin dev watch` reloads. If Orca refuses it, keep `Panel` and `setup` in `src/panel.tsx`, and note this in `design.md`.

  Verify:
  - `npm run typecheck` and `npm run check` pass;
  - `npm test` passes with the baseline count;
  - the live panel opens on the tab it was left on.
- [x] 5.2 Add the derived route and the route table in `src/app/routes.ts`, and the tabs, change and bare layouts in `src/app/layouts.tsx`, drawing today's keys (design: "The route is derived from today's state" and "Pages fill a layout's slots"). `Panel()` draws the route's layout around its content. Verify that `npm test` passes with the baseline count, and that `npm run check` passes.
- [x] 5.3 Create the page slices `src/pages/active`, `archived`, `specs`, `active-change` and `archived-change`, the last two with a `not-found.tsx`, and wire `src/pages/gallery` into the route table. Each page returns its layout's slots. `src/app/` passes each one its parameters and callbacks, and the single `ChangeListState` it creates.

  Verify:
  - `npm run check` passes;
  - `npm test` passes with the baseline count;
  - no file under `src/pages/` imports another page or `src/app/`. Lint enforces this from group 8; until then, `grep -rnE "from '\.\./(\.\./app|[a-z-]+')" src/pages` should find nothing.
- [x] 5.4 Rewrite the Architecture section of `CLAUDE.md` for the layout (design: "An adapted FSD", "The layout"):
  - the layers, the three rules and the folders outside them;
  - the route and its pages;
  - the reads, keys and views as they stand;
  - the growth rules from the design's "How the layout grows".

  Keep every fact the section states now that still holds. Verify by checking each statement against `src/app/`, `src/pages/`, `src/widgets/changes/` and `src/entities/change/`, and with the path check of task 2.3.

## 6. The Active and Archived branches move to their pages

- [x] 6.1 Give each list page its own (design: "The Active and Archived branches move to their pages"):
  - dashboard cells, built with `shared/ui`'s `dashboard` in place of `changesDashboard`;
  - empty state icon and texts;
  - reading and failed texts;
  - list state.

  The widget keeps one plain value for the kind of change it lists, for the "Opened:" line. It loses the `archived` options that only chose texts or cells.

  Verify:
  - `npm test` passes with the baseline count;
  - `grep -rn "archived ?" src/widgets src/app --exclude='*.test.tsx'` finds nothing. Test files are left out: they moved into `src/widgets/changes/` in task 4.3, and their fixtures branch on `archived`.
- [x] 6.2 Give each change page its own dashboard cells and `not-found.tsx`, and make each look in its own list. Remove `src/dashboard.tsx`, which is now empty.

  Verify:
  - `npm test` passes with the baseline count;
  - `grep -rn "No longer active\|No longer in the archive" src` finds each text only in its page's `not-found.tsx` and in tests;
  - `git ls-files src/dashboard.tsx` prints nothing.
- [x] 6.3 In `CLAUDE.md`, say that each page builds its own dashboard and texts. Verify with the path check of task 2.3.

## 7. Tests follow the pages

- [x] 7.1 Move the fixtures and mount helpers that `change-list.test.tsx` and `change-page.test.tsx` both define into `src/testing/` (design: "Tests move with their code; their helpers sit outside the layers"). Verify:
  - `npm test` passes with the baseline count;
  - each helper is defined once: `grep -rnE "^(export )?(async )?function (mountWith|reload|nodes|boxes)\b" src` finds each name in `src/testing/` only (exported there, hence the optional `export`).
- [x] 7.2 Split the tests among the code they cover. Change no assertion.
  - `src/widgets/changes/change-list.test.tsx` goes into `src/pages/active/page.test.tsx`, `src/pages/archived/page.test.tsx` and the widget's own tests;
  - `src/widgets/changes/change-page.test.tsx` goes into the two change pages' tests and the widget's own;
  - the tests of the tabs and of the header on a change's page, from either file, go into `src/app/layouts.test.tsx`, as `src/app/layouts.tsx` draws them;
  - a helper that more than one of the new files needs moves to `src/testing/`.

  Verify:
  - `npm test` passes with the baseline count;
  - `grep -rhE "^test\(" src | sort | diff - .orca/test-names-before.txt` prints nothing.
- [x] 7.3 In `CLAUDE.md`'s Conventions, say:
  - tests sit next to the code they cover and mount the whole panel;
  - `src/testing/` holds their fixtures;
  - test files are exempt from the layer rules.

  Make sure the one-test-file command still names a file that exists. Verify with the path check of task 2.3, and by running that command.

## 8. Layer rules

- [x] 8.1 Write `biome.layers.json` with an entry for each row of the design's table, in the table's order, and add it to `extends` in `biome.json` after the preset (design: "Lint checks the rules"). Verify that `npm run lint` passes on the tree.
- [x] 8.2 Add throwaway code that breaks each rule:
  - a widget importing a page, and an entity importing a widget (a higher layer);
  - a page importing another page, from the slice's own files and from a subfolder of it (a sibling slice);
  - a page importing `../../widgets/changes/list` (past an index);
  - a page importing `node:fs/promises`, `orca/testing` and a package name;
  - `src/app/` importing `../openspec-reader`;
  - `shared/ui` importing `../openspec`, and `shared/openspec` importing `orca`;
  - the reader importing `orca` and `../entities/change`.

  Verify that `npm run lint` reports each one with its entry's message, and that a test importing past an index isn't reported. Then remove the throwaway code and check that lint passes again.
- [x] 8.3 In `CLAUDE.md`'s Conventions, state the layer rules, that `biome.layers.json` holds them, and how its patterns match (design: "Lint checks the rules"). Verify with the path check of task 2.3.

## 9. Integration checks

- [ ] 9.1 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check`, `npm run validate` and `openspec validate adopt-feature-sliced-layout --strict`. Verify that each exits 0, that the test count matches the baseline, and that nothing reports a refused layout or a dropped prop.
- [ ] 9.2 Take the "after" shots as in task 1.2, named `after-<view>-<w>.png`. The reads to swap are now in `src/app/routes.ts`. Verify that each before-and-after pair shows the same layout, where only time-based text such as "Updated … ago" may differ.
- [ ] 9.3 Repeat the worker check of task 2.2. Then check the remembered choices live: switch to the worktree's changes and the Archived tab, then hide and show the panel with `orca plugin open`. Verify that the panel opens as it was left, then set the person's choices back.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill. It has no spec deltas, so no spec's Purpose needs editing afterwards.
- Navigation behavior stays out of this change. Back returning to the previous view, or an open page surviving a restart, would each need a change of its own.
- The first action used in two places opens `features/`, as the growth rules in `CLAUDE.md` say.
