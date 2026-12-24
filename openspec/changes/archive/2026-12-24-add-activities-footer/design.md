# Design

## Context

What shapes the approach, from the docs, typings and source of Orca 1.4.321, from this repository, and from task 1.1's trial on 2026-12-24 (macOS, Claude Code 2.1.358), a throwaway plugin that read both lists while a chat went through its life:

- **`agents.list`** (`agent:read`, panel and worker) gives a workspace's open chats: `terminalId`, `title`, `agent`, `state` (`working`, `blocked`, `waiting` or `done`), `stateStartedAt` and `sessionId`. Orca's docs say that `blocked` and `waiting` both mean that the agent needs a person. `sessionId` is the agent's own session id, and `null` until the agent first reports to Orca. Its `workspaceId` parameter came with Orca 1.4.260, and an older Orca refuses a parameter it doesn't know.
- **`agent.listSessions`** (`history:read`, worker only) gives a workspace's past chats, newest first: the same `sessionId`, `title`, `agent`, `updatedAt`, and `running`, whether an Orca terminal runs it now. It never gives a conversation or a path. Orca reads the history at most every 30 s and answers from that in between, for all plugins together.
- **`agent.status.changed`** reaches a panel that has `agent:read`, for the agents of every workspace. Orca's docs say to ask `agents.list` again on it rather than to merge it.
- **The timing hook** writes the first 8 characters of Claude Code's session id as `s` on every line of a change's `timing.jsonl`. As this change was created, the chat's earlier lines moved from the hook's `pending.jsonl` into the change's log at once, under the id that Claude Code gives the chat.
- **`state.json`**, the hook's own state, has the change a session works on now. It has no title, it drops a session from `seen` as its turn ends, so an idle chat and a closed one look the same, and it drops the change once that is archived.
- **In the trial**, both lists gave this chat the id whose first 8 characters its change's log has. Together they took 49 ms the first time and 2 to 8 ms after that. A chat opened without a prompt has a title and an id and is `done`. A permission prompt makes it `waiting`, and refusing it `done`. `/clear` puts a new id in its place within a second, and the one before it is then no longer `running`. Closing its terminal takes it from the open ones and ends `running` within 0.1 s. Resuming it brings back the same id.
- **The event comes far more often than the status changes:** 20 times in 84 s for one working chat, 19 of them with the state it had before. It came at most 19 ms late, always with a `workspaceListId`, once without a `sessionId`, as a chat had just started.
- **A `Box` with `maxHeight="40%"`** under one that grows stopped at 40% of the panel in a shot, with its heading in place and the rows past that clipped inside it.
- **This repository's logs** come from 28 sessions on 25 changes: 26 sessions worked on one change, 2 on two. The archive holds the logs of every worktree merged so far, 225 KB in all.
- **`orca plugin validate`** refuses `history:read` with an `engines.orca` under 1.4.259.

## Goals / Non-Goals

**Goals:**
- A read that finds nothing new draws nothing, as with the changes. While a chat needs the person, its blinking mark alone draws the panel, once a second.
- The footer can't push a layout past Orca's 5,000 nodes.
- The changes never wait for the chats, and never fail with them.

**Non-Goals:**
- No starting, resuming or closing a chat. A closed one could only be opened with `agent.resume`, which starts its agent again and needs `agent:launch`.
- No chats of other worktrees. The person chose the focused one to start with.
- No phase of a chat that works on no change yet, such as "exploring".
- No time or cost by chat, though the logs hold both.

## Decisions

### Orca lists the sessions, and the logs link them

Orca alone knows a chat's title and whether it is open. The link comes from the changes' logs: a chat worked on each change whose log has a line with the first 8 characters of its `sessionId`.

*Alternative:* the hook's `state.json`, where the idea started. It can't tell an idle chat from a closed one, forgets a change once it is archived, and holds only the change worked on now. It is also the hook's own file, whose format has changed between versions, and the hook and the panel are updated apart. The log's format is one that the two already share (`src/shared/openspec/timing.ts`).

### One request, joined in the worker

`openspec.chats` answers with what the footer draws:

```ts
type Chat = { id: string; title: string; changes: string[]; moreChanges: number }
type OpenChat = Chat & { status: 'working' | 'needs-you' | 'idle' }
type EarlierChat = Chat & { activeAt: number }
type ChatsAnswer =
  | { kind: 'chats'; open: OpenChat[]; openCount: number; needYou: number; earlier: EarlierChat[]; earlierCount: number }
  | Exclude<ChangesAnswer, { kind: 'changes' }>
```

A change is named by its key, `<name>` or `archive/<name>`, which says what its row shows but the count. The answer also carries `workspaceId`, as the others do. The worker finds the worktree as for `openspec.changes`, asks Orca for both lists with that `workspaceId`, reads the logs' sessions, then orders and cuts the lists as the specs say. `openCount`, `needYou` and `earlierCount` count the chats left out too.

