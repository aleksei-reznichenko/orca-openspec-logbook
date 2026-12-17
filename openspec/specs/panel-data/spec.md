# panel-data Specification

## Purpose
Where the panel's data comes from: the sample changes it opens on, or the active changes in the `openspec` folder of the worktree focused in Orca, read by the plugin and kept current while the panel is visible.

## Requirements

### Requirement: Data switch
The panel's header SHALL show an icon-only data switch right before the Refresh button. Pressing it SHALL switch the Changes view between the sample changes and the focused worktree's changes. The switch SHALL be filled while the worktree's changes show. Its tooltip and accessible name SHALL read "Show this worktree's changes" while the sample changes show and "Show sample changes" while the worktree's changes show.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show
- **WHEN** the person presses the data switch
- **THEN** the Changes view shows the focused worktree's changes
- **AND** the data switch is filled

#### Scenario: Switching back
- **GIVEN** the worktree's changes show
- **WHEN** the person presses the data switch
- **THEN** the Changes view lists the sample changes
- **AND** the data switch is no longer filled

#### Scenario: The switch's name
- **GIVEN** the sample changes show
- **WHEN** the person points at or focuses the data switch
- **THEN** its tooltip and accessible name read "Show this worktree's changes"

#### Scenario: Next to Refresh
- **WHEN** the header is shown
- **THEN** the data switch comes directly before the Refresh button, or before the busy indicator that takes the button's place during a reload

### Requirement: Remembered data choice
The panel SHALL show the sample changes until the person first presses the data switch. From then on it SHALL open on whichever changes the person chose last, across panel reloads and Orca restarts.

#### Scenario: First show
- **GIVEN** the person has never pressed the data switch
- **WHEN** the panel is shown
- **THEN** the Changes view lists the sample changes

#### Scenario: After a restart
- **GIVEN** the person switched to the worktree's changes
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Changes view shows the worktree's changes

#### Scenario: Back to the sample changes
- **GIVEN** the person switched to the worktree's changes and then back to the sample changes
- **WHEN** the panel reloads
- **THEN** the Changes view lists the sample changes

### Requirement: Marking the sample changes
While the sample changes show and no change's page is open, the header SHALL read "OpenSpec · Sample", with " · Sample" muted, and a title row under the header SHALL read "Sample changes" in place of the focused worktree's name. Neither SHALL show while the worktree's changes show.

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show
- **WHEN** the person looks at the top of the panel
- **THEN** the header reads "OpenSpec · Sample", with " · Sample" muted
- **AND** the row under the header reads "Sample changes", above the views row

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
While the worktree's changes show, the Changes view SHALL list one change per folder in the focused worktree's `openspec/changes` folder, leaving out `archive`, each named after its folder. A change's task counts, groups and tasks SHALL come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema.

#### Scenario: Active changes only
- **GIVEN** the focused worktree's `openspec/changes` folder holds the folders `add-data-worker`, `update-readme` and `archive`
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

### Requirement: Symbolic links
A symbolic link inside the `openspec` folder SHALL count as absent, wherever it points, even where `openspec list` and `openspec status` would follow it.

#### Scenario: A linked task list
- **GIVEN** a change folder whose `tasks.md` is a symbolic link to a task list elsewhere
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: Order of the worktree's changes
The worktree's changes SHALL be listed newest first, by the last time a file in the change's folder changed, as `openspec list` sorts them.

#### Scenario: A change edited last
- **GIVEN** the worktree's changes "add-data-worker" and "update-readme" are listed in that order
- **WHEN** a file in the folder of "update-readme" changes and the changes are read again
- **THEN** "update-readme" comes first

### Requirement: Changes on other schemas
A change whose `.openspec.yaml` names a schema other than spec-driven SHALL be listed with its tasks and without artifacts, since the panel only knows the spec-driven schema's artifacts.

#### Scenario: A change on another schema
- **GIVEN** a change whose `.openspec.yaml` reads `schema: research-first`, with 1 of its 3 tasks checked
- **WHEN** the worktree's changes show
- **THEN** its row shows "1/3"
- **AND** its details show no artifact strip

### Requirement: First read
When the person switches to the worktree's changes, or the panel opens on them, the panel SHALL read them at once. Until that read finishes, the Changes view SHALL show a busy indicator labeled "Reading changes" in place of its content.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show
- **WHEN** the person presses the data switch
- **THEN** the panel reads the focused worktree's changes at once
- **AND** the Changes view shows a busy indicator labeled "Reading changes" until the read finishes
- **AND** no empty state shows while it reads

#### Scenario: Opening on the worktree's changes
- **GIVEN** the person chose the worktree's changes
- **WHEN** the panel opens
- **THEN** the Changes view shows a busy indicator labeled "Reading changes" until the first read finishes

### Requirement: Keeping the worktree's changes current
While the worktree's changes show and the panel is visible, the panel SHALL read them again every 5 seconds, keeping the list in place and showing no busy indicator. It SHALL also read them within a second of the panel becoming visible. It SHALL not read them while the panel is hidden or while the sample changes show.

#### Scenario: A task checked while the panel shows
- **GIVEN** the worktree's changes show, with "add-data-worker" at "2/11"
- **WHEN** an agent checks one of its tasks in `tasks.md` and 5 seconds pass
- **THEN** its row reads "3/11"
- **AND** neither the Refresh button nor the list was replaced by a busy indicator meanwhile

#### Scenario: A hidden panel
- **GIVEN** the worktree's changes show and the panel is hidden
- **WHEN** 5 seconds pass
- **THEN** the panel reads nothing

#### Scenario: Shown again
- **GIVEN** the worktree's changes show and the panel is hidden
- **WHEN** the panel becomes visible
- **THEN** the panel reads the worktree's changes within a second

#### Scenario: Sample changes
- **GIVEN** the sample changes show
- **WHEN** 5 seconds pass
- **THEN** the panel reads nothing from the worktree

### Requirement: Following the focused worktree
While the worktree's changes show, when Orca focuses another worktree the panel SHALL close an open change's page and read the newly focused worktree's changes at once, showing the busy indicator of the first read until that read finishes. A read that started before the focus moved SHALL not replace the newly focused worktree's changes.

#### Scenario: Another worktree focused
- **GIVEN** the changes of the worktree "show-actual-changes" show
- **WHEN** Orca focuses the worktree "main"
- **THEN** the Changes view shows a busy indicator labeled "Reading changes"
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
When a read of the worktree's changes fails, the Changes view SHALL show a warning titled "Couldn't read changes" that gives the reason, above the changes from the last read that worked, if any. The warning SHALL go once a read works again.

#### Scenario: A failed read
- **GIVEN** the worktree's changes show, listing "add-data-worker"
- **WHEN** a read fails
- **THEN** a warning titled "Couldn't read changes" shows above the list, with the reason
- **AND** "add-data-worker" still shows

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read changes" warning shows
- **WHEN** the next read works
- **THEN** the warning goes

### Requirement: Switching closes the change's page
Pressing the data switch while a change's page shows SHALL close the page and show the Changes view with the other changes.

#### Scenario: Switching from a page
- **GIVEN** the page of the sample change "add-data-worker" shows
- **WHEN** the person presses the data switch
- **THEN** the page closes
- **AND** the Changes view shows the worktree's changes
