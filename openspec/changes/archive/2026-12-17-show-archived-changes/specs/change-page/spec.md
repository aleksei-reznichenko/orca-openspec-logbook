# Spec Delta

## MODIFIED Requirements

### Requirement: A change no longer active
When the page of an active change shows and a reload no longer finds the change among the active ones, the page SHALL stay open, keep its title row and show, in place of the details, a warning titled "No longer active" that reads "This change wasn't found in the last reload. It may have been archived or removed." When a later reload finds the change again, the page SHALL show its details again.

#### Scenario: The change was archived
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes
- **THEN** the page still shows "add-data-worker" in its title row
- **AND** a warning titled "No longer active" takes the place of the details

#### Scenario: The change comes back
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** a reload finishes with "add-data-worker" among the active changes
- **THEN** the warning goes and the change's details show again

#### Scenario: Going back from the warning
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** the person presses the back button
- **THEN** the Changes view shows, without a row for "add-data-worker" among the active changes

## ADDED Requirements

### Requirement: An archived change's page
An archived change's page SHALL show the change's archive date in its title row, muted, before the rest of the name, as the change's row in the Changes view does. A change whose folder has no date SHALL show its name alone. In everything else the page SHALL work as an active change's does.

#### Scenario: The archive date
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`
- **WHEN** its page shows
- **THEN** the title row shows the back button, then "2026-12-17" muted, then "show-actual-changes"

#### Scenario: A long name
- **GIVEN** an archived change whose name is longer than the title row has room for
- **WHEN** its page shows
- **THEN** the name is shortened with an ellipsis
- **AND** the date keeps its full width

#### Scenario: Details on the page
- **GIVEN** an archived change with every task checked
- **WHEN** its page shows
- **THEN** the page shows its artifact strip, its progress row and its task groups, every group collapsed

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`
- **WHEN** the person presses the archived change's name
- **THEN** the page that opens shows the archived change's tasks, not the active one's

### Requirement: A change no longer in the archive
When the page of an archived change shows and a reload no longer finds the change among the archived ones, the page SHALL stay open, keep its title row and show, in place of the details, a warning titled "No longer in the archive" that reads "This change wasn't found in the last reload. It may have been moved or removed." When a later reload finds the change again, the page SHALL show its details again.

#### Scenario: The change was moved
- **GIVEN** the page of the archived change "show-actual-changes" shows
- **WHEN** a reload finishes without it among the archived changes
- **THEN** the page still shows "2026-12-17" and "show-actual-changes" in its title row
- **AND** a warning titled "No longer in the archive" takes the place of the details

#### Scenario: The change comes back
- **GIVEN** the page of the archived change "show-actual-changes" shows the "No longer in the archive" warning
- **WHEN** a reload finishes with it among the archived changes
- **THEN** the warning goes and the change's details show again
