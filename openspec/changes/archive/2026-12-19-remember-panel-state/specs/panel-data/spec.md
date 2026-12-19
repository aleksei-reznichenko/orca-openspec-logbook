# Spec Delta

## MODIFIED Requirements

### Requirement: Following the focused worktree
While the worktree's changes show, when Orca focuses another worktree the panel SHALL show the change's page left open in the newly focused worktree, or its Changes view when none was (see the `change-page` requirement "Remembered change page"), and read the newly focused worktree's changes at once, showing the busy indicator of the first read until that read finishes. A read that started before the focus moved SHALL not replace the newly focused worktree's changes.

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
- **GIVEN** the page of a change in "show-actual-changes" shows, and no page was left open in "main"
- **WHEN** Orca focuses "main"
- **THEN** the page no longer shows, and the Changes view of "main" shows

#### Scenario: Back to a worktree with a page left open
- **GIVEN** the page of a change in "show-actual-changes" showed when Orca focused "main"
- **WHEN** Orca focuses "show-actual-changes" again
- **THEN** the page of that change shows

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show, with a sample change's page open
- **WHEN** Orca focuses another worktree
- **THEN** the page stays open and the sample changes stay as they are

## REMOVED Requirements

### Requirement: Switching closes the change's page
**Reason**: Each set of changes now keeps its own page, as it keeps its own tab, so the data switch no longer closes it.
**Migration**: See the added requirement "Switching keeps each set's page": the page left open for the other changes shows, and the one that showed shows again on switching back.

## ADDED Requirements

### Requirement: Switching keeps each set's page
Pressing the data switch SHALL show the other changes with the change's page left open for them, if any, and the Changes view otherwise. The page that showed before the switch SHALL show again when the person switches back.

#### Scenario: Switching from a page
- **GIVEN** the page of the sample change "add-data-worker" shows, and no page was left open for the worktree's changes
- **WHEN** the person presses the data switch
- **THEN** the page no longer shows, and the Changes view shows the worktree's changes
- **AND** pressing the data switch again shows the page of "add-data-worker"
