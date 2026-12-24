# Spec Delta

## ADDED Requirements

### Requirement: Reading the archive for an open page's change
When a reload doesn't find the change of an active change's open page among the active ones, the panel SHALL then read the archive once, whichever tab is selected, to look for the change (see change-page's "Following a change into the archive"). No reload SHALL start while the panel is hidden or while the sample changes show.

#### Scenario: The change is missing
- **GIVEN** the page of the active change "tidy-up" shows, opened from the Active tab
- **WHEN** a reload finishes without "tidy-up" among the active changes
- **THEN** the panel reads the archive once

#### Scenario: The change is there
- **GIVEN** the page of the active change "tidy-up" shows, opened from the Active tab
- **WHEN** a reload finishes with "tidy-up" among the active changes
- **THEN** the panel reads nothing from the archive

#### Scenario: A hidden panel
- **GIVEN** the page of an active change shows, and the panel is hidden
- **WHEN** the change is archived and 5 seconds pass
- **THEN** the panel reads neither the active changes nor the archive

## MODIFIED Requirements

### Requirement: Keeping the Archived tab current
While the worktree's changes show, and the Archived tab is selected or an archived change's page shows, the panel SHALL read the archived ones again whenever it reads the active ones again: every 5 seconds and within a second of becoming visible, keeping the rows in place, and on Refresh. When Orca focuses another worktree, it SHALL read that worktree's at once. Otherwise it SHALL read the archive only to look for an open page's change (see "Reading the archive for an open page's change").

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
- **GIVEN** the worktree's changes show, with the Active or the Specs tab selected and no change's page open
- **WHEN** 5 seconds pass
- **THEN** the panel reads the active changes only

#### Scenario: An archived change's page over the Active tab
- **GIVEN** the Active tab is selected, and the page opened from it followed its change into the archive
- **WHEN** a task of that change is checked in its `tasks.md` and 5 seconds pass
- **THEN** the page counts that task as checked
- **AND** once the person goes back, the panel reads the active changes only

#### Scenario: Another worktree focused
- **GIVEN** the archived changes of the worktree "show-actual-changes" show
- **WHEN** Orca focuses the worktree "main"
- **THEN** the archived changes of "show-actual-changes" no longer show
- **AND** once the read of its archive finishes, the archived changes of "main" show
