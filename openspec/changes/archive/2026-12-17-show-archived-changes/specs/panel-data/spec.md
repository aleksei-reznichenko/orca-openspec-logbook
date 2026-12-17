# Spec Delta

## MODIFIED Requirements

### Requirement: Reading the worktree's changes
While the worktree's changes show, the Changes view SHALL list one active change per folder in the focused worktree's `openspec/changes` folder, leaving out `archive`, each named after its folder. A change's task counts, groups and tasks SHALL come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema.

#### Scenario: Active changes only
- **GIVEN** the focused worktree's `openspec/changes` folder holds the folders `add-data-worker`, `update-readme` and `archive`
- **AND** the Archive button is off
- **WHEN** the worktree's changes show
- **THEN** the Changes view lists "add-data-worker" and "update-readme"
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
- **THEN** the specs entry is enabled, as a ready artifact's is
- **AND** the tasks entry is disabled, as a blocked artifact's is

#### Scenario: Specs skipped
- **GIVEN** a change whose `.openspec.yaml` sets `skip_specs: true`, with `proposal.md` and `design.md` and no spec files
- **WHEN** the person shows the change's details
- **THEN** the specs entry is disabled, as a skipped artifact's is
- **AND** the tasks entry is enabled, since a skipped artifact blocks nothing

#### Scenario: A change without a task list
- **GIVEN** a change folder that holds only `proposal.md`
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: Order of the worktree's changes
The worktree's active changes SHALL be listed newest first, by the last time a file in the change's folder changed, as `openspec list` sorts them.

#### Scenario: A change edited last
- **GIVEN** the worktree's changes "add-data-worker" and "update-readme" are listed in that order
- **WHEN** a file in the folder of "update-readme" changes and the changes are read again
- **THEN** "update-readme" comes first

## ADDED Requirements

### Requirement: Reading the archived changes
While the worktree's changes show with the Archive button on, the panel SHALL list one archived change per folder in the focused worktree's `openspec/changes/archive` folder, leaving out folders whose names start with a dot, as `openspec list --archived` does. An archived change's task counts, groups, tasks and artifacts SHALL come from its files, as an active change's do.

#### Scenario: One per folder
- **GIVEN** the focused worktree's `openspec/changes/archive` folder holds the folders `2026-12-14-add-openspec-panel`, `2026-12-15-add-change-list` and `.drafts`, and the file `.gitkeep`
- **WHEN** the archived changes show
- **THEN** the list shows two archived changes, "add-openspec-panel" and "add-change-list"

#### Scenario: Counts and details
- **GIVEN** an archived change whose folder holds `proposal.md`, `design.md`, a spec file and a `tasks.md` with 15 of its 15 tasks checked
- **WHEN** the person shows its details
- **THEN** its row shows "15"
- **AND** its details show its artifacts, its groups and, under an open group, its tasks

#### Scenario: A linked archive
- **GIVEN** the focused worktree's `openspec/changes/archive` is a symbolic link to a folder elsewhere
- **WHEN** the archived changes show
- **THEN** the list shows no change from that folder

### Requirement: Order of archived changes
Archived changes SHALL be listed newest first by the date at the start of their folders' names, and by name where the dates are the same. Those without such a date SHALL come last, by name. The times of the files in them SHALL not matter, since a fresh checkout gives every file the same one.

#### Scenario: Newest first
- **GIVEN** the archived changes `2026-12-14-add-openspec-panel`, `2026-12-17-show-actual-changes` and `2026-12-15-add-change-list`
- **WHEN** the archived changes show
- **THEN** they show in the order "show-actual-changes", "add-change-list", "add-openspec-panel"

#### Scenario: The same date
- **GIVEN** the archived changes `2026-12-16-refine-changes-view` and `2026-12-16-add-progress-lines`
- **WHEN** the archived changes show
- **THEN** "add-progress-lines" comes before "refine-changes-view"

#### Scenario: No date
- **GIVEN** the archived changes `old-experiment` and `2026-12-14-add-openspec-panel`
- **WHEN** the archived changes show
- **THEN** "old-experiment" comes last

#### Scenario: A file edited later
- **GIVEN** the archived changes "show-actual-changes" and "add-change-list" are listed in that order
- **WHEN** a file in the folder of "add-change-list" changes and the archived changes are read again
- **THEN** their order stays the same

### Requirement: Keeping the archived changes current
While the Archive button is on, the panel SHALL read the archived changes again whenever it reads the active ones again: every 5 seconds and within a second of becoming visible, keeping the rows in place, and on Refresh. When Orca focuses another worktree, it SHALL read that worktree's at once. It SHALL read nothing from the archive while the Archive button is off, while the panel is hidden or while the sample changes show.

