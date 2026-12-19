## MODIFIED Requirements

### Requirement: Change dashboard
Between its title row and its artifact strip, a change's page SHALL show a dashboard: a row of cells, each a muted heading over a larger value, then the change's progress row. An active change's cells are "Spent", "Tasks" and, while it has an unchecked task, "Next"; an archived one's are "Spent", "Archived" and "Tasks". Its cells SHALL be equally wide, and a text too long for its cell SHALL end in an ellipsis. Once a reload no longer finds the change, no dashboard SHALL show.

#### Scenario: A change under way
- **GIVEN** an active change with 2 of its 11 tasks checked, the first unchecked one being 2.1, and 1 hour 13 minutes of busy time
- **WHEN** its page shows
- **THEN** its dashboard shows "1h 13m" under "Spent", "2/11" under "Tasks" and "2.1" under "Next"
- **AND** the progress row under them reads "Spent 1h 13m" at the start and "2/11 · 18%" at the end

#### Scenario: An archived change
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` has 15 of its 15 tasks checked, no timing log and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its dashboard shows "~1d" under "Spent", "Dec 17" under "Archived" and "15" under "Tasks", and nothing more but its progress row
- **AND** the progress row reads "Dec 17 · Spent ~1d" at the start and "15 · 100%" at the end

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
"Spent" SHALL show the change's time, written as in "Change time", or "–" without one. "Archived" SHALL show the change's archive date (see "Archive dates in words"), or "Unknown" without one. "Tasks" SHALL show the task count as `<checked>/<total>`, or only `<total>` once every task is checked, or "0" without tasks, in colors as "Tasks on a change's page" says. "Next" SHALL show the number of the change's first unchecked task.

#### Scenario: Every task checked
- **GIVEN** an active change with 16 of its 16 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "16" under "Tasks", with no "Next"

#### Scenario: A change without tasks
- **GIVEN** an active change without tasks
- **WHEN** its page shows
- **THEN** its dashboard shows "0" under "Tasks", with no "Next" and no progress row

#### Scenario: Archived with tasks left
- **GIVEN** an archived change with 2 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "2/3" under "Tasks" in the warning color, with no "Next"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** its page shows
- **THEN** its dashboard shows "Unknown" under "Archived"

#### Scenario: No time
- **GIVEN** an active change with no timing log and no creation date
- **WHEN** its page shows
- **THEN** its dashboard shows "–" under "Spent"

## ADDED Requirements

### Requirement: Tasks on a change's page
A change dashboard's "Tasks" SHALL show in the warning color while some but not all of the change's tasks are checked, and in the default color once every one is. While none is checked, an active change's "Tasks" SHALL show only the total, muted; an archived change's SHALL show `0/<total>` in the warning color.

#### Scenario: An active change under way
- **GIVEN** an active change with 4 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "4/11" under "Tasks" in the warning color

#### Scenario: An active change not started
- **GIVEN** an active change with 0 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "11" under "Tasks", muted

#### Scenario: An archived change not started
- **GIVEN** an archived change with 0 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "0/3" under "Tasks" in the warning color

### Requirement: Times button in a change's Spent cell
While any of a change's tasks has a busy time (see "A task's busy time"), an info button SHALL follow the "Spent" heading of its page's dashboard, and work as the one in a list's "Spent" cell does (see "Times button in a list's Spent cell"): both SHALL show and hide the same times, everywhere. While the times show, the page's group and task rows SHALL show their busy times as the list's do (see "Times at the end of rows").

#### Scenario: Showing the times on a page
- **GIVEN** the page of an active change whose group "1. Work" has tasks with 3 minutes 5 seconds of busy time added up, with 2 of its 3 tasks checked, and no times show
- **WHEN** the person presses the button labeled "Show times" after "Spent"
- **THEN** the group's row ends with "3m 05s · 2/3"
- **AND** the button's accessible name reads "Hide times"

#### Scenario: The same choice as the list's
- **GIVEN** the person showed the times on a change's page
- **WHEN** the person goes back to the Archived tab
- **THEN** its "Spent" cell's button reads "Hide times" and the times show at the end of its rows

#### Scenario: No task times
- **GIVEN** a change with a busy time but no task ticked in its timing log
- **WHEN** its page shows
- **THEN** no button follows "Spent"
