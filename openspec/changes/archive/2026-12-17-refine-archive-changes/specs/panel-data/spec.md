# Spec Delta

## MODIFIED Requirements

### Requirement: Marking the sample changes
While the sample changes show and no change's page is open, the header SHALL read "OpenSpec · Sample", with " · Sample" muted, and a title row under the header SHALL read "Sample changes" in place of the focused worktree's name. Neither SHALL show while the worktree's changes show.

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show
- **WHEN** the person looks at the top of the panel
- **THEN** the header reads "OpenSpec · Sample", with " · Sample" muted
- **AND** the row under the header reads "Sample changes", above the tabs

#### Scenario: A worktree focused
- **GIVEN** Orca focuses the worktree "show-actual-changes"
- **AND** the sample changes show
- **WHEN** the panel is shown
- **THEN** the title row reads "Sample changes", not "show-actual-changes"

#### Scenario: The worktree's changes showing
- **GIVEN** the sample changes show
- **WHEN** the person switches to the worktree's changes
- **THEN** neither " · Sample" nor "Sample changes" shows

### Requirement: Reading the worktree's changes
While the worktree's changes show, the Active tab SHALL list one change per folder in the focused worktree's `openspec/changes` folder, leaving out `archive`, each named after its folder. A change's task counts, groups and tasks SHALL come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema.

#### Scenario: Active changes only
- **GIVEN** the focused worktree's `openspec/changes` folder holds the folders `add-data-worker`, `update-readme` and `archive`
- **WHEN** the worktree's changes show
- **THEN** the Active tab lists "add-data-worker" and "update-readme"
- **AND** it lists nothing from `archive`

#### Scenario: Task counts
- **GIVEN** a change whose `tasks.md` holds the tasks `- [x] 1.1`, `- [X] 1.2`, `- [ ] 2.1` and `- [~] 2.2`
- **WHEN** its row is shown
- **THEN** its count reads "2/4", as `openspec list` counts them

#### Scenario: Groups from headings
- **GIVEN** a change whose `tasks.md` has the headings "## 1. Worker entry" and "## 2. Load changes", each followed by its tasks
- **WHEN** the person shows the change's details
- **THEN** its groups are "1. Worker entry" and "2. Load changes", each with the tasks under its heading

#### Scenario: Artifacts still to write
- **GIVEN** a change folder with `proposal.md` and `design.md`, but no spec files and no `tasks.md`
- **WHEN** the person shows the change's details
- **THEN** the Specs entry is enabled, as a ready artifact's is
- **AND** the Tasks entry is disabled, as a blocked artifact's is

#### Scenario: Specs skipped
- **GIVEN** a change whose `.openspec.yaml` sets `skip_specs: true`, with `proposal.md` and `design.md` and no spec files
- **WHEN** the person shows the change's details
- **THEN** the Specs entry is disabled, as a skipped artifact's is
- **AND** the Tasks entry is enabled, since a skipped artifact blocks nothing

#### Scenario: A change without a task list
- **GIVEN** a change folder that holds only `proposal.md`
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: First read
When the person switches to the worktree's changes, or the panel opens on them, the panel SHALL read the active ones at once, whichever tab is selected. Until that read finishes, the Active tab SHALL show a busy indicator labeled "Reading changes" in place of its content.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show, with the Active tab selected
- **WHEN** the person presses the data switch
- **THEN** the panel reads the focused worktree's changes at once
- **AND** the Active tab shows a busy indicator labeled "Reading changes" until the read finishes
- **AND** no empty state shows while it reads

#### Scenario: Opening on the worktree's changes
- **GIVEN** the person chose the worktree's changes, with the Active tab selected
- **WHEN** the panel opens
- **THEN** the Active tab shows a busy indicator labeled "Reading changes" until the first read finishes

#### Scenario: Opening on another tab
- **GIVEN** the person chose the worktree's changes and left the Specs tab selected
- **WHEN** the panel opens, its first read finishes and the person presses "Active"
- **THEN** the worktree's active changes show at once, with no busy indicator

