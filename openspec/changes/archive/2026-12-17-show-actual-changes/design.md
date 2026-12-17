# Design

## Context

`src/panel.tsx` runs at `sandboxed-ui`, so it can't read files or start processes. Its views read the `panelData` atom, which starts with `sampleChanges`, and Refresh calls `refresh(loadNothing)` from `src/refresh.ts`. `setup` already follows `workspace.changed` to name the focused worktree, using the manifest's `workspace:read`.

What Orca 1.4.312 offers, read from its own code:
- `workspace.readContext` gives the focused workspace's `workspaceId`, branch and name, but no path. Panels don't always get the id: Orca strips it unless it is an `identity:` id or a folder workspace's.
- `workspace.list` (workers only, `workspace:read`) gives every workspace's `id`, `path` and `hostId`. Its `id` is built by the same function as the context's `workspaceId`, so the two match.
- A `trusted-worker` plugin's `main` runs in a Node.js process of its own, with the person's access. Orca starts it on the first `plugin.request`, and stops it after 5 idle minutes unless the plugin has status bar items.
- A keyed atom with `persist: 'plugin'` is kept by the panel runtime across panel runs, without `storage:own`. The runtime has no public way to watch an atom outside rendering, `ctx.visible` included.

OpenSpec CLI 2.4.1 rules the scan follows (`dist/utils/task-progress.js`, `dist/core/list.js`, `dist/core/artifact-graph/`):
- **Task lines:** any list item holding a one-character checkbox is a task, nested items and `[~]` included, and only `x` or `X` counts as checked. A task's text runs on over the lines after it, up to a blank line, a heading, a fence or another list item.
- **Artifact states:** an artifact is done when its output exists (`proposal.md`, any `*.md` under `specs/`, `design.md`, `tasks.md`). With `skip_specs: true`, specs counts as complete and shows as `skipped`. Another artifact is `ready` when everything it requires is complete, and `blocked` otherwise.
- **`lastModified` and order:** `lastModified` is the newest time any file in the change's folder changed, or the folder's own when it holds no file. `openspec list` sorts changes newest first.

## Goals / Non-Goals

**Goals:**
- One worker request returns everything the Changes view needs for the focused worktree, as `Change` values the list and the page already draw.
- Counts and artifact states match the CLI's for spec-driven changes, symbolic links aside.
- The views keep reading `panelData`, so the list, the page and their tests don't change.

**Non-Goals:**
- Running the `openspec` CLI, watching files, or keeping state in the worker.
- Reading archived changes or specs, worktrees on other hosts, other schemas' artifacts, or OpenSpec folders other than `<worktree>/openspec`.

## Decisions

### The worker finds the focused worktree itself

`src/worker.ts` registers one handler, `openspec.changes`. It calls `workspace.readContext`, then `workspace.list`, and takes the row whose `id` equals the context's `workspaceId`. A `hostId` of `null` or `local` means a worktree on this machine. Anything else (`ssh:…`, `runtime:…`) can't be read from here.

Alternatives considered:
- **The panel sends the path:** it never gets one.
- **Matching rows by branch or name:** two repositories can both have a `main` worktree.
- **The worker following `workspace.changed`:** that needs `contributes.events` and state in a process Orca reaps when idle, and the panel already follows the event.

### The answer says what was found

`src/protocol.ts` declares the request, typed for both sides:

```ts
'openspec.changes': { output:
  | { kind: 'changes'; changes: Change[] }
  | { kind: 'no-worktree' }   // no context, no workspaceId, or no matching row
  | { kind: 'no-openspec' }   // <path>/openspec doesn't exist
  | { kind: 'remote' } }      // hostId other than null or 'local'
```

A missing `openspec/changes` folder inside an existing `openspec/` is `{ kind: 'changes', changes: [] }`. Any other failure, such as a permission error, is thrown. The panel's request then rejects with the error's message, which the warning shows. A file that vanishes mid-read (`ENOENT`) counts as absent, not as a failure.

