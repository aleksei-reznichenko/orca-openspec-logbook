## MODIFIED Requirements

### Requirement: Change dashboard
Between its title row and its artifact strip, a change's page SHALL show a dashboard: a row of cells, each a muted heading over a larger value, then the change's progress row. An active change's cells are "Updated", "Tasks", "Status" and, while it has an unchecked task, "Next"; an archived one's are "Archived", "Tasks" and "Status". Its cells SHALL be equally wide, and a text too long for its cell SHALL end in an ellipsis. Once a reload no longer finds the change, no dashboard SHALL show.

#### Scenario: A change under way
- **GIVEN** an active change last edited three days ago, with 2 of its 11 tasks checked, the first unchecked one being 2.1, and 1 hour 13 minutes of busy time
- **WHEN** its page shows
- **THEN** its dashboard shows "3d ago" under "Updated", "2/11" under "Tasks", "Ongoing" under "Status" and "2.1" under "Next"
- **AND** the progress row under them reads "1h 13m" at the start and "2/11 · 18%" at the end

#### Scenario: An archived change
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` has 15 of its 15 tasks checked, no timing log and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its dashboard shows "Dec 17" under "Archived", "15" under "Tasks" and "Done" under "Status", and nothing more but its progress row
- **AND** the progress row reads "~1d" at the start and "15 · 100%" at the end

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** a change's page shows
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

#### Scenario: A change no longer found
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes
- **THEN** its dashboard no longer shows
