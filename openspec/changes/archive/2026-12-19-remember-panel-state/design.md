# Design

## Context

See proposal.md for why. What shapes the approach:

- Orca keeps a named atom across panel runs only with `persist`: `plugin` (one value for the plugin), `workspace` (per Orca workspace) or `storage` (shared with the worker). Values are plain JSON and load before the first render; `version` and `migrate` handle a later change of shape. A keyed atom without `persist` survives only a dev hot reload. The panel already persists `shownTab` and `dataSource` with `plugin`.
- What should be remembered is in-memory atoms today: `openChange` (`src/app/navigation.ts`) and the four atoms of `ChangeListState` (`src/widgets/changes/state.ts`), created once in `src/app/routes.ts` and shared by the list and the change pages. The widgets write them in six places (`list.tsx`, `details.tsx`) with `set`.
- Orca gives plugins no way to watch an atom, so a write can't be mirrored into persisted state after the fact: whatever persists has to be what the widgets write.
- The panel knows which worktree is focused from `workspace.changed` (`src/app/setup.ts`): `workspaceId`, `branch` and `displayName`, but not its path, which only the worker looks up. The first context arrives after `setup`, so for a moment the panel doesn't know the worktree.
- Choices are keyed by change key (`<name>` or `archive/<name>`): groups as `<change>\n<title>\n<index>`, tasks as `<change>:<n>:<i>`, the opened artifact as `<change>/<artifact>`.

## Goals / Non-Goals

**Goals:**
- One source of truth for each remembered choice, so the list, the pages and what Orca stores can't disagree.
- Remembered state that stays small: pruned by reads, and capped in the number of worktrees it covers.
- No change to the worker, the protocol or the manifest.

**Non-Goals:**
- Remembering scroll positions (Orca gives plugins no access to them), the Active tab's state, or the gallery.
- Sharing choices between Orca windows or machines beyond what `plugin` persistence does.
- Forgetting a worktree's choices when Orca removes the worktree (the cap covers it; see Decision 6).

## Decisions

### 1. One persisted atom for the choices, keyed by the changes that show

`entities/change/memory.ts` holds `panelMemory`, an atom keyed `memory`, `persist: 'plugin'`, version 1:

```ts
type ChangeMemory = { details?: boolean; groups?: Record<string, boolean>; tasks?: string[] }
type ScopeMemory = { changes: Record<string, ChangeMemory>; opened: string; tab?: string; page?: string }
type PanelMemory = { scopes: Record<string, ScopeMemory>; recent: string[] }
```

A scope names the changes that show: `sample`, or `worktree:<workspaceId>`. Choices are grouped by change key inside it (`groups` by `<title>\n<index>`, `tasks` by `<n>:<i>`), so pruning a change drops one entry.

Alternatives: the `workspace` scope, which would key by Orca workspace for free, but the sample changes belong to no worktree, and whether its values switch when another worktree is focused isn't documented. One atom per scope, created on demand: keyed atoms are declared at load, and a scope created later may not hydrate. Flat records like today's, keyed `<change>…`: pruning would have to parse three key formats, one of them containing `/` in archived keys.

### 2. The scope is derived; setup feeds it the focused workspace

`memory.ts` exports `focusedWorktree`, an in-memory atom holding the focused workspace's id, when its context gives one, and branch: undefined until the first context, null while no worktree is focused. `setup` sets it on each `workspace.changed`. `shownScope` is derived: `sample` while the sample changes show, `worktree:<id>` while the worktree's do and an id is known, and '' otherwise. A context without a `workspaceId` (an older Orca) falls back to `worktree-branch:<branch>`.

While the scope is '', the choices read as none and writes are dropped: the lists show their busy indicator then anyway, before any read.

Alternative: the worktree's path, from the worker's answer. It is the most durable identity, but it needs a protocol change and arrives only with the first read, after the open page should show.

### 3. `ChangeListState` reads derived atoms and writes through functions

`ChangeListState` keeps its four fields as `ReadonlyAtom`s, derived from `panelMemory` and `shownScope` in the flat shapes the widgets read today (`detailChoices`, `groupChoices`, `taskDetails`, `opened`), so the readers don't change. The six writes become functions in `state.ts` (show or hide a change's details, choose groups, toggle a task's details, open an artifact), each updating `panelMemory` for the shown scope. Only the person's presses write, so a change or group nobody touched has no entry and keeps following the current one.

Alternative: keep in-memory atoms and copy them into `panelMemory` on each write. Two copies of the same choices, and nothing to make every writer copy.

