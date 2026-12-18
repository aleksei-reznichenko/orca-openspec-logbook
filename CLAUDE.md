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
npm install                                          # pinned TypeScript and Biome
npm run types                                        # orca plugin types .: typings in .orca/types/, which tsconfig.json extends (run first)
npm run typecheck                                    # tsc -p .
npm run lint                                         # Biome: formatting, lint, import order (lint:fix applies fixes)
npm test                                             # orca plugin test .: every *.test.ts(x), Node + orca/testing
npm run check                                        # orca plugin check .: renders the panel once; errors, refused layouts, dropped props
npm run validate                                     # orca plugin validate .
orca plugin dev watch . --check --shot .orca/shots   # load into Orca, reload on save
orca plugin dev request . openspec.changes           # call the worker as the panel does (also openspec.archive)
orca plugin shot local.openspec-tracker --width 280  # PNG of the live panel in .orca/shots/
orca plugin logs local.openspec-tracker              # worker logs, activation errors
```

One test file (`orca plugin test` takes no filter; drop `--test-name-pattern` for the whole file):

```bash
ORCA_PLUGIN_TEST_ROOT="$PWD" node --import /Applications/Orca.app/Contents/Resources/app.asar.unpacked/resources/plugins/declarative/orca-test-register.mjs --test --test-name-pattern='archived' src/widgets/changes/change-list.test.tsx
```

Loading needs the person's approval. If `orca plugin list --json` doesn't show `local.openspec-tracker` with `isDev: true` and `needsReconsent: false`, the first `dev watch` exits 3 with `approval_required`: tell the person what it grants (the plugin's code in a separate Node.js process with their account's access) and re-run with `--approve <fingerprint>` only once they agree. The fingerprint covers every file but `.git`, `.orca` and `node_modules`; any change in between gives `approval_stale`.

## Architecture

- **Data:** the worker answers `openspec.changes` and `openspec.archive` for the worktree focused in Orca. `src/openspec-reader/scan.ts` reads `openspec/changes` by OpenSpec CLI 2.4.1's rules, following no links; `src/shared/openspec/protocol.ts` types both sides. `Change` (`src/shared/openspec/change.ts`) mirrors the CLI's JSON (`openspec list --json`, `openspec status --change <name> --json`) plus the parsed `tasks.md`.
- **Reading:** the panel shows `src/entities/change/samples.ts` or the worktree's changes (header switch, persisted `dataSource`) via the `panelData` atom; `src/entities/change/data.ts` holds both, and the reads. Reads are numbered; only the newest answer lands. It reads on switching, opening and worktree focus, and a 1 s heartbeat re-reads 5 beats after the last read; never while hidden, mid-read or on sample data. The archive is read only while the Archived tab shows, with its own state (`archiveData`), so it never holds up the active list.
- **Keys:** `changeKey()` (`src/entities/change/keys.ts`) is `<name>`, or `archive/<name>` for an archived change; element keys, remembered choices and the open page use it.
- **Views:** tabs Active, Archived and Specs (a placeholder), persisted in `shownTab`. `src/widgets/changes/` draws the lists (`list.tsx`) and a change's details (`changeDetails()` in `details.tsx`), which the page's parts (`page-parts.tsx`, shown while `openChange` holds a key) reuse; both share one `changeListState()` (`state.ts`). `src/dashboard.tsx` fills the dashboards. `src/pages/gallery/page.tsx` samples Orca's components; its `iconNames` must list every `IconName`, so `tsc` fails when Orca adds one.
- **`src/shared/ui/`:** parts several views draw that know nothing of changes. They take plain values and import nothing outside the folder but `orca`.

## Orca limits

- A layout over 5,000 nodes is refused and Orca keeps the last one, so "expand all" expands only what `countThatFit()` (`src/widgets/changes/list.tsx`) says fits: keep its counts in step with how rows draw there and in `details.tsx`.
- A worker answer over 1 MiB or 10,000 objects is refused: `readArchive()` (`src/openspec-reader/scan.ts`) returns at most the 100 newest archived changes, fewer if needed, and counts the rest.

## Conventions

- More than three arguments: take one object instead (test helpers too).
- Biome: `@dvashim/biome-config` recommended preset, 120-character lines, `openspec/` skipped (the CLI writes it in its own style). Also on: `noImportCycles` (a cycle can leave a module's atom undefined when the panel loads) and `noReExportAll` (an `index.ts` names what it exports).
- Don't install Vitest: with `node_modules/vitest` present, `orca plugin test` switches to it.
- Tests mount the whole panel with `orca/testing`'s `mount`, setting `panelData` or answering requests with `mockHost({ requests })`; `persisted: { plugin: { dataSource: 'worktree' } }` starts on a saved choice. Heartbeat tests step `node:test` mock timers. Tests and `check` see props, not layout: check truncation and spacing in shots at a few widths.

## OpenSpec

- `openspec/specs/<capability>/spec.md` is current behavior: `sidebar-panel`, `panel-data`, `change-list`, `change-page`.
- A change, `openspec/changes/<name>/`: `.openspec.yaml` (optional `skip_specs: true`), `proposal.md`, `specs/<capability>/spec.md` (deltas), `design.md`, `tasks.md`. Flow: proposal → specs + design → tasks → apply (check off `tasks.md`) → archive (merges deltas into `openspec/specs/`).
- Use the user-level `openspec-*` skills; archive with `openspec-archive-change`, not `openspec archive`. Edit `openspec/config.yaml` through the `openspec` skill.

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