- **Open:** every row of `agents.list`. Its `id` is the `sessionId`, else the `terminalId`, else its place in the list.
- **Earlier:** the rows of `agent.listSessions` that aren't `running` nor among the open ones, and that a log links to a change. Orca scopes them to the worktree, so a log that a merge brought lists no chat from elsewhere.
- **Task counts** aren't in the answer. The panel takes them from the changes it holds, so the footer and the lists never disagree.

*Alternatives:* the panel calls `agents.list` itself (it can't call `agent.listSessions` nor read the logs, so it would join two answers that may be for two worktrees); adding the chats to `openspec.changes` (a slow or failing chat list would then hold up the changes).

### The sessions of the logs, read once each

`src/openspec-reader/sessions.ts` gives, for a `changes` folder, each session's changes with the time of its last line in each. It lists the active and the archived folders, takes each `timing.jsonl` that is a regular file, following no link, and keeps what it read of each by path, size and last-modified time. So a read of an unchanged worktree costs one `lstat` for each log. The memory is kept with the worktree's others (`WorktreeMemory` in `src/worker.ts`) and goes with them. The calls are synchronous, as the reader's others are.

It parses with `readTimingLog()`, so what counts as a line is the same everywhere. A line that counts no time, as of an archive on the way to something else, links too: the chat did work on that change.

*Alternative:* the sessions as a field of `Change` (the archive is read only while the Archived tab shows, and holds the 100 newest changes at most; the footer needs neither limit nor wait).

### When the panel reads

| Trigger | Read |
|---|---|
| The panel opens or becomes visible, Orca focuses another worktree, Refresh | at once |
| `agent.status.changed` for the focused worktree, by its `workspaceListId`, or without one, that says something new | at once |
| The heartbeat | with the changes, 5 beats after the last read |

An event says something new unless the panel lists its session, by its `sessionId`, with that very status. So the event that comes with every tool call of a working chat reads nothing.

One read runs at a time. A trigger that comes meanwhile has one more follow, so a burst of events costs two reads. The panel compares an answer with the one it holds, as text, and sets no atom when they are equal. A `have` version, as the lists' requests use, would save little: an answer holds at most 20 chats.

*Alternative:* events alone (none comes for a closed chat, a new change or a renamed one).

### Where the code goes

```text
src/shared/openspec/protocol.ts     the request and its types
src/openspec-reader/sessions.ts     the sessions of the logs
src/worker.ts                       the request: Orca's lists, joined with the logs' sessions
src/entities/chat/                  the answer and its state, the reads, the choices, the sample chats
src/app/sessions.tsx              the footer
src/app/layouts.tsx, setup.ts, navigation.ts   its place, when it is read, opening a change from it
```

- The footer is drawn in `src/app/`, as the header is: it stands in two layouts, and its buttons act on the navigation, which only `app/` may do.
- Entities don't import each other, so `entities/chat` learns the rest as arguments from `app/`: whether the sample changes show, and `isForAnotherWorktree()`, which `entities/change` then exports.
- The sample chats name sample changes by their keys. A test in `src/app/` checks that each exists.

### Going to a session

The person first left this out, for the capability it takes, and asked for it once the footer stood.

- An open chat's row ends with the button that a change's row has, in line with it. It sends `openspec.focusChat` with the chat's `terminalId`, which the answer now carries, and the worker calls `terminal.focus` with it and nothing else. Orca then shows the chat's workspace and terminal, as a click on it does.
- `terminal.focus` needs `workspace:write`, and Orca has nothing narrower. That capability also lets a plugin rename workspaces, hide projects and run Orca's own actions, so the README says what this plugin does with it. Running `orca terminal switch` from the worker would need no capability, but it would do behind Orca's approval what that is there to ask.
- The button is disabled where Orca names no terminal, and for the sample chats.
- Where Orca can't show the chat, as for one closed since the last read, the panel reads the chats again and says why above them, until they change or the person goes to another.

### Drawing

- The person first named the footer "Activities", then renamed it to "Sessions". What people read says "session" throughout. This design and the code say "chat", as a `session` in the code is the id that a log's lines name.
- Both layouts get the footer as the last child of their column, after the body that grows and scrolls. It is a `Box` with `shrink={false}`, `maxHeight="40%"` and a top divider. Inside it, the heading stands above a box with `scroll="y"`, and between the divider and the heading is the 4px that follows a divider in the trees above (`endDividerSpace()`).
- Rows are `treeNode()`s. A chat is a branch, its changes its children, and a chat without any has a disabled chevron, as every empty branch does. Its status mark comes after the chevron, a new option of a branch's lead (`TreeLead`), and its changes' marks start under it. An open chat ends with a divider, but for the last of its branch, which ends with one itself. The heading is a branch, whose children are the open chats, and "Earlier" is another after it. "Earlier" is no child of the heading, and starts at the left edge as it does, but shows only while the heading is expanded. Each ends with a divider while it is open, as the trees' branches do. Without an open chat, the heading draws neither guide nor divider over "Earlier". `treeNode()` returns the heading's row first, which stays in place, and then the box with its guide and rows, which goes into the box that scrolls, with "Earlier" after it.
- `LeafMark` gets a filled dot in a tone, for "working" and "needs you". The heading ends with the marks of the first six open chats (`leafMark()`), so the footer says how they are doing while it is collapsed. Six and "+4" are what fits beside "Sessions" in a panel 220px wide. The person found the words "2 open" and "1 needs you" too verbose beside them. They are no buttons: Orca's smallest is 24px wide. The muted circle that a task has serves "idle", and a bullet the closed chats and the changes.
- The mark of a chat that needs the person blinks. Orca animates nothing but its spinner, and an image must be a file of the plugin, whose orange couldn't follow the theme. So the panel's heartbeat flips an atom each second (`blink()` in `src/entities/chat/data.ts`), and the mark is a filled dot in the warning color or a blank one. Its box is as wide either way, so nothing moves. Each flip draws the panel, but only while such a chat is in the footer, the panel is visible, and neither the About page nor the gallery shows.
- A change's row ends as its row in the list does, with its busy time or cost before the count while rows show one: `changeStatus()` in `src/widgets/changes/list.tsx` draws both. It is the whole change's, as the count is, and not the chat's share. An archived change shows none, as the archive is read only while its tab shows.
- An earlier chat ends with `RelativeTime` in its short format, which Orca keeps current without a draw. It takes no size, but that of the text around it, so it stands in a 12px `Text`, as large as the other rows' ends.
- A change's button is the list's open button. For an archived change it chooses the Archived tab before it opens the page, so the archive is read, stays current, and is what going back shows.
- What the person chose for the footer and for "Earlier" is one atom for the whole panel, `persist: 'plugin'`, as `rowAmountChoice` is. It also holds the ids of the chats whose changes they hid, the last 50, so chats start open and closed ones don't pile up.

### Room in the layout

`countThatFit()` (`src/widgets/changes/list.tsx`) subtracts the footer's nodes too: those of the chats it holds, counted as if the footer and "Earlier" were open, since a press may open them. `entities/chat` gives the numbers of rows, and `list.tsx` what each draws. The specs' limits, 10 chats of each kind and 3 changes for each, keep it to 1,714 nodes at most, as counted from what it draws with both lists open, every change with an amount and a count, and a line for those left out under each chat, or 1,722 with the lines about a failed read and a chat that Orca couldn't show. In a worktree without chats, as many changes expand as before.

*Alternative:* always reserving the most (every long archive would expand fewer changes at once, for chats that aren't there).

### Orca 1.4.260 as the oldest

`history:read` alone asks for 1.4.259. One release more lets the worker always name the worktree to `agents.list`. Without that, a focus that moves between the worker's calls could give the chats of one worktree under the id of another. It also needs no `orca.host.has()` check.

## Risks / Trade-offs

- [Everyone must approve the plugin again, and a Git install doesn't move until then] → The About page already says when an update waits for a review in Orca's settings. The changeset and the README name the two capabilities and what each is for. Both come in one release, so people are asked once.
- [People on Orca 1.4.248 to 1.4.259 get no further update] → Orca says which version it needs. The changeset says it too.
- [A chat's title can be the start of its first message, which now shows in the panel] → Orca says so as it asks for approval. The titles stay in the worker's and the panel's memory: nothing persists or logs them.
- [Two sessions share their first 8 characters] → One chat would show the other's changes as well. For 100 chats in one worktree, the odds of any such pair are about one in a million.
- [An agent that hasn't reported yet has no session id] → Its chat shows without changes until it does, at its first turn.
- [`/clear` starts another session in the same terminal] → The chat shows without changes until it works on one, and the session before it shows under "Earlier". That matches the hook, which hands nothing over either.
- [Orca keeps a chat whose terminal sleeps as `done`] → It reads "idle", which is true enough: opening it goes on with it.
- [Orca's history is up to 30 s old] → A chat closed within 30 s of its start comes under "Earlier" that much later, as the history doesn't list it before (seen on the live panel), and a new title of a closed chat too. Whether a chat is open is always current.
- [An archived change past the 100 newest has no page] → Its row still shows, and its page says that the change isn't found, as a remembered page does today.
- [The footer takes room from the lists in a short panel] → 40% is the most it takes, and it collapses to its heading.

## Migration Plan

1. The release that brings the footer raises `engines.orca` and adds the capabilities in one step. Orca asks each person to approve it, and runs the version they have until then.
2. CI validates with its `ORCA_VERSION`, which is newer than the new minimum already.
3. To roll back, revert it. Orca doesn't ask again for a version that needs less, and the persisted choice it leaves is ignored.