### 4. The open page is remembered in its scope

`ScopeMemory` holds `page?: string`, the key of the change whose page was left open in that scope. `openChange` in `navigation.ts` becomes derived: the shown scope's page, '' without one. `open()` writes it for the shown scope and `back()` clears it; `switchData()` and a focus change leave it alone, so each set of changes shows its own page again when it shows again, as it does its own tab (Decision 8), and a restart with another worktree focused shows that worktree's page, or its Changes view. Living in the scope's memory, a page is forgotten with its scope (Decision 6).

A page opened while no scope is known (worktree data, before Orca's first context) is held in an in-memory atom, which `shownPage` returns while the scope is '', and the first context moves it into the scope it names (`placeOpenPage()`), so that context doesn't close it.

Alternatives: a separate persisted `openPage` atom holding `{ scope, key }` for one page, which a focus change had to clear; it couldn't keep a page for each worktree. A record of pages by scope beside `panelMemory`: a second store with its own cap, for no gain.

It lives in `entities/` rather than `app/` because pruning (Decision 5) must keep the choices of the change whose page shows.

### 5. Pruning in the reads

In `data.ts`, a read that lands with `kind: 'changes'` calls `forgetGone({ found, archived })`: for the shown scope, it drops the entries of changes of that kind (active, or `archive/…`) missing from the answer, except the open page's change. A failed read, or an answer of another kind (`no-openspec`, `no-worktree`, `remote`), prunes nothing. The archive's prune goes by its answer, which holds at most the 100 newest; older ones can't show anyway. The sample data is never pruned: it doesn't change.

### 6. A cap of 20 scopes

`recent` lists scopes, most recently written first. Each write moves its scope to the front and drops scopes past the 20th. A removed worktree's choices so age out without listening for `workspace.removed`.

### 7. A reopened page waits for the first read

`activeChangePage` and `archivedChangePage` show a busy indicator labeled "Reading changes" in place of the details while the worktree's changes show and their read hasn't answered since the panel showed (`worktreeData.answer` or `archiveData.answer` is null), instead of `notFound()`. A page opened by a press never meets this: a list shows only after a read answered, and a focus change closes the page.

### 8. The tab per scope

`ScopeMemory` gains `tab?: 'active' | 'archived' | 'specs'`, and `shownTab` in `navigation.ts` becomes derived: the shown scope's tab, or Active when the scope has none. `showTab()` writes it for the shown scope.

While no scope is known yet (worktree data, before Orca's first context), `shownTab` falls back to `lastTab`, the atom that was `shownTab`, still keyed `shownTab` with `persist: 'plugin'`, which `showTab()` keeps writing. So the panel opens on the tab chosen last anywhere, usually the same worktree's, and its first read, which starts before the context arrives, includes the archive when that tab is Archived. When the first context then names a worktree whose tab is Archived and the archive hasn't been read, `setup` reads it. A later focus change needs nothing new: `readShown()` reads the archive by `shownTab`, which by then is the new worktree's.

Alternatives: the scope's tab alone, Active while the scope is unknown, which would flash Active and skip the archive's first read on every opening on an Archived worktree. Keeping `shownTab` plugin-wide as the default for a new scope: simpler, but a worktree opened for the first time would then inherit another's tab, which the spec rules out.

## Risks / Trade-offs

- [`workspaceId` may not stay the same across Orca restarts] → Check it live before relying on it: note the id in a focused worktree's context, restart Orca (the person does that), and compare. If it changes, fall back to the path, sent by the worker in its answers, and delay restoring the page until the first read.
- [A branch checkout that briefly removes a change prunes its choices] → Accepted: the change then follows the current change and group again, as a new one would.
- [The prune of a change gone and back loses the choices], as the `change-list` delta's scenario says → Intended: it keeps stored state bounded by what shows.
- [Each press writes the whole `panelMemory` JSON to Orca] → Small: a few hundred bytes per worktree, capped at 20 worktrees.
- [A future change of shape breaks stored state] → `version: 1` now; a later shape bumps it with a `migrate`.

## Migration Plan

Nothing to migrate: today's choices are in memory only. A panel that first loads this version starts with empty memory, as now. A page stored by this change's earlier, unreleased form, under the `openPage` key, isn't read: it closes once. The stored `shownTab` value stays, as the fallback of Decision 8; each scope starts on Active until the person picks a tab there. Rolling back leaves `memory` and `openPage` stored and unused, and `shownTab` is read as before.