#### Scenario: A change archived while the panel shows
- **GIVEN** the worktree's active and archived changes show, with "tidy-up" among the active ones
- **WHEN** "tidy-up" is archived into the folder `2026-12-18-tidy-up`, the newest date there, and 5 seconds pass
- **THEN** "tidy-up" shows first among the archived changes
- **AND** it no longer shows among the active ones

#### Scenario: Refresh
- **GIVEN** the worktree's archived changes show
- **WHEN** the person presses Refresh
- **THEN** the panel reads the active and the archived changes again
- **AND** the busy indicator stays in the Refresh button's place until both reads finish

#### Scenario: Archive button off
- **GIVEN** the worktree's changes show with the Archive button off
- **WHEN** 5 seconds pass
- **THEN** the panel reads the active changes only

#### Scenario: Another worktree focused
- **GIVEN** the archived changes of the worktree "show-actual-changes" show
- **WHEN** Orca focuses the worktree "main"
- **THEN** the archived changes of "show-actual-changes" no longer show
- **AND** once the reads finish, the archived changes of "main" show below its active ones

### Requirement: First read of the archived changes
When the person presses the Archive button while the worktree's changes show, or the panel opens on them with the button on, the panel SHALL read the archived changes at once. Until the first read for the focused worktree finishes, a busy indicator labeled "Reading archived changes" SHALL show in their place, below the active changes. The active changes SHALL show without waiting for that read.

#### Scenario: Pressing the Archive button
- **GIVEN** the worktree's active changes show, and its archive has not been read yet
- **WHEN** the person presses "Archive"
- **THEN** a busy indicator labeled "Reading archived changes" shows below the active changes until the read finishes
- **AND** the active changes stay as they are

#### Scenario: No active change
- **GIVEN** the Changes view shows its empty state for a worktree with no active change
- **WHEN** the person presses "Archive"
- **THEN** the busy indicator takes the empty state's place until the read finishes

#### Scenario: Opening with the button on
- **GIVEN** the person left the worktree's changes showing with the Archive button on
- **WHEN** the panel opens, and the read of the active changes finishes before the read of the archived ones
- **THEN** the active changes show, with the busy indicator below them

#### Scenario: Pressing it again
- **GIVEN** the person showed the worktree's archived changes and hid them again
- **WHEN** the person presses "Archive"
- **THEN** the archived changes from the last read show at once
- **AND** the panel reads them again

#### Scenario: Nowhere to read from
- **GIVEN** the Changes view's empty state says why there is nothing to read, such as "This worktree has no openspec folder."
- **WHEN** the person presses "Archive"
- **THEN** that empty state stays as it is
- **AND** no busy indicator shows

### Requirement: Archive read failures
When a read of the archived changes fails, a warning titled "Couldn't read archived changes" that gives the reason SHALL show below the active changes, above the archived changes from the last read that worked, if any. The warning SHALL go once a read works again. A failed read of the active or of the archived changes SHALL leave the others as they are.

#### Scenario: A failed read
- **GIVEN** the worktree's active and archived changes show
- **WHEN** a read of the archived changes fails
- **THEN** a warning titled "Couldn't read archived changes" shows below the active changes, with the reason
- **AND** the archived changes still show, below the warning
- **AND** the active changes stay as they are

#### Scenario: A failed first read
- **GIVEN** the busy indicator "Reading archived changes" shows below the active changes
- **WHEN** that read fails
- **THEN** the warning takes the busy indicator's place

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read archived changes" warning shows
- **WHEN** the next read of the archived changes works
- **THEN** the warning goes

#### Scenario: Active changes that can't be read
- **GIVEN** the worktree's active and archived changes show
- **WHEN** a read of the active changes fails
- **THEN** the "Couldn't read changes" warning shows above the list
- **AND** the archived changes still show

### Requirement: Archived sample changes
While the sample changes show, the Archive button SHALL add archived sample changes below the active ones, in the same form as a worktree's archived changes. Nothing SHALL be read from the worktree for them.

#### Scenario: Showing them
- **GIVEN** the sample changes show with the Archive button off
- **WHEN** the person presses "Archive"
- **THEN** archived sample changes show below the active ones, each with its archive date
- **AND** the panel reads nothing from the worktree

#### Scenario: Switching to the worktree's changes
- **GIVEN** the archived sample changes show
- **WHEN** the person switches to the worktree's changes
- **THEN** no archived sample change shows
