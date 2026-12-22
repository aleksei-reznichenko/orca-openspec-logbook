# Spec Delta

## MODIFIED Requirements

### Requirement: Change page header
While a change's page shows, the panel's header SHALL show the change's title row (see "Change page title row") in place of the one above the tabs. The header's buttons SHALL stay as they are, at the end of the title's line. Once the page closes, the header SHALL show the title row above the tabs again.

#### Scenario: Header on a change's page
- **GIVEN** the page for "add-data-worker" shows, opened from the changes of the worktree "main"
- **WHEN** the person looks at the header
- **THEN** it shows the title row of "add-data-worker", and not "main"
- **AND** the Refresh button is still at the end of the header

#### Scenario: Leaving the page
- **GIVEN** the page for "add-data-worker" shows, opened from the changes of the worktree "main"
- **WHEN** the person presses the back button
- **THEN** the header reads "main", then a "Workspace" badge

### Requirement: Change page title row
A change's page SHALL show a title row at the start of the header: a back button, then the change's name, in larger text than the names in the list, then a badge naming the change's kind, "Active" or "Archived". The name SHALL start right after the back button, where an active change's name starts in its row in the Changes view, and SHALL be shortened with an ellipsis when it is too long, on one line with the badge, which stays in view right after it. The row SHALL show no task count.

#### Scenario: Title row contents
- **GIVEN** the page for "add-data-worker", which has artifacts and 2 of its 11 tasks checked
- **WHEN** the page shows
- **THEN** the header shows a back button, then "add-data-worker", then an "Active" badge, and under them the change's facts (see "Facts under a change's name")
- **AND** the row shows no "2/11" count

#### Scenario: An archived change's badge
- **GIVEN** the page of the archived change "2026-12-17-tidy-up"
- **WHEN** the page shows
- **THEN** the title row shows "tidy-up", then an "Archived" badge

#### Scenario: Name lined up with the list
- **GIVEN** the Changes view lists "add-data-worker"
- **WHEN** the person opens its page
- **THEN** the name in the title row starts as far from the panel's left edge as the name in its row did in the list

#### Scenario: A long name
- **GIVEN** a change whose name is longer than the title row has room for
- **WHEN** its page shows
- **THEN** the name is shortened with an ellipsis on a single line
- **AND** the badge shows in full right after it
- **AND** the Refresh button shows in full at the end of the same line

#### Scenario: A change without artifacts
- **GIVEN** a change without artifacts, whose title row ends with the groups button (see "Expanding the change's groups")
- **WHEN** its page shows
- **THEN** the groups button comes right before the header's buttons, on the name's line

### Requirement: Fixed title row and artifacts
A change's page SHALL keep the header, with the change's title row, and, under it, the change's dashboard and artifact strip at the top of the panel, while the content below them scrolls.

#### Scenario: Scrolling a long page
- **GIVEN** a change's page whose content is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header with its title row, the dashboard and the artifact strip stay visible at the top of the panel
- **AND** only the content below the artifact strip moves
