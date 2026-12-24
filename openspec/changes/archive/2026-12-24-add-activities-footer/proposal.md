# Proposal

## Why

The panel shows changes, but not who is working on them. To see which session works on which change, whether it still runs or waits for an answer, and which closed session a change came from, people have to look through Orca's terminals and remember.

## What Changes

- A footer, "Sessions", stays at the bottom of the panel under the tabs' lists and on a change's page. The About page and the component gallery don't have it.
- It lists the sessions open in the focused worktree, of any agent, each with its title and its status: working, needs you or idle.
- Under a session come the changes it worked on, each with its task progress and a button that opens the change's page.
- Closed sessions that worked on a change are listed under "Earlier", collapsed until opened, with when they were last active.
- The footer collapses to its heading, and the panel remembers that, and whether the earlier sessions show. It takes at most 40% of the panel's height and scrolls inside.
- A button on each open session's row shows that session in Orca, as clicking its terminal does. Nothing in the footer starts, resumes or closes a session.
- **BREAKING**: the plugin asks for three more capabilities, `agent:read`, `history:read` and `workspace:write`. Everyone who has it must approve it again, and Orca keeps the version they have until they do.
- **BREAKING**: the oldest Orca the plugin supports becomes 1.4.260, up from 1.4.248. An older Orca refuses a plugin that asks for `history:read`.

## Capabilities

### New Capabilities

- `sessions`: the footer with the focused worktree's sessions, open and closed, their status, the changes each worked on, and how the panel keeps them current.

### Modified Capabilities

- `sidebar-panel`: "Requested access" names four capabilities instead of one.

## Impact

- `orca-plugin.json`: the three capabilities and `engines.orca`.
- Worker: a request that shows a session's terminal, and one that joins Orca's sessions with those that the changes' `timing.jsonl` name, and a reader for these in `src/openspec-reader/`.
- Panel: a new entity for sessions, the footer in `src/app/`, the two layouts that hold it, the heartbeat, and the count that keeps a layout within Orca's size limit.
- `README.md` (Permissions, the Orca version needed, the picture of the panel) and `CLAUDE.md`.
- The timing hook doesn't change. A session shows its changes only where the hook logs it, so only for Claude Code. Sessions of other agents show without changes.
- No new dependency.
