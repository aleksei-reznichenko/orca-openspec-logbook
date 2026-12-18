# Spec Delta

## ADDED Requirements

### Requirement: Change dashboard alignment
A change's dashboard SHALL have a vertical line before each of its cells, the first one included. Its first line SHALL be under the middle of the title row's back button and over the chevrons that start the groups' rows, the text of its first cell SHALL start under the change's name, and its progress row SHALL start at the page's left edge.

#### Scenario: Under the title row
- **GIVEN** the page of an active change with task groups
- **WHEN** it shows
- **THEN** a line comes before each of its dashboard's cells
- **AND** the first line is under the middle of the back button and over the groups' chevrons
- **AND** the first cell's heading and value start under the change's name, and the progress row under them at the left edge

## MODIFIED Requirements

### Requirement: Change dashboard
Between its title row and its artifact strip, a change's page SHALL show a dashboard: a row of cells, each a muted heading over a larger value, then the change's progress row. An active change's cells are "Updated", "Tasks", "Status" and, while it has an unchecked task, "Next"; an archived one's are "Archived", "Tasks" and "Status". Its cells SHALL be equally wide, and a text too long for its cell SHALL end in an ellipsis. Once a reload no longer finds the change, no dashboard SHALL show.

#### Scenario: A change under way
- **GIVEN** an active change last edited three days ago, with 2 of its 11 tasks checked, the first unchecked one being 2.1
- **WHEN** its page shows
- **THEN** its dashboard shows "3d ago" under "Updated", "2/11" under "Tasks", "Ongoing" under "Status" and "2.1" under "Next"
- **AND** the progress row under them reads "18%"

#### Scenario: An archived change
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` has 15 of its 15 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "Dec 17" under "Archived", "15" under "Tasks" and "Done" under "Status", and nothing more but its progress row

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** a change's page shows
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

#### Scenario: A change no longer found
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes
- **THEN** its dashboard no longer shows

### Requirement: Change dashboard's values
"Updated" SHALL say how long ago a file in the change's folder last changed, and "Archived" the change's archive date (see "Archive dates in words"), or "Unknown" without one. "Tasks" SHALL show the task count as the change's row does, or "0" without tasks. "Status" SHALL read "Done" once every task is checked, "No tasks" without tasks and "Ongoing" otherwise, or "Partial" for an archived change. "Next" SHALL show the number of the change's first unchecked task.

#### Scenario: Every task checked
- **GIVEN** an active change with 16 of its 16 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "16" under "Tasks" and "Done" under "Status", with no "Next"

#### Scenario: A change without tasks
- **GIVEN** an active change without tasks
- **WHEN** its page shows
- **THEN** its dashboard shows "0" under "Tasks" and "No tasks" under "Status", with no "Next" and no progress row

#### Scenario: Archived with tasks left
- **GIVEN** an archived change with 2 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "2/3" under "Tasks" and "Partial" under "Status", with no "Next"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** its page shows
- **THEN** its dashboard shows "Unknown" under "Archived"
