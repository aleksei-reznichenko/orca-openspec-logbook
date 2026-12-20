## MODIFIED Requirements

### Requirement: Change dashboard
Between its title row and its artifact strip, a change's page SHALL show a dashboard: a row of cells, each a muted heading over a larger value, then the change's progress row, as in the list. An active change's cells are "Spent", "Tasks" and, while it has an unchecked task, "Next"; an archived one's are "Spent", "Archived" and "Tasks". Its cells SHALL be equally wide, and a text too long for its cell SHALL end in an ellipsis. Once a reload no longer finds the change, no dashboard SHALL show.

#### Scenario: A change under way
- **GIVEN** an active change with 2 of its 11 tasks checked, the first unchecked one being 2.1, and 1 hour 13 minutes of busy time costing $12.35, and rows show nothing at their end
- **WHEN** its page shows
- **THEN** its dashboard shows "1h 13m" and "$12" under "Spent", "2/11" and "+9" under "Tasks" and "2.1" under "Next"
- **AND** the progress row under them reads "1h 13m · $12" at the start and "2/11 · 18%" at the end

#### Scenario: An archived change
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` has 15 of its 15 tasks checked, no timing log and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its dashboard shows "~1d" under "Spent", "Dec 17" under "Archived" and "15" under "Tasks", and nothing more but its progress row
- **AND** the progress row reads "~1d" at the start, "Dec 17" in the middle and "15 · 100%" at the end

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
"Spent" SHALL show the change's time, written as in "Change time", or "–" without one, and its cost, as change-list's "Spent cell by what rows show" says. "Archived" SHALL show the change's archive date (see "Archive dates in words"), or "Unknown" without one. "Tasks" SHALL count the change's checked tasks of all of them, as change-list's "Dashboard counts" says, or show "0" without tasks. "Next" SHALL show the number of the change's first unchecked task.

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
- **THEN** its dashboard shows "2/3" under "Tasks" in the warning color and "+1" in the danger color, with no "Next"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** its page shows
- **THEN** its dashboard shows "Unknown" under "Archived"

#### Scenario: No time
- **GIVEN** an active change with no timing log and no creation date
- **WHEN** its page shows
- **THEN** its dashboard shows "–" under "Spent"

### Requirement: Tasks on a change's page
A change dashboard's "Tasks" SHALL show `<checked>/<total>` in the warning color, with "+" and the number of unchecked tasks at the cell's right end in the danger color, while any of the change's tasks is unchecked, even before one is checked, and only the total, in the default color, once every one is.

#### Scenario: An active change under way
- **GIVEN** an active change with 4 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "4/11" under "Tasks" in the warning color, and "+7" in the danger color

#### Scenario: An active change not started
- **GIVEN** an active change with 0 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "0/11" under "Tasks" in the warning color, and "+11" in the danger color

#### Scenario: An archived change not started
- **GIVEN** an archived change with 0 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "0/3" under "Tasks" in the warning color, and "+3" in the danger color

### Requirement: Times button in a change's Spent cell
While any of a change's tasks has a busy time (see "A task's busy time"), an info button SHALL follow the "Spent" heading of its page's dashboard, and work as the one in a list's "Spent" cell does (see "Times button in a list's Spent cell"): both SHALL step the same choice of what rows show at their end, everywhere. While rows show times or costs, the page's group and task rows SHALL show them as the list's do (see "Times at the end of rows" and "Costs at the end of rows").

#### Scenario: Showing the times on a page
- **GIVEN** the page of an active change whose group "1. Work" has tasks with 3 minutes 5 seconds of busy time added up, with 2 of its 3 tasks checked, and rows show nothing at their end
- **WHEN** the person presses the button labeled "Show times" after "Spent"
- **THEN** the group's row ends with "3m 05s · 2/3"
- **AND** the button's accessible name reads "Show costs"

#### Scenario: The same choice as the list's
- **GIVEN** the person showed the times on a change's page
- **WHEN** the person goes back to the Archived tab
- **THEN** its first cell reads "Busy", its button reads "Show costs", and the times show at the end of its rows

#### Scenario: No task times
- **GIVEN** a change with a busy time but no task ticked in its timing log
- **WHEN** its page shows
- **THEN** no button follows "Spent"

### Requirement: Archive time on a change's page
Where an archived change has an archive time (see the `panel-data` spec), the middle of its page's progress row SHALL follow the archive date with a comma and that time's hours and minutes, on a 24-hour clock in local time. Where the time falls on another day, the folder's date, an arrow, then the time's own day and the time SHALL show. A folder without a date SHALL show the time's day and the time alone. The "Archived" cell SHALL still show the folder's date alone.

#### Scenario: The same day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-show-spent-times` archived at 13:57 local time on Dec 19, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row reads "1h 13m" at the start and "Dec 19, 13:57" in the middle
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Another day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-tidy-up` archived at 00:03 local time on Dec 20, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row shows "Dec 19 → Dec 20, 00:03" in the middle
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Across a year
- **GIVEN** the year is 2027, and an archived change in the folder `2026-12-31-tidy-up` archived at 00:03 local time on Jan 1, 2027, with its one task checked
- **WHEN** its page shows
- **THEN** its progress row shows "Dec 31, 2026 → Jan 1, 00:03" in the middle

#### Scenario: A folder without a date
- **GIVEN** the year is 2026, and an archived change in the folder `old-experiment` archived at 16:40 local time on Dec 12, with 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row reads "13m" at the start and "Dec 12, 16:40" in the middle
- **AND** its dashboard shows "Unknown" under "Archived"

#### Scenario: No archive time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` with no timing log, its tasks checked and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its progress row reads "~1d" at the start and "Dec 17" in the middle

#### Scenario: A change without tasks
- **GIVEN** an archived change without tasks, with an archive time
- **WHEN** its page shows
- **THEN** no progress row shows, and so no archive time
- **AND** its dashboard shows its folder's date under "Archived"

### Requirement: Spent view on a change's page
A change's page SHALL show its Spent view as the Changes view does (see change-list's "Spent view"), from the page's left edge: its phase chevrons and their guides start there. The open phases, the reading of the change's time and the measure, which follows what rows show (see change-list's "Spent view's measure"), SHALL be shared with the Changes view. While it shows, the page's strip SHALL end with the phases button (see change-list's "Phases button").

#### Scenario: From the left edge
- **GIVEN** the page for a change with a timing log, showing its Spent view
- **WHEN** the page shows
- **THEN** its phases' chevrons start at the page's left edge

#### Scenario: The measure carries over
- **GIVEN** the person stepped the Spent cell's button to costs on the page of "add-data-worker"
- **WHEN** the person goes back and another change's Spent view shows in the Changes view
- **THEN** it shows costs
