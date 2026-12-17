# Proposal

## Why

With the Archive button on, the Changes view mixes active and archived changes in one list, and the archived ones can't be looked at alone. Nothing sums up where the work stands either, in the list or on a change's page: how much is left, when something last changed, which task comes next. The panel on this branch has been reworked to answer both. Four specs still describe the old layout, so this change brings them in line before the work is merged.

## What Changes

- **Tabs.** A row of tabs under the panel's title, Active, Archived and Specs, takes the place of the Changes and Specs views and of the Archive button. A list shows active changes or archived ones, never both. The panel opens on the tab the person chose last, and an empty list offers a button to the other one. **BREAKING** (for the spec): three tabs instead of two views, and no Archive button.
- **A dashboard for each list**, under the tabs. For the active changes: when one was last updated, how many there are, how many of them are done, and their tasks. For the archived ones: the last archive date, how many there are, and their tasks. It ends with a progress line and a percentage for all those tasks.
- **A dashboard on a change's page**, between its title and its artifacts: when it was last updated or archived, its tasks, its status and, for an active change, the number of its next task. The change's progress row moves into it from below the artifacts, and an archived change's date from before the name.
- **An open button at the end of each row**, which opens the change's page. Names become plain text, so that a long one ends in an ellipsis, which Orca can't draw on a link. **BREAKING** (for the spec): pressing a name does nothing.
- **Expanders at the end of the tabs.** The button that expands the changes moves there from the title row, and now works for the archived changes too. The one that expands a change's groups moves to the end of the change's artifacts, and shows in the list as well as on its page. When the details of every listed change wouldn't fit in what Orca draws, the first button expands the first changes that do, and says how many.
- **Percentages alone in progress rows**: "18%" instead of "2/11 · 18%". The change's row and the dashboards give the numbers.
- The requirements rewritten here also catch up with the panel where earlier changes left them behind: the count of a finished change or group is green, the artifacts start with Tasks and have capitalized names, and the changes button's steps and tooltips are spelled out.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`:
  - "Views", "Selected view marking" and "Fixed views": three tabs, each as wide as its label needs, which stay in place with the dashboard under them. The Active and Archived tabs together are what the specs call the Changes view.
  - "Empty state" goes. New requirements take its place: "Empty states", with a button to the other list on Active and Archived, and "Nowhere to read changes from".
  - A new requirement for the remembered tab.
- `change-list`:
  - "Change rows", "Expanding a change", "Archived change rows" and "Progress lines in one column": plain names, and an open button at the end of each row.
  - "Artifact strip", "Task groups", "Changes without artifacts" and "Change progress row": Tasks first, a groups button at the strip's end, green counts, and percentages alone.
  - "Changes button": at the end of the tabs, for either list.
  - "Archive button", "Remembered Archive choice", "No archived changes" and "Changes button and archived changes" go.
  - New requirements for the open button, the groups button in the list, the changes button's tooltip and name, expanding only what fits, and the list's dashboard.
- `change-page`:
  - "Opening a change's page" and "Going back": from the open button, and back to the tab it was opened from.
  - "Change page title row", "Expanding the change's groups", "Fixed title row and artifacts" and "Change page content": the dashboard under the title, and the groups button at the end of the artifacts.
  - "An archived change's page" and "A change no longer in the archive": the date shows in the dashboard, not in the title.
  - A new requirement for the change's dashboard.
- `panel-data`: the tabs now decide what is read and shown, where the Archive button did.
  - "Reading the archived changes", "Archive read failures" and "Archived sample changes": the archived changes have the Archived tab to themselves.
  - "First read of the archived changes" and "Keeping the archived changes current" go, replaced by "First read of the archive" and "Keeping the Archived tab current".
  - "Reading the worktree's changes", "First read", "Following the focused worktree" and "Read failures": their list, busy indicator and warning belong to the Active tab.
  - "Marking the sample changes": its title sits above the tabs.

## Impact

Already implemented on this branch.

- `src/dashboard.tsx` (new): both dashboards.
- `src/panel.tsx`: the tabs and the remembered choice, and reading the archive while the Archived tab shows.
- `src/change-list.tsx`: the rows, the strip that draws both the tabs and a change's artifacts, the expanders and the empty states.
- `src/change-page.tsx`: the title row, and what stays in place under it.
- Their tests, the descriptions in `CLAUDE.md` and `README.md`, and comments in `src/gallery.tsx` and `src/sample-changes.ts`.
- No change to the worker, the manifest or the plugin's access.
- The choice saved for the Archive button isn't carried over: the panel opens on the Active tab until another one is pressed.
- **Not covered:**
  - Specs read from the worktree: the Specs tab stays a placeholder.
  - What pressing Proposal, Specs or Design opens: it still only adds an "Opened: …" line under the list or the page.
  - What earlier changes left to the worktree overview follow-up and no spec describes yet: the worktree's name in the title row, "· Worktree" in the header, and the details the list opens with.
