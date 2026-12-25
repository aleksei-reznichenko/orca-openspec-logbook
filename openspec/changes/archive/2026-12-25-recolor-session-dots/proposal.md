# Proposal

## Why

The dots of a session at work and of one that needs the person both move, so movement doesn't say which session wants the person. And the dot that matters most, that of a session that needs the person, goes out every other second, so a glance at the panel can miss it.

## What Changes

- The dot of a session that needs the person stays yellow and pulses: it shrinks and grows back, a second each, and no longer goes out in between.
- A session whose agent works has a dot in the same yellow, in place of the blue one, which stays still.
- An idle session has a gray dot of the same size as the others, in place of the small one. It stays still, as now.
- So in the panel only the dot of a session that needs the person moves, and the panel no longer redraws each second while sessions only work.
- All of this holds wherever a session's dot shows: on its row and in the heading of the Sessions footer, and on the row of its change on the Active tab.
- The README says "yellow", not "orange", of the dots and of the progress lines of unfinished changes, as that is the color they have.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sessions`: "Status of an open session" and "Footer heading" name the new colors, "Pulsing mark" is about a session that needs the person instead of one at work, and "Blinking mark" goes.
- `change-list`: the requirements for a session's dot on a change's row name the new colors and what moves.

## Impact

- `src/shared/ui/`: two images of the yellow dot, one for each theme, are new, `blue-dot.png` and `gray-dot.png` go, and `tree.tsx` draws the new marks.
- `src/widgets/changes/list.tsx`: the mark for each status.
- `src/entities/chat/data.ts` and `src/app/setup.ts`: the heartbeat's step of the marks, now only while a session needs the person.
- Tests, `README.md` with its picture, `CLAUDE.md` and a changeset.
- No change to the worker, the protocol or the manifest, so nothing new to approve, no further request and no new dependency.
- **Not covered:**
  - The color of task counts, progress lines and dashboard numbers, which stay in Orca's warning tone.
  - The words at the end of a session's row, the order of the sessions and which change a dot stands on.
  - Orca's setting for reduced motion, which it doesn't tell a plugin.
