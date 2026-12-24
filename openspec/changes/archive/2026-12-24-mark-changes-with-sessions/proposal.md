# Proposal

## Why

The Sessions footer says which changes each session worked on, but the list of changes doesn't say which of them a session is on right now. With several active changes, or with the footer collapsed, the person has to open the footer and match names to find the change that is being worked on or that waits for them.

## What Changes

- A row on the Active tab shows a dot right after the change's name while an open session is on that change. It is the dot that the session has in the footer: blue and pulsing while its agent works, orange and blinking while it needs the person, gray while it is idle.
- Only the change that a session logged on last gets its dot, not every change it touched. With several sessions on one change, the most urgent status shows: needs the person, then working, then idle.
- The gray dot of an idle session becomes smaller, as small as the blue one at the smallest step of its pulse. This holds in the list, on the footer's session rows and in the footer's heading, so a session that finishes its turn comes to rest at that size.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: new requirements for the dot on an active change's row, which session it stands for, and its place in the row.
- `sessions`: "Status of an open session" and "Pulsing mark" say how large an idle session's dot is.

## Impact

- `src/widgets/changes/list.tsx`: the dot on a change's row, and its part in the count that keeps a layout within Orca's size limit. The choice of a session's dot moves here from `src/app/sessions.tsx`, which the list can't import.
- `src/entities/chat/`: a function that finds the status of the session on a change, from the answer the panel already holds.
- `src/shared/ui/`: a tree row can hold a mark after its name, and the gray dot becomes an image, `gray-dot.png`, next to `blue-dot.png`.
- Tests, `README.md` with its picture, `CLAUDE.md` and a changeset.
- No change to the worker, the protocol or the manifest, so nothing new to approve, no further request and no new dependency.
- **Not covered:**
  - The Archived tab's rows and a change's page.
  - A session that the timing hook doesn't log: one of another agent than Claude Code, one without the hook, or one that explores an idea before its change exists. Its change shows no dot, as the footer shows no change under it.
  - Going to the session from the change's row. The footer's button does that.
