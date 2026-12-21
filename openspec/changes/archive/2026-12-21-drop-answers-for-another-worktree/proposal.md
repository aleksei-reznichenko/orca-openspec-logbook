# Proposal

## Why

When Orca focuses another worktree, a read the panel already sent can be answered for the newly focused worktree, and the panel then takes that list as the old worktree's. It forgets the old worktree's choices, such as opened or collapsed groups, shown details and chosen views, for every change the new worktree lacks. For a moment it also lists the new worktree's changes under the old one's name.

This happens because of timing. The worker reads Orca's context as each request arrives, but Orca tells the panel about a focus change from a 150 ms debounce in its main process. A read that starts in that window is answered for the new worktree while the panel still follows the old one. The code review of 2026-12-21 found it and reproduced it in `orca/testing`, and it was reproduced again on that tree the same day. The committed code has it too, from before `skip-unchanged-reads`.

The spec already says "A read that started before the focus moved SHALL not replace the newly focused worktree's changes". The panel keeps that by numbering its reads. Nothing yet covers the reverse case: an answer for the new worktree that lands while the panel still follows the old one.

## What Changes

- Each answer to `openspec.changes`, `openspec.archive` and `openspec.timing` names the workspace the worker read for, by Orca's id, or `null` when no workspace was focused.
- The panel drops an answer that names a workspace other than the one it follows. It sets no list, forgets no choice, keeps any warning that shows, and counts the read as finished, so the heartbeat goes on as before. The focus event that follows soon after reads the new worktree, as it does today.
- The panel keeps an answer that names no workspace, as the tests' answers do. It also keeps one that arrives while it can't tell which workspace it follows: before Orca's first context, or for a context with no id.
- What the person sees and keeps is otherwise unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-data`: the "Following the focused worktree" requirement gains a sentence and a scenario. A read answered for another worktree than the one the panel follows changes neither the changes that show nor the choices remembered for them.

## Impact

- `src/shared/openspec/protocol.ts`: the three answers, and `unchanged`, gain an optional `workspaceId`.
- `src/worker.ts`: `findOpenspec()` also gives the id it read, and each handler puts it in its answer.
- `src/entities/change/data.ts`: `readWorktree()`, `readArchived()` and `readChangeTime()` drop an answer for another workspace before `forgetGone()` and any `set()`.
- Tests in `src/worker.test.ts` and `src/app/panel.test.tsx`, and `CLAUDE.md`'s Data and Reading notes.
- No manifest change, no new capability to approve, no dependency.
- **Not covered:** making the reader's file calls synchronous, the other item left open by `skip-unchanged-reads`. It changes no behavior and is a change of its own.