### Requirement: Following the focused worktree
While the worktree's changes show, when Orca focuses another worktree the panel SHALL close an open change's page and read the newly focused worktree's changes at once, showing the busy indicator of the first read until that read finishes. A read that started before the focus moved SHALL not replace the newly focused worktree's changes.

#### Scenario: Another worktree focused
- **GIVEN** the Active tab lists the changes of the worktree "show-actual-changes"
- **WHEN** Orca focuses the worktree "main"
- **THEN** the Active tab shows a busy indicator labeled "Reading changes"
- **AND** once the read finishes, it lists the changes of "main" only

#### Scenario: A late read
- **GIVEN** a read of the changes of "show-actual-changes" is still running
- **WHEN** Orca focuses "main", and the read of "show-actual-changes" finishes after that
- **THEN** the Changes view doesn't show the changes of "show-actual-changes"

#### Scenario: An open page
- **GIVEN** the page of a change in "show-actual-changes" shows
- **WHEN** Orca focuses "main"
- **THEN** the page closes and the Changes view shows

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show, with a sample change's page open
- **WHEN** Orca focuses another worktree
- **THEN** the page stays open and the sample changes stay as they are

### Requirement: Read failures
When a read of the worktree's active changes fails, the Active tab SHALL show a warning titled "Couldn't read changes" that gives the reason, above the changes from the last read that worked, if any. The warning SHALL go once a read works again.

#### Scenario: A failed read
- **GIVEN** the Active tab shows the worktree's changes, listing "add-data-worker"
- **WHEN** a read of them fails
- **THEN** a warning titled "Couldn't read changes" shows above the list, with the reason
- **AND** "add-data-worker" still shows

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read changes" warning shows
- **WHEN** the next read works
- **THEN** the warning goes

### Requirement: Reading the archived changes
While the worktree's changes show, the Archived tab SHALL list one archived change per folder in the focused worktree's `openspec/changes/archive` folder, leaving out folders whose names start with a dot, as `openspec list --archived` does. An archived change's task counts, groups, tasks and artifacts SHALL come from its files, as an active change's do.

#### Scenario: One per folder
- **GIVEN** the focused worktree's `openspec/changes/archive` folder holds the folders `2026-12-14-add-openspec-panel`, `2026-12-15-add-change-list` and `.drafts`, and the file `.gitkeep`
- **WHEN** the Archived tab is shown
- **THEN** it lists two archived changes, "add-openspec-panel" and "add-change-list"

#### Scenario: Counts and details
- **GIVEN** an archived change whose folder holds `proposal.md`, `design.md`, a spec file and a `tasks.md` with 15 of its 15 tasks checked
- **WHEN** the person shows its details
- **THEN** its row shows "15"
- **AND** its details show its artifacts, its groups and, under an open group, its tasks

#### Scenario: A linked archive
- **GIVEN** the focused worktree's `openspec/changes/archive` is a symbolic link to a folder elsewhere
- **WHEN** the Archived tab is shown
- **THEN** it lists no change from that folder

### Requirement: Archive read failures
When a read of the archived changes fails, the Archived tab SHALL show a warning titled "Couldn't read archived changes" that gives the reason, above the archived changes from the last read that worked, if any. The warning SHALL go once a read works again. A failed read of the active or of the archived changes SHALL leave the other tab as it is.

#### Scenario: A failed read
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** a read of them fails
- **THEN** a warning titled "Couldn't read archived changes" shows above the list, with the reason
- **AND** the archived changes still show, below the warning
- **AND** the Active tab shows no warning

#### Scenario: A failed first read
- **GIVEN** the Archived tab shows the busy indicator "Reading archived changes"
- **WHEN** that read fails
- **THEN** the warning takes the busy indicator's place

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read archived changes" warning shows
- **WHEN** the next read of the archived changes works
- **THEN** the warning goes

#### Scenario: Active changes that can't be read
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** a read of the active changes fails
- **THEN** the archived changes still show, with no warning
- **AND** the "Couldn't read changes" warning shows on the Active tab

