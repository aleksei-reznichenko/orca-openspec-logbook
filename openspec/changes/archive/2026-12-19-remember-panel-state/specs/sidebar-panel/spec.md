# Spec Delta

## MODIFIED Requirements

### Requirement: Remembered tab
The panel SHALL open on the Active tab until the person first presses another one. From then on it SHALL open on the tab the person chose last, across panel reloads and Orca restarts. The choice SHALL be kept separately for the sample changes and for each worktree: the panel SHALL show the tab chosen last for the changes that show, and the Active tab for changes the person never chose a tab for.

#### Scenario: First show
- **GIVEN** the person has never pressed a tab
- **WHEN** the panel is shown
- **THEN** the Active tab is selected

#### Scenario: After a restart
- **GIVEN** the person left the Archived tab selected
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Archived tab is selected

#### Scenario: Switching the data
- **GIVEN** the Archived tab lists the archived sample changes, and the person never chose a tab for the worktree's changes
- **WHEN** the person switches to the worktree's changes
- **THEN** the Active tab is selected
- **AND** switching back to the sample changes selects the Archived tab again

#### Scenario: Another worktree focused
- **GIVEN** the person left the Archived tab selected in "main" and the Specs tab in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Specs tab is selected
- **AND** when Orca focuses "main" again, the Archived tab is selected and its archived changes are read at once

#### Scenario: A worktree with no choice yet
- **GIVEN** the person left the Archived tab selected in "main", and never chose a tab in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Active tab is selected