### Scanning copies the CLI's rules instead of running the CLI

`src/scan.ts` holds the rules as functions of text and file lists:
- `parseTasks(text)` returns the groups, tasks and counts.
- `artifactStates(files, skipSpecs)` returns the four artifacts' states.
- `readChanges(changesDir)` does the reading with `node:fs/promises`.

The worker is the only importer of `scan.ts`; the panel never imports it. Its task-line pattern is copied from CLI 2.4.1 with a comment naming the version and file, so a later CLI can be compared.

Running the CLI was rejected for three reasons:
- It must be installed and on the worker's PATH, and this machine's lives in `~/Library/pnpm/bin`.
- Each read would take one `list` process plus one `status` process per change.
- Its JSON has no task groups, so `tasks.md` would have to be parsed anyway. Taking the counts from that same parse keeps a change's count equal to the sum of its groups' counts.

One rule differs on purpose: the CLI follows symbolic links, and the scan passes over them, wherever they point. A linked `tasks.md` counts as missing, and so does a link in place of `openspec/changes`. A link can point anywhere on the disk, and "Requested access" promises that no file outside `openspec` is read. Following only the links that stay inside `openspec` was rejected: each one would have to be resolved and checked, for a rare case.

### Groups, task numbers and text come from `tasks.md`

Grouping:
- Each `## ` heading starts a group titled with the heading's text.
- Tasks before the first `## ` go into a leading group titled "Tasks".
- `#` and `###` headings don't start groups.

A task's `id` is the number its text starts with ("2.1", also "2.1." with the dot dropped), or else its position in the change, from 1. Its `text` is the rest. Continuation lines are joined with line breaks rather than the CLI's spaces, so the list's first line is the task's first line in `tasks.md`, as "Task rows" requires.

`status` is derived as in `openspec list`:
- `no-tasks` with no tasks.
- `complete` when every task is checked.
- `in-progress` otherwise.

### Artifact states for spec-driven only, from `.openspec.yaml` read by line

The four artifacts and what each requires (proposal; specs and design after proposal; tasks after specs and design) are written into `scan.ts`.

`.openspec.yaml` is read line by line for `schema:` and `skip_specs:`, since the plugin has no package to bring in a YAML parser:
- A missing file or missing `schema:` means spec-driven.
- Any other schema gives `artifacts: []`.

Reading each schema's `schema.yaml` was rejected: it needs a YAML parser and the CLI's install location.

### The panel keeps `panelData` and adds the worktree's answer beside it

The panel's state:
- **`dataSource`:** `atom<'sample' | 'worktree'>('dataSource', 'sample', { persist: 'plugin' })` holds the remembered choice. `persist: 'workspace'` was rejected because the choice isn't per worktree; `persist: 'storage'` because it would need `storage:own`.
- **`worktreeData`:** holds the last answer (null until the first), whether a read is running, and the last error.
- **`panelData.changes`:** the data code keeps writing it: `sampleChanges` in sample mode, and the answer's changes, or none, in worktree mode.

The Changes view's body, in worktree mode:
- With no answer yet: a `Spinner` labeled "Reading changes".
- Otherwise: `changeList`, whose `empty` text depends on the answer's `kind`.
- When the last read failed: above it, a `Callout` with `tone="warning"` and the title "Couldn't read changes", holding the error message in `xs` text.

### One read function, numbered, the newest wins

`readWorktree()` numbers each read and applies an answer only while its number is the newest, so an answer for a worktree no longer focused is dropped.

| Caller | Busy indicator | When |
|---|---|---|
| Press on the data switch (to the worktree) | `Spinner` in the body | at once; clears `worktreeData` first |
| `workspace.changed` with another worktree | `Spinner` in the body | at once; clears `worktreeData` and closes the page first |
| `setup` with `dataSource` already `worktree` | `Spinner` in the body | when the panel opens |
| Refresh in worktree mode, through `refresh()` | the existing one in place of Refresh | at once |
| Heartbeat | none | see below |