### Requirement: Archived sample changes
While the sample changes show, the Archived tab SHALL list archived sample changes, in the same form as a worktree's archived changes. Nothing SHALL be read from the worktree for them.

#### Scenario: Showing them
- **GIVEN** the sample changes show, with the Active tab selected
- **WHEN** the person presses "Archived"
- **THEN** archived sample changes show in place of the active ones, each with its archive date
- **AND** the panel reads nothing from the worktree

#### Scenario: Switching to the worktree's changes
- **GIVEN** the archived sample changes show
- **WHEN** the person switches to the worktree's changes
- **THEN** no archived sample change shows

## ADDED Requirements

### Requirement: First read of the archive
When the person selects the Archived tab while the worktree's changes show, or the panel opens on that tab with them, the panel SHALL read the archived changes at once. Until the first read for the focused worktree finishes, a busy indicator labeled "Reading archived changes" SHALL show in place of the tab's content. The archived changes SHALL show without waiting for the read of the active ones.

#### Scenario: Selecting the Archived tab
- **GIVEN** the Active tab shows the worktree's active changes or its empty state, and the archive has not been read yet
- **WHEN** the person presses "Archived"
- **THEN** a busy indicator labeled "Reading archived changes" shows in their place until the read finishes
- **AND** no empty state shows while it reads

#### Scenario: Opening on the Archived tab
- **GIVEN** the person chose the worktree's changes and left the Archived tab selected
- **WHEN** the panel opens, and the read of the archived changes finishes before the read of the active ones
- **THEN** the archived changes show

#### Scenario: Selecting it again
- **GIVEN** the person showed the worktree's archived changes and then selected another tab
- **WHEN** the person presses "Archived"
- **THEN** the archived changes from the last read show at once
- **AND** the panel reads them again

#### Scenario: Nowhere to read from
- **GIVEN** the Active tab's empty state says why there is nothing to read, such as "This worktree has no openspec folder."
- **WHEN** the person presses "Archived"
- **THEN** the Archived tab shows the same empty state
- **AND** no busy indicator shows

### Requirement: Keeping the Archived tab current
While the Archived tab is selected and the worktree's changes show, the panel SHALL read the archived ones again whenever it reads the active ones again: every 5 seconds and within a second of becoming visible, keeping the rows in place, and on Refresh. When Orca focuses another worktree, it SHALL read that worktree's at once. It SHALL read nothing from the archive while another tab is selected, while the panel is hidden or while the sample changes show.

#### Scenario: A change archived while the panel shows
- **GIVEN** the Archived tab lists the worktree's archived changes, and "tidy-up" is among its active ones
- **WHEN** "tidy-up" is archived into the folder `2026-12-18-tidy-up`, the newest date there, and 5 seconds pass
- **THEN** "tidy-up" shows first among the archived changes
- **AND** the Active tab no longer lists it

#### Scenario: Refresh
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** the person presses Refresh
- **THEN** the panel reads the active and the archived changes again
- **AND** the busy indicator stays in the Refresh button's place until both reads finish

#### Scenario: Another tab selected
- **GIVEN** the worktree's changes show, with the Active or the Specs tab selected
- **WHEN** 5 seconds pass
- **THEN** the panel reads the active changes only

#### Scenario: Another worktree focused
- **GIVEN** the archived changes of the worktree "show-actual-changes" show
- **WHEN** Orca focuses the worktree "main"
- **THEN** the archived changes of "show-actual-changes" no longer show
- **AND** once the read of its archive finishes, the archived changes of "main" show

## REMOVED Requirements

### Requirement: First read of the archived changes
**Reason**: It tied the read to the Archive button, which is gone, and put the busy indicator below the active changes, which no longer show with the archived ones.
**Migration**: See "First read of the archive": selecting the Archived tab now does what turning the button on did.

### Requirement: Keeping the archived changes current
**Reason**: It tied the reads to the Archive button, which is gone.
**Migration**: See "Keeping the Archived tab current". The archived changes are read as often as before, now while the Archived tab is selected.
