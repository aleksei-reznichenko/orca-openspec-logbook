# Proposal

## Why

Archiving a change takes it out of the panel. The Archive tab meant for it is still an empty placeholder, so looking back at finished work means opening its files. The panel now reads a worktree's real changes, so it can show the archived ones in the same list, with the same details, when the person asks for them.

The overall progress row above the list goes at the same time. It only adds up the counts that the rows below it already show.

## What Changes

- The Changes view's title row gets a text button, "Archive", right before the button that expands the changes. Pressing it adds the archived changes below the active ones, and pressing it again takes them away. It is filled while they show, and its tooltip says what a press does: "Show archived changes" or "Hide archived changes". The panel remembers the choice across reloads and Orca restarts.
- An archived change's row works like an active one's: a details button, a name that opens its page, a count and a progress line. Its archive date, taken from its folder's name, shows muted before its name, in the list and on its page. Archived changes are listed newest first by that date.
- Archived changes start closed, even with unchecked tasks. "Expand all" opens the active changes only, and "Collapse all" closes the archived ones too.
- The list shows at most the 100 newest archived changes, and a line below them says how many older ones are left out. Orca refuses to draw a panel that grows too large.
- The archived changes come from the focused worktree's `openspec/changes/archive` folder. The panel reads it only while the button is on: at once on a press, then whenever it reads the active changes. A busy indicator shows below the active changes during the first read, and a warning shows there when a read fails. Neither touches the active changes. The sample changes get a few archived ones too, so the button works with either data.
- The Archive tab goes, leaving Changes and Specs. **BREAKING** (for the spec): the panel has two views instead of three.
- The overall progress row at the top of the Changes view goes. Each change keeps its own progress row, in the list and on its page. No requirement describes the overall row, so no spec changes for it.
- The spec no longer asks for an ellipsis on a name that is too long for its row in the list. Orca can't draw one on a link and cuts the name off, as it does today, so nothing changes on screen.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`:
  - "Change rows": a long name is cut off rather than ended with an ellipsis.
  - New requirements for the Archive button and its remembered choice, the archived changes' rows, how they start closed, what shows when there are none, how many are listed, and what the title row's changes button opens and closes.
- `panel-data`:
  - "Reading the worktree's changes" and "Order of the worktree's changes": they cover the active changes only.
  - New requirements for where the archived changes are read from, their order, when they are read, what shows during the first read and after a failed one, and the archived sample changes.
- `change-page`:
  - "A change no longer active": it covers active changes only.
  - New requirements for the archive date on an archived change's page, and for an archived change that a reload no longer finds.
- `sidebar-panel`:
  - "Views" and "Selected view marking": two views, Changes and Specs.
  - "Empty state": the Archive view's text goes, and the Changes view's text names archived changes too while the Archive button is on.

## Impact

- `src/panel.tsx`: the Archive button and its remembered choice, the archive's reads beside the active changes' reads, and two views instead of three.
- `src/change-list.tsx`: the archived rows, the lines under them, and the changes button; the overall progress row goes.
- `src/change-page.tsx`: the archive date in the title row, and the warning for an archived change that is gone.
- `src/scan.ts`, `src/worker.ts` and `src/protocol.ts`: a second request, `openspec.archive`, beside `openspec.changes`.
- `src/changes.ts` and `src/sample-changes.ts`: what marks a change as archived, and the archived sample changes.
- Tests for each, and the descriptions in `CLAUDE.md` and `README.md`.
- No manifest change and no new access: the approved worker may already read the whole `openspec` folder.
- `src/list-row-table.tsx`, which drew the Archive tab, stays: the component gallery still shows it.
- **Ordering:** no other change is in flight. The worktree overview follow-up named in earlier changes is still unwritten. This change takes the overall progress row off its list, and describes the changes button as far as archived changes need. The rest of that button, its other tooltips included, stays with the follow-up.
- **Not covered:** specs read from the worktree (the Specs view stays as it is), taking a change back out of the archive, searching the archive, and listing more than the 100 newest archived changes.
