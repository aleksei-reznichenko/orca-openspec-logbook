# Proposal

## Why

The timing hook keeps one current change for a whole worktree. When several chats (Claude Code sessions) run there, each one's time goes to the change that any of them touched last: the end of one chat's turn lands in another chat's change, a side question counts on the change in progress, and what one chat explored goes to the change that another one creates. One chat is enough when a merge brings a colleague's change: the rest of its time goes to that one.

## What Changes

- Each chat has a change of its own: the one it last named in an OpenSpec command, created or edited. Its time and tokens go only there.
- A chat that works on no change is no longer logged. So far it counted on the worktree's current change.
- What a chat explores before it has a change waits for a change of that same chat, for 30 days at most. So far the first change that any chat worked on took it.
- A chat that starts with `/clear` is a new one. It takes over neither the time that the one before it has waiting nor that one's change.
- An edit, a ticked task or an archive is logged by the chat that made it, even when the hook runs for another chat first, and also when the command that made it fails. What no chat made, as after a merge or an edit by hand, no longer moves a chat to another change.
- A command that makes a new change, such as `/openspec-propose`, counts on that new change. So far, while the chat's last change was still active, the phase stayed there, and the new change showed no time before its next prompt.
- When a chat goes on to another change in the middle of a turn, the time up to there stays with the first one, and the rest shows on the other. So far the work before the switch went along to the other change, and a change whose log had no prompt showed no time at all. When a chat only archives another change on the way, it goes on with its own.
- The end of a turn that an API error cut off stays with that turn's change. So far it could count on the next one.
- Prompts that wait while a turn runs each count on their own change, also when several wait. So far a prompt sent in the first seconds of a turn could have that turn's start logged twice.

A change's time and cost can come out lower than before, as other chats no longer count on it. Logs already written stay as they are: of the 23 in this repository, 2 hold lines of such chats, 4 chats with 1.6 minutes in all. The panel doesn't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timing-log`: which change a session's work is logged to, what waits for a change and for how long, which edits a session logs, and that an archive phase goes to no change of another session.

## Impact

- Code: `claude-plugin/hooks/openspec-timing.mjs`, `hooks.json` and their tests. The hook also runs after a call that failed, for the event `PostToolUseFailure`.
- The hook's own `state.json` keeps a change for each session, in place of one for the worktree. On the first run after the update, the session that logged last goes on with the one there was.
- The logs' format stays the same, and so do the panel, its worker, `pnpm run timing` and, but for its header comment, `pnpm run timing:rebuild`. A turn that goes on to another change now has a prompt in each of the two logs, and a stop in the first one if it did something there.
- `README.md` and `CLAUDE.md`, and a patch changeset: people get a change to the hook only with a new version.
- The Orca plugin's manifest, worker and panel stay as they are, so there is nothing new to approve.
