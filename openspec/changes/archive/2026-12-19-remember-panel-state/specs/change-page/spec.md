# Spec Delta

## ADDED Requirements

### Requirement: Remembered change page
A change's page SHALL be remembered separately for the sample changes and for each worktree: the panel SHALL show the page left open for the changes that show, and the Changes view for changes whose page was closed or never opened. The page SHALL show again when the panel is shown again, after Orca restarts, when Orca focuses that worktree again, and when the person switches back to those changes. Going back SHALL close it, and the panel SHALL then not reopen it.

#### Scenario: Shown again
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** the panel is hidden and shown again
- **THEN** the page for "add-data-worker" shows
- **AND** pressing the back button shows the Changes view with the tab the page was opened from selected

#### Scenario: After a restart
- **GIVEN** the page of an archived change of the focused worktree shows
- **WHEN** Orca restarts with the same worktree focused, and the panel is shown
- **THEN** that archived change's page shows

#### Scenario: Another worktree focused at the restart
- **GIVEN** the page of a change of the worktree "main" shows
- **WHEN** Orca restarts with "show-actual-changes" focused, and the panel is shown
- **THEN** the Changes view shows the changes of "show-actual-changes"
- **AND** no change's page shows
- **AND** when Orca then focuses "main", the page of its change shows

#### Scenario: Closed before the panel was hidden
- **GIVEN** the person opened the page for "add-data-worker" and went back
- **WHEN** the panel is hidden and shown again
- **THEN** the Changes view shows

#### Scenario: Moving between worktrees
- **GIVEN** the page of a change of "main" shows, and no page was left open in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Changes view shows the changes of "show-actual-changes"
- **AND** when Orca focuses "main" again, the page of that change shows again

### Requirement: A reopened page waits for its first read
While the panel reopens a change's page of a worktree and the first read of that worktree's changes since the panel showed hasn't finished, the page SHALL show its title row and a busy indicator labeled "Reading changes" in place of its details, and not the "No longer active" or "No longer in the archive" warning. Once the read finishes, the page SHALL show the change's details, or the warning if the read doesn't find it.

#### Scenario: The first read finishes
- **GIVEN** the panel reopens the page for "add-data-worker" of the focused worktree
- **WHEN** the first read of the worktree's changes is still running
- **THEN** the page shows "add-data-worker" in its title row and a busy indicator labeled "Reading changes"
- **AND** once the read finishes with "add-data-worker" among the active changes, its dashboard and details show

#### Scenario: The change is gone
- **GIVEN** the panel reopens the page for "add-data-worker" of the focused worktree, which has since been archived
- **WHEN** the first read of the worktree's changes finishes
- **THEN** the page shows the "No longer active" warning in place of the details
