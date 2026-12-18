# Spec Delta

## ADDED Requirements

### Requirement: List dashboard of each Active state
On the Active tab, the dashboard SHALL sum up the changes that the tab's state lists, and its third cell SHALL be the state's own: on "Active", "Done", the number of them with every task checked; on "Todo", "Left", the number of their unchecked tasks; and on "Done", "Oldest", which gives the time "Updated" gives, but for the one of them whose files changed least recently.

#### Scenario: Each state's dashboard
- **GIVEN** four active changes: one last edited six days ago, with 2 of its 6 tasks checked; two with every task checked, edited two and four days ago, with 3 and 1 tasks; and one without tasks, edited nine days ago
- **WHEN** the Active tab is on "Todo", "Done" and "Active" in turn
- **THEN** on "Todo" its dashboard shows "6d ago" under "Updated", "1" under "Changes", "4" under "Left" and "2/6" under "Tasks"
- **AND** on "Done" it shows "2d ago" under "Updated", "2" under "Changes", "4d ago" under "Oldest" and "4" under "Tasks"
- **AND** on "Active" it shows "2d ago" under "Updated", "4" under "Changes", "2" under "Done" and "6/10" under "Tasks"

#### Scenario: A state with nothing listed
- **GIVEN** active changes, none with every task checked
- **WHEN** the Active tab is on "Done"
- **THEN** its dashboard shows "–" under "Updated" and "Oldest", and "0" under "Changes" and "Tasks"

### Requirement: List dashboard alignment
A list dashboard SHALL have a vertical line before each of its cells, the first one included. Its first line SHALL be over the middle of the chevrons that start the list's rows, and the text of its first cell SHALL start where the rows' names start.

#### Scenario: Over the rows
- **GIVEN** the Active or the Archived tab lists changes
- **WHEN** it is shown
- **THEN** a line comes before each of the dashboard's cells
- **AND** the first line is over the middle of the rows' chevrons
- **AND** the first cell's heading and value start where the changes' names start

## MODIFIED Requirements

### Requirement: List dashboard
Between the tabs and the list, the Active and Archived tabs SHALL show a dashboard that sums up the list: a row of cells, each a muted heading over a larger value, with no progress row under them. The Active tab's cells are "Updated", "Changes", a cell of its state's own and "Tasks"; the Archived tab's are "Last archived", "Changes" and "Tasks". Every cell SHALL be as wide as the others, whatever its text, and a heading or value too long for its cell SHALL end in an ellipsis.

#### Scenario: The active changes' dashboard
- **GIVEN** three active changes, one of them with every task checked, the last of them edited two days ago, and 5 of their 9 tasks checked
- **WHEN** the Active tab is shown on "Active"
- **THEN** its dashboard shows "2d ago" under "Updated", "3" under "Changes", "1" under "Done" and "5/9" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: The archived changes' dashboard
- **GIVEN** four archived changes, the newest archived on December 17 of the current year, with 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "Dec 17" under "Last archived", "4" under "Changes" and "6/8" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: An empty list
- **GIVEN** a worktree with no active change
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "–" under "Updated", and "0" under "Changes", "Done" and "Tasks"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** the Active tab is shown
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

### Requirement: List dashboard's values
"Updated" SHALL say how long ago a file of any listed active change last changed, and "Last archived" the newest archive date, written as on a change's page, or "Unknown" when no archived change has one. "Changes" SHALL count the changes the tab lists, and on the Archived tab the older ones left out of the list too. "Done" SHALL count the listed changes with every task checked. "Tasks" SHALL count the listed changes' tasks, as `<checked>/<total>`, or only `<total>` once every task is checked.

#### Scenario: Every task checked
- **GIVEN** archived changes with 92 of their 92 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "92" under "Tasks"

#### Scenario: A change without tasks
- **GIVEN** two active changes, one with every task checked and one without tasks
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "2" under "Changes" and "1" under "Done"

#### Scenario: Older changes left out
- **GIVEN** a worktree with 112 archived changes, of which the list shows 100
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "112" under "Changes"
- **AND** "Tasks" counts the tasks of the 100 listed ones

#### Scenario: No archive date
- **GIVEN** a worktree whose only archived change is in the folder `old-experiment`
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "Unknown" under "Last archived"
