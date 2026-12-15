# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

An [Orca](https://github.com/stablyai/orca) plugin, `openspec-tracker`, that adds an OpenSpec panel to Orca's right sidebar. It is planned spec-first with [OpenSpec](https://github.com/Fission-AI/OpenSpec) (`@fission-ai/openspec` CLI 2.x, workflow schema `spec-driven`).

The repository root is the plugin folder. `orca-plugin.json` is the manifest, and `src/panel.tsx` is the panel, built from Orca's components (`ui: "components"`). There is no `package.json` and no build step: Orca transpiles the TSX when the panel loads. The panel runs at `sandboxed-ui`, so it imports only `orca` and relative files and cannot read files or run processes.

`src/refresh.ts` is where loading plugs in. Its `refresh(load)` keeps the `refreshing` atom true until `load` settles, and meanwhile the header shows a spinner in place of the Refresh button. A press during a reload is ignored. For now `src/panel.tsx` passes `loadNothing`, a loader that resolves at once. The data change replaces it with a request to the plugin's worker. A worker (`main` in the manifest) requires `"execution": "trusted-worker"`. That raises the execution level, so Orca asks the person for a new approval.

What loading fills is the `panelData` atom in `src/panel.tsx`. Its changes are `Change` values from `src/changes.ts`, whose fields mirror the CLI's JSON: `openspec list --json` for the summary, `openspec status --change <name> --json` for the artifacts, and the change's `tasks.md`, parsed, for the task groups. The worker can pass them through without renaming fields. Until then `panelData` starts with the placeholder changes in `src/sample-changes.ts`.

## Plugin commands

Run these from the repository root:

```bash
orca plugin types .                                  # writes typings to .orca/types/ (git-ignored), which tsconfig.json extends
npx -p typescript tsc -p .                           # type-check; a bare `npx tsc` fetches the outdated `tsc` package, not TypeScript
orca plugin test .                                   # runs every *.test.ts(x) in Node with orca/testing
orca plugin check .                                  # renders the panel once; reports thrown errors, refused layouts and dropped props
orca plugin validate .                               # checks orca-plugin.json
orca plugin dev watch . --check --shot .orca/shots   # loads into Orca, reloads on save, checks and screenshots each reload; Ctrl-C unloads
```

The first `dev watch` exits 3 with `approval_required`. Show the person what the approval would grant, and re-run with `--approve <fingerprint>` only after they agree. The fingerprint is bound to the plugin's files, and here that means the whole repository (including `openspec/`). Change nothing between getting the fingerprint and re-running; otherwise Orca answers `approval_stale` with a new one.

## OpenSpec layout

- `openspec/specs/<capability>/spec.md`: the source of truth for how the system behaves today. It stays empty until the first change is archived.
- `openspec/changes/<change-name>/`: one in-flight change. It holds:
  - `.openspec.yaml`: schema and created date, plus an optional `skip_specs: true`.
  - `proposal.md`: the why.
  - `specs/<capability>/spec.md`: delta specs.
  - `design.md`: the how.
  - `tasks.md`: the checklist.
- `openspec/changes/archive/`: completed changes. Archiving merges a change's deltas into `openspec/specs/`.
- `openspec/config.yaml`: holds project `context`, per-artifact `rules` and `operations.<apply|archive>.guidance`. Everything in it is commented out for now. `context` and `rules` are injected into every `openspec instructions` result, so constraints on how artifacts are written belong there, not in this file.

A change moves through these stages: proposal → specs + design → tasks → apply (implement by checking off `tasks.md`) → archive. `openspec status` shows which artifacts are blocked and what each one is waiting on.

## OpenSpec commands

```bash
openspec list --specs                     # existing capabilities (check before naming a new one)
openspec list                             # in-flight changes only; does NOT list specs
openspec show <spec-id> --type spec       # full spec; add --json --no-scenarios for an overview
openspec new change <kebab-name>          # creates openspec/changes/<name>/.openspec.yaml only
openspec status --change <name>           # artifact progress and the next step
openspec instructions <artifact> --change <name> --json   # template + rules for proposal|specs|design|tasks
openspec validate <name> --strict         # validate one change or spec (--strict also fails on warnings)
openspec validate --all --strict          # validate everything
openspec show <name> --json --deltas-only # debug "Change must have at least one delta"
```

Archive with the `openspec-archive-change` skill rather than `openspec archive`, because the CLI's spec merge is in maintenance mode. The `openspec-*` skills are installed at user level, not in this repo. They cover the whole lifecycle (explore → propose / new + continue → apply → verify → archive), so prefer them for multi-step work. Make edits to `openspec/config.yaml` through the `openspec` skill.

## Artifact rules that validation and archive depend on

- Delta specs group requirements under `## ADDED|MODIFIED|REMOVED|RENAMED Requirements`. Each requirement is a `### Requirement: <name>` block written with SHALL/MUST.
- Scenarios are `#### Scenario: <name>`. The heading needs **exactly four** `#`, and the scenario needs `- **WHEN** …` and `- **THEN** …` steps. A three-`#` heading or a plain bullet fails *silently*. Every requirement needs at least one scenario.
- A `MODIFIED` block must contain the *entire* requirement copied from `openspec/specs/…`, with the header text matching. Partial content loses detail at archive. Purely additive behavior goes under `ADDED` instead.
- `REMOVED` entries need `**Reason**` and `**Migration**`.
- `## Purpose` (50+ chars) goes only in the delta for a *new* capability. Without it, archive leaves a `TBD` placeholder in the new main spec.
- A change with zero deltas fails validation. Set `skip_specs: true` in its `.openspec.yaml` only when no behavior changes (refactor, tooling, docs), and never invent a requirement just to pass validation.
- Name each capability after a lasting behavior, in kebab-case (`user-auth`, not `add-login-endpoint`). Reuse an existing capability path rather than creating a near-duplicate.
- Specs describe observable behavior. Class names, libraries and implementation steps belong in `design.md` or `tasks.md`.
- Progress in `tasks.md` is parsed from `- [ ] X.Y …` checkboxes. Only an `x` (either case) in the box counts as done; `[~]` and `[-]` read as unfinished.