A press on the switch toward the sample changes also bumps the number, so a running read can't land afterwards. In sample mode Refresh resolves at once, as `loadNothing` does now.

The focused worktree's identity is the context's `workspaceId`, branch and name together. `workspace.changed` also fires when terminals open, close or are renamed; when the identity is unchanged, the panel ignores it.

### A one-second heartbeat drives polling and visibility

`setup` starts `setInterval(tick, 1000)` and pushes a disposable that clears it onto `ctx.subscriptions`. A tick does nothing in any of these cases:
- the sample changes show;
- `read(ctx.visible)` is false, and then it notes that the panel was hidden;
- a read is still running.

Otherwise it reads when the panel was hidden at the last tick, or when 5 seconds have passed since the last read finished.

Polling from the panel keeps the worker from being reaped while the panel is visible. When the panel is hidden, the worker may stop, and the next read starts it again. Reacting to `ctx.visible` the moment it changes would need a side effect while rendering. The heartbeat finds out within a second, which the spec allows.

### Header, title row and the open page

The header:
- **The data switch:** an `xs` `IconButton` keyed `data-switch` with `icon="database"`. Its `variant` is `solid` in worktree mode and `ghost` in sample mode, and its `label` is "Show this worktree's changes" or "Show sample changes". It sits between `gallery-switch` and `refresh-slot`.
- **The section label:** "Changes" on a change's page, nothing over the gallery, "Sample" in sample mode, and otherwise "Worktree" while a worktree is named.

The title row:
- **In sample mode:** "Sample changes" in the worktree name's place: `md` text, with `changesToggle` at its end in the Changes view.
- **In worktree mode:** as now.

The open page:
- A press on the data switch, and a worktree change in worktree mode, clear `openChange`.

### No artifact strip for a change without artifacts

`changeDetails` leaves the strip out when `change.artifacts` is empty, and the list then spaces the progress row as the page does (its `strip: false` layout). `changePageArtifacts` returns nothing for such a change, and the panel leaves it out of the root's array, as it does for a change that's gone.

## Risks / Trade-offs

- [The worker runs the plugin's code with the person's account] → It reads only under `<worktree>/openspec`, writes nothing and starts no process. The person sees Orca's approval text before approving.
- [OpenSpec changes its task or artifact rules, and counts drift from `openspec list`] → The copied pattern names CLI 2.4.1, and `scan.ts`'s tests pin the CLI's own cases (`[~]`, nested items, `1. [ ]`, link bullets, CRLF), so a new CLI can be compared case by case.
- [Five-second polls cost reads] → A read is a few `readdir`, `stat` and `readFile` calls per change. Polls run only while the panel is visible and the worktree's changes show, and never overlap.
- [Rows move while the person watches, as editing a change makes it the newest] → Accepted. With one change per worktree, it rarely shows.
- [`workspace.list` stops at 500 workspaces, and the focused one may be missing] → The answer is `no-worktree`, and the worker logs it with `orca.log`.
- [`node:` imports in a worker Orca transpiles are untested here] → The first task loads a minimal worker that reads a folder, before anything builds on it.
- [Visibility is noticed up to a second late] → Within the spec's "within a second".

## Migration Plan

1. Add `"main": "src/worker.ts"` and `"execution": "trusted-worker"` to `orca-plugin.json`.
2. Run `orca plugin dev watch . --check --shot .orca/shots`. It exits 3 with `approval_required`.
3. Show the person what the approval grants and wait for their yes. Then re-run with `--approve <fingerprint>`, changing nothing in between.

Rolling back means reverting the change. Orca then asks for approval at the sandboxed level again. The `dataSource` value stays in the plugin's persisted state, and the reverted code ignores it.

## Open Questions

- Orca documents no size limit for a worker's answer to `plugin.request`; posts are capped at 256 KiB. If a large worktree hits a limit, the read fails into the warning. The answer can then keep only each task's first line, without changing the specs.
