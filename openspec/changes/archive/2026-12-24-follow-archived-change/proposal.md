# Proposal

## Why

When a change is archived while its page is open, the page loses its details and warns "No longer active", though the change has only moved to `openspec/changes/archive`. The person has to go back, select the Archived tab, find the change and open it again. This happens at the end of every change watched on its page, which is when its result is of most interest.

`show-archived-changes` left this out as a non-goal when it gave archived changes a page of their own. Everything needed to follow the change is there now.

## What Changes

- When a reload no longer finds the open page's change among the active ones, the panel looks for it in the archive and, if it is there, shows its archived page in place of the warning. This also works for a change archived while the panel was hidden or another worktree was focused.
- The groups, view, artifact and other choices made for the change carry over to its archived page.
- Going back from a page that followed its change shows the tab the page was opened from, as going back does today. The panel doesn't move to the Archived tab by itself.
- The "No longer active" warning shows only once the archive was looked in and doesn't have the change, or couldn't be read. While it shows, every reload looks again.
- When the archive is undone, the page follows the change back among the active ones in the same way. Without this, a page that followed its change would stay on "No longer in the archive", where today the change's details return.
- The archive is read, and stays current, while an archived change's page shows, whichever tab is selected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-page`:
  - new requirements for following a change into the archive, looking there before the warning, following it back, and the choices that carry over;
  - "A change no longer active", "A change no longer in the archive" and "A reopened page waits for its first read" say when the warnings show now;
  - "Going back" gains a scenario for a page that followed its change.
- `panel-data`:
  - "Keeping the Archived tab current" no longer forbids reading the archive while another tab is selected: the panel also reads it while an archived change's page shows;
  - a new requirement for reading it to look for an open page's change.

## Impact

- `src/entities/change/`: `data.ts` looks for the open page's change once a read misses it, and `memory.ts` moves the page and its choices to the change's new key.
- `src/app/`: `navigation.ts` and `setup.ts` read the archive for an archived change's page too, and look for a change as its page opens.
- `src/pages/active-change/` and `src/pages/archived-change/`: when each shows its warning.
- Tests in `src/app/panel.test.tsx` and `src/entities/change/`, `CLAUDE.md`'s Reading, Memory and Views notes, and a changeset.
- No change to the worker, the protocol or the manifest, so no new capability to approve, and no new dependency.
- **Not covered:**
  - The lists: a change's row in the Active tab still goes when the change is archived.
  - The Sessions footer: opening an archived change from it still shows the Archived tab under the page.
  - A change renamed in any other way than by OpenSpec's archive date: its page still shows the warning.
