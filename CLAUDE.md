# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

[Orca](https://github.com/stablyai/orca) plugin `openspec-tracker`: an OpenSpec panel in Orca's right sidebar, planned spec-first with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (CLI 2.x, schema `spec-driven`). The repo root is the plugin folder; `orca-plugin.json` is the manifest. Orca's plugin docs: https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md

- No build step: Orca transpiles the TS/TSX on load. `package.json` only pins dev tools (TypeScript, Biome).
- The panel (`src/panel.tsx`) may import only `orca` and relative files and can't read files; the worker (`src/worker.ts`, `trusted-worker`) reads for it. Orca's typings have no Node modules: declare the ones used in `src/node.d.ts`.
- The worker runs on Orca's own runtime, not the tests' Node, and they differ (e.g. `mtime` precision): verify worker changes with `orca plugin dev request`.
- Orca unloads a hidden panel, so `setup` runs on every show.

## Commands

```bash
pnpm install                                         # pinned TypeScript and Biome
pnpm run types                                       # orca plugin types .: typings in .orca/types/, which tsconfig.json extends (run first)
pnpm run typecheck                                   # tsc -p .
pnpm run lint                                        # Biome: formatting, lint, import order (lint:fix applies fixes)
pnpm test                                            # orca plugin test .: every *.test.ts(x), Node + orca/testing
pnpm run test:hooks                                  # the timing hook's and its transcript reading's tests, .claude/hooks/*.test.mjs: orca plugin test skips dot-folders
pnpm run check                                       # orca plugin check .: renders the panel once; errors, refused layouts, dropped props
pnpm run validate                                    # orca plugin validate .
pnpm run timing                                      # agent time, usage and cost per OpenSpec change: phases, artifacts, tasks (<name> for one)
pnpm run timing:rebuild <change> <session>           # a session's turns no log kept, from its transcript: a dry run until --write (no session: list them)
pnpm run timing:rebuild --amounts                    # the lines that record no amounts, filled in from their sessions' transcripts: a dry run until --write
orca plugin dev watch . --check --shot .orca/shots   # load into Orca, reload on save
orca plugin dev request . openspec.changes           # call the worker as the panel does (also openspec.archive)
orca plugin shot local.openspec-tracker --width 280  # PNG of the live panel in .orca/shots/
orca plugin logs local.openspec-tracker              # worker logs, activation errors
```

One test file (`orca plugin test` takes no filter; drop `--test-name-pattern` for the whole file):

```bash
ORCA_PLUGIN_TEST_ROOT="$PWD" node --import /Applications/Orca.app/Contents/Resources/app.asar.unpacked/resources/plugins/declarative/orca-test-register.mjs --test --test-name-pattern='archived' src/widgets/changes/list.test.tsx
```

Loading needs the person's approval. If `orca plugin list --json` doesn't show `local.openspec-tracker` with `isDev: true` and `needsReconsent: false`, the first `dev watch` exits 3 with `approval_required`: tell the person what it grants (the plugin's code in a separate Node.js process with their account's access) and re-run with `--approve <fingerprint>` only once they agree. The fingerprint covers every file but `.git`, `.orca` and `node_modules`; any change in between gives `approval_stale`.

## Architecture

`src/` is laid out by an adapted Feature-Sliced Design. Its layers, from the top: `app/`, `pages/`, `widgets/`, `features/` (none yet), `entities/` and `shared/`. Three rules bind:

- a file imports only from layers below its own;
- folders on one layer ("slices", such as `pages/active` and `pages/archived`) don't import each other;
- code outside a slice uses it only through its `index.ts`; inside, files import each other directly.

Outside the layers: the manifest's entries, `src/panel.tsx` (re-exports `src/app/`) and `src/worker.ts`; `src/node.d.ts`; `src/testing/`, the tests' fixtures and helpers; and `src/openspec-reader/`, the worker's reader, which imports only `node:*` and `src/shared/openspec/`. No panel file imports it, as `node:fs` fails in the panel. It isn't named `worker/` because Orca resolves `./worker` to `worker.ts` first.

- **`src/app/`** (no slices): `Panel()` draws the route's page in its layout. `routes.ts` derives the route from `showGallery`, `openChange` and `shownTab` (`navigation.ts`), in that order: the gallery, the open change's page (`active-change` or `archived-change`, by its key), or the tab's page. Its `routeTable` pairs each page with its layout (`layouts.tsx`: tabs, change and bare) and passes it its key, its callbacks and the one `changeListState()` the list and change pages share, so nothing below `app/` reads the route. `header.tsx` draws the header, and `setup.ts` follows the focused worktree and runs the heartbeat.
- **`src/pages/`:** one slice per view: `active`, `archived`, `specs`, `active-change` and `archived-change` (each with a `not-found.tsx` for a change the last reload no longer found), and `gallery`. A page returns its layout's slots: a tab's page the end of the tabs' row, its dashboard rows and its body; a change's page its title row, its pinned rows and its body; the gallery its body.
- **`src/widgets/changes/`:** draws changes wherever they show: the lists and what takes their place while they can't show (`list.tsx`), a change's details (`changeDetails()` in `details.tsx`), which the change pages' parts (`page-parts.tsx`) reuse, its Spent view's tree (`spentView()` in `spent-view.tsx`), and the state the list and the pages share (`state.ts`).
- **`src/entities/change/`:** the panel's changes, with no UI: the reads and their state (`data.ts`), keys (`keys.ts`), progress (`progress.ts`), labels (`labels.ts`) and the sample changes (`samples.ts`).
- **`src/shared/`:** `openspec/` holds the types that mirror the CLI's JSON and the panel-worker protocol, imports nothing from outside it, and both runtimes use it. `ui/` holds parts several views draw that know nothing of changes: they take plain values and import nothing outside the folder but `orca`. Among them, `treeNode()` (`src/shared/ui/tree.tsx`) is the node, a branch or a leaf, that draws every row of `widgets/changes`: a change's, a group's and a task's. `lib/` holds `refresh()`.
- **Data:** the worker answers `openspec.changes`, `openspec.archive` and `openspec.timing` (one change's time breakdown, by its key: `readTiming()`) for the worktree focused in Orca. `src/openspec-reader/scan.ts` reads `openspec/changes` by OpenSpec CLI 2.4.1's rules, following no links; `src/shared/openspec/protocol.ts` types both sides. `Change` (`src/shared/openspec/change.ts`) mirrors the CLI's JSON (`openspec list --json`, `openspec status --change <name> --json`) plus the parsed `tasks.md`, `created` (from `.openspec.yaml`), `busyMs` and `cost` (from `timing.jsonl`, see Timing: `logCost()`, set only when the rates price every request), each ticked task's own `busyMs` (`taskTimes()`), and, on an archived change, `archivedAt` (`archiveTime()`: the log's latest archive phase start, else its last event). Archived changes are listed by their folders' dates, then `archivedAt` newest first, then by name; the panel keeps the worker's order. An archived change's page adds the time to the days in the middle of its progress row (`archivedDayText(change, { withTime: true })`), and both days where they differ.
- **Reading:** the panel shows `src/entities/change/samples.ts` or the worktree's changes (header switch, persisted `dataSource`) via the `panelData` atom; `src/entities/change/data.ts` holds both, and the reads. Reads are numbered; only the newest answer lands. It reads on switching, opening and worktree focus, and a 1 s heartbeat (`src/app/setup.ts`) re-reads 5 beats after the last read; never while hidden, mid-read or on sample data. The archive is read only while the Archived tab shows, with its own state (`archiveData`), so it never holds up the active list. A change's time breakdown is read only while its Spent view shows (`timingData`, by key): each pass of `Panel()` notes the Spent views it draws (`startDrawing()`, `noteSpentView()`), and `refreshTimes()`, on each heartbeat and after the reads of `readShown()`, reads those never read or whose busy time changed; Refresh marks them all to be read again (`staleTimes()`). The sample changes carry their own (`sampleTimings`, through `timingOf()`).
- **Memory:** the person's choices (details shown or hidden, groups opened or collapsed, tasks' details, each change's view chosen in its artifact strip and the artifact chosen in its Artifacts row: `view` and `artifact` in `ChangeMemory`, read through `changeView()`, which also reads the views saved before the strip had two levels, and its Spent view's phases opened or collapsed: `phases`, which forgetting a change drops with the rest, the tab and the open page) persist in `panelMemory` (`src/entities/change/memory.ts`, `persist: 'plugin'`), one scope per set of changes: `sample`, or `worktree:<workspaceId>` from Orca's context, which `setup` puts in `focusedWorktree` (`shownScope`). Only presses write, through the functions in `src/widgets/changes/state.ts`; `ChangeListState` reads them back as derived atoms, so an untouched change or group still follows the current one. The 20 scopes written last are kept. What rows show at their end, their busy times, their costs or nothing (`rowAmountChoice`, stepped by the Spent cells' info buttons), is one choice for the whole panel, persisted on its own, which the Spent views follow too (costs while rows show costs, else busy times); until it is first made, a scope's old `rowTimes` flag reads as times. Tests carry `view.persisted` into a new mount with `remount()` to stand for a hidden panel or a restart.
- **Keys:** `changeKey()` (`src/entities/change/keys.ts`) is `<name>`, or `archive/<name>` for an archived change; element keys, remembered choices and the open page use it.
- **Views:** tabs Active, Archived and Specs (a placeholder); `shownTab` (`src/app/navigation.ts`) is the tab chosen last for the scope that shows, kept in `panelMemory`, or Active for a scope never given one; until the first context names the scope it is the tab chosen last anywhere (persisted `lastTab`), so the first read includes the archive when that tab is Archived; a press on the selected Active tab steps it through its states, Active, Todo and Done (`activeView` in `src/app/navigation.ts`), which aren't persisted; a change's page shows while `openChange` holds a key: `shownPage` (`src/entities/change/memory.ts`), the page left open in the scope that shows, kept in `panelMemory`, so each worktree and the sample changes show their own page again after the panel is hidden, Orca restarts, a focus change or a data switch; only going back clears it. Each page builds its own dashboard cells with `dashboard()` (`src/shared/ui/dashboard.tsx`) and has its own texts: a list page passes the widget its empty state and its reading and failed texts, and a change page draws its own `not-found.tsx` warning. `src/pages/gallery/page.tsx` samples Orca's components; its `iconNames` must list every `IconName`, so `tsc` fails when Orca adds one.

How the layout grows:

1. **A new view** is a new page slice and one entry in the route table: a spec's page, say, or an artifact's view.
2. **Code starts in the page that uses it.** When a second page needs it, it moves down: a UI block to `widgets/`, data or domain logic to `entities/`, plain parts to `shared/`.
3. **A new kind of data** gets an entity slice, such as `entities/spec` once the Specs tab reads specs.
4. **`features/`** is created for the first action used in two places, such as opening an artifact, archiving a change or checking a task.
5. **A slice with more than five source files** (`index.ts` and tests aside) gets `ui/`, `model/` and `lib/` subfolders.
6. **The parts that could become packages** (`shared/openspec`, `shared/ui`, `openspec-reader`) keep their narrow imports, and become packages only once a second program needs one.
7. **Code below `app/` that must navigate** takes a callback. If that spreads, the route atoms move to `shared/routes`.

## Orca limits

- A layout over 5,000 nodes is refused and Orca keeps the last one, so "expand all" expands only what `countThatFit()` (`src/widgets/changes/list.tsx`) says fits: keep its counts in step with how the rows draw in `src/shared/ui/tree.tsx`, `list.tsx`, `details.tsx` and `spent-view.tsx` (`spentViewNodes()`, which counts a Spent view whose time isn't read yet as large as it could draw).
- A worker answer over 1 MiB or 10,000 objects is refused: `readArchive()` (`src/openspec-reader/scan.ts`) returns at most the 100 newest archived changes, fewer if needed, and counts the rest. It reads the whole day of the 100th before cutting, as the order within a day comes from the logs.

## Conventions

- More than three arguments: take one object instead (test helpers too).
- Biome: `@dvashim/biome-config` recommended preset, 120-character lines, `openspec/` skipped (the CLI writes it in its own style). Also on: `noImportCycles` (a cycle can leave a module's atom undefined when the panel loads) and `noReExportAll` (an `index.ts` names what it exports).
- Lint checks the layer rules: imports go only down, sibling slices don't import each other, and a slice is used only through its `index.ts`. `biome.layers.json`, extended after the preset in `biome.json`, gives `style/noRestrictedImports` an allow-list for each set of files, with a message saying what they may import; test files and `src/testing/` have none. A pattern matches the import as written, whole: `*` is one path segment and also matches `..`, `**` any number (a trailing `/**` needs one), `!` allows again, and the last pattern that matches wins. Between two entries for a file the later one wins, so the entry for `shared/openspec` follows the one for `shared`. One segment after a layer's name reaches only a slice's `index.ts`; the same lists keep Orca's limits: no packages, no `node:*` in panel code, `orca/testing` only in tests, `orca/worker` only in the worker. A new slice, `features/` or a slice's subfolder needs no new entry; a new folder outside the layers does.
- Don't install Vitest: with `node_modules/vitest` present, `orca plugin test` switches to it.
- Tests sit next to the code they cover, such as `src/pages/active/page.test.tsx` for the Active page. `src/testing/` holds their fixtures and helpers (`change()`, `worker()`, `mountWith()` and the like), exported from its `index.ts`: a helper moves there once a second test file needs it. Test files and `src/testing/` are exempt from the layer rules.
- Tests mount the whole panel with `orca/testing`'s `mount`, setting `panelData` or answering requests with `mockHost({ requests })`; `persisted: { plugin: { dataSource: 'worktree' } }` starts on a saved choice. Heartbeat tests step `node:test` mock timers. A test file that checks local times, such as archive times, calls `pinTimeZone()` at its top and builds times with `localTime()` (`src/testing/`): `node --test` gives each file its own process, so the zone stays in that file. Tests and `check` see props, not layout: check truncation and spacing in shots at a few widths.

## OpenSpec

- `openspec/specs/<capability>/spec.md` is current behavior: `sidebar-panel`, `panel-data`, `change-list`, `change-page`.
- A change, `openspec/changes/<name>/`: `.openspec.yaml` (optional `skip_specs: true`), `proposal.md`, `specs/<capability>/spec.md` (deltas), `design.md`, `tasks.md`. Flow: proposal → specs + design → tasks → apply (check off `tasks.md`) → archive (merges deltas into `openspec/specs/`).
- Use the user-level `openspec-*` skills; archive with `openspec-archive-change`, not `openspec archive`. Edit `openspec/config.yaml` through the `openspec` skill.
- **Timing:** the hooks in `.claude/settings.json` run `.claude/hooks/openspec-timing.mjs` on each prompt, OpenSpec skill call, file-changing tool call and turn end, a stop or an interrupt. It appends phases (explore, propose, apply, verify, archive), artifact writes and task ticks to `openspec/changes/<name>/timing.jsonl`: commit it with the change; archiving moves it along. A session that starts a phase before its change exists waits in `.orca/openspec-timing/` (also the hook's state and `errors.log`) until a change is worked on; other sessions aren't logged. `pnpm run timing` reports it. Since the log is a file of the change, it moves the change's last-modified time.
  - **A line's amounts:** each line also says what its session spent since its previous line: `ms`, the agent's working time with the person's waits left out, and `use`, its requests' tokens by model, effort and speed. The hook reads them from the session's transcript, Claude Code's own record, with `.claude/hooks/openspec-transcript.mjs` (its header has the rules), and keeps a cursor into each transcript in its state, so a line reads only what the transcript gained. A change's busy time is the sum of its lines' `ms`, so sessions that work at once add up.
  - **A line without amounts** counts by the clock: the time since its session's previous line, as every line did before the hook recorded amounts. The hook writes one when it can't trust the transcript, whose format is Claude Code's own and changes between versions, or when a run didn't get the hook's lock, and gives the reason in `errors.log`, once per turn; `pnpm run timing` says how many of a log's lines it counted so. After a Claude Code update, check that file and run `pnpm run test:hooks`.
  - **In the panel:** a change's busy time shows at the start of the row under its progress line, with its cost after a dot ("8m 40s · $3", `timeAndCost()`, which, unlike the report, leaves out the "~"), an archived change's days in the middle, summed in the dashboards' "Spent" (on the Active and Archived tabs followed by the changes' costs added up, small and green; the cell turns to "Busy" or "Cost", showing that alone, while rows show times or costs: `spentCell()`) and the archive's month dividers (with the costs after a dot), and, while the Spent cells' info buttons show them (`rowAmount`), at the end of change, group and task rows, or their costs (each task's from `taskCosts()`, split as its time is): `taskTimes()` gives each task ticked done the working time of its item's lines, those since the item before it and its own, by the split `pnpm run timing` prints (`itemEnds()`, which both use); a change without a log shows a rough span in days (`~3d`, `<1d`) from `.openspec.yaml`'s `created:` (`changeTime()` in `src/entities/change/time.ts`). A change's Spent view, from its strip's Spent entry, draws what `pnpm run timing` prints for it as a tree: its phases, the latest open, and their items, each with its amount, busy time or cost as the rows show (while they show nothing, only its share after what its requests ran on, "Opus max +1 · 24%": `useLabel()`), and a line for its share of the change's, then its wall time, drawn as an item (`timingBreakdown()` in `src/shared/openspec/timing.ts`, which the report formats too).
  - **Shared code:** the worker and `pnpm run timing` share `src/shared/openspec/timing.ts` and `rates.ts`, which the script imports by Node's type stripping, so they stay erasable TypeScript that imports nothing. `pnpm run timing` passes `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON`, as Node warns that it reparses that file as an ES module: `"type": "module"` in `package.json` would silence it too, but could change how Orca's test loader treats every `.ts` file.
  - **Cost:** `pnpm run timing` also prints a change's requests and output tokens by model and effort, and a cost for the change, its phases and its items: the tokens its lines record at the prices in `src/shared/openspec/rates.ts`, dollars per million tokens by model, which the worker also uses for the panel's Spent view. It prints with "~": it is the API's price for those tokens, 2 to 5% under Claude Code's own total for a session, and no bill on a subscription. A model gets a row there only once a finished session's own total confirms its rates (the file's header says where that total is and how to compare). A request the table can't price, for its model or for fast mode, shows its tokens and no cost.
  - **Rebuilding:** turns no log kept, such as direct edits recorded as a change afterwards, can be rebuilt from the session's transcript with `pnpm run timing:rebuild` (see its header), each event marked `"src": "transcript"`. With `--amounts` it fills in, in every log, the lines that record no amounts, from their sessions' transcripts: possible only while Claude Code keeps them, 30 days by default.
  - **Tests:** run `pnpm run test:hooks` after changing the hook or the transcript reading. They run the hook as Claude Code does, on transcripts they write in the order Claude Code writes them: a call's start as it starts, an answer's entries only once the answer is complete.
- During apply, tick each task in `tasks.md` in its own edit as soon as its checks pass: ticks are the only task boundaries the timing sees.

```bash
openspec list --specs                                     # existing capabilities
openspec status --change <name>                           # artifact progress, next step
openspec instructions <artifact> --change <name> --json   # template and rules
openspec validate <name> --strict                         # or --all --strict
openspec show <name> --json --deltas-only                 # debug "Change must have at least one delta"
```

Rules validation and archive depend on:

- Deltas: `## ADDED|MODIFIED|REMOVED|RENAMED Requirements`; each `### Requirement: <name>` uses SHALL/MUST and has at least one `#### Scenario: <name>` (exactly four `#`, or it is silently dropped) with `- **WHEN**` and `- **THEN**` steps.
- `MODIFIED` copies the whole requirement from `openspec/specs/`, header matching; additive behavior goes under `ADDED`. `REMOVED` needs `**Reason**` and `**Migration**`.
- `## Purpose` (50+ chars) only in a new capability's delta; without it archive writes `TBD`.
- No deltas fails validation: use `skip_specs: true` only when no behavior changes, never an invented requirement.
- Capabilities: lasting behavior, kebab-case, reuse existing ones. Specs state observable behavior; implementation goes in `design.md`/`tasks.md`.
- `tasks.md` progress comes from `- [ ] X.Y …` checkboxes; only `x`/`X` counts as done.
