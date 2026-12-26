# Proposal

## Why

Orca refuses a panel of more than 5,000 elements and texts, and keeps showing the last one it accepted. A change's page doesn't count what its Tasks and Spent views draw, so a long list passes that limit: from about 370 tasks with every group open, from 175 with times and many sessions, and from 220 items in a Spent view as it opens. The page then stops updating. What the person opened is remembered, so the page can't be opened again either, also after Orca restarts.

Such lists are rare but real: of 98 public OpenSpec task lists over 30 KB, 12 have 220 tasks or more, and the longest has 511.

## What Changes

- The Tasks view shows as many tasks of the open groups as fit beside what else the panel shows now, such as its sessions. Every group keeps its row. Under an open group whose tasks don't all show, a muted line counts the others: "13 tasks aren't shown. Collapse other groups to make room."
- The group with the first unchecked task gets the room first, so the work to do next shows, then the other groups from the top.
- Only a change with some hundred groups or more, all open, leaves out the last groups themselves, and a line counts them. The group with the first unchecked task always shows.
- The Spent view does the same with the items of its phases, the latest phase first. Its footer always shows.
- What the person opened stays open. Tasks left out show once there is room for them, and a page that is stuck today opens again.
- Texts too long for a row, or for Orca, are cut: a task's first line and a group's title after 300 characters, and a task's full text after 10,000 characters or 200 lines.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-page`: new requirements for tasks, groups, Spent items and phases that don't fit, for which tasks show first, for a task list of any length, and for long texts in one. No existing requirement changes.

## Impact

- `src/widgets/changes/`: a new `room.ts` works out how many rows fit, for the Tasks view (`details.tsx`) and the Spent view (`spent-view.tsx`). The count of the Sessions footer moves there from `list.tsx`.
- `src/entities/chat/`: the footer's rows can be counted as they show now, not only with all of it open.
- `src/panel.check.ts`, `CLAUDE.md` and a changeset.
- No new dependency, permission or request to the worker.
- **Not covered:**
  - One group too long to fit by itself: its last tasks show nowhere in the panel. About 440 tasks fit alone, and 250 over the longest Sessions footer. The longest group in those 98 lists has 350.
  - The lists' own limit, "Expand first 17", which stays as it is.
