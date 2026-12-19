## MODIFIED Requirements

### Requirement: Archive date in the progress row
An archived change's progress row SHALL start with its archive date, written as "Archive dates in words" says, then a dot and the rest of its start. Where its archive time (see the `panel-data` spec) falls on another day in local time, an arrow and that day SHALL follow the date. Without a change time (see "Change time"), the dates SHALL show alone; without a date in the folder's name, the row SHALL start as an active change's does.

#### Scenario: Date and time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-show-change-time` with 4 minutes 50 seconds of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 11 · Spent 4m 50s"

#### Scenario: No time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-tidy-up` with no timing log and no creation date
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 11", with no info button

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment` with 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Spent 13m"

#### Scenario: Archived the same day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-show-spent-times`, archived at 13:57 local time on Dec 19, with 1 hour 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 19 · Spent 1h 13m"

#### Scenario: Archived on another day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-tidy-up`, archived at 00:03 local time on Dec 20, with 1 hour 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 19 → Dec 20 · Spent 1h 13m"
- **AND** the progress row on its page starts with "Dec 19 → Dec 20, 00:03 · Spent 1h 13m"

### Requirement: Archive months
The Archived tab SHALL divide its rows by the month of the date their folders' names start with, whatever their archive times, each month starting with a divider as tall as a row: a line, then the month's short name and year, muted, then a dot and the busy times of that month's listed changes added up, as on the dashboard's "Spent", then a line to the row's end. A month without a busy time SHALL show the month alone. Changes without such a date SHALL come under "No date".

#### Scenario: Two months
- **GIVEN** the archive holds two changes archived in December 2026, with timing logs adding up to 4 hours 26 minutes, then one archived in November 2026 with no log
- **WHEN** the Archived tab is shown
- **THEN** a divider reading "Dec 2026 · 4h 26m" comes before the first two rows
- **AND** a divider reading "Nov 2026" comes before the third

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the Archived tab is shown
- **THEN** its row comes under a divider reading "No date"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for a divider's text and its lines
- **WHEN** the Archived tab is shown
- **THEN** the lines give way first, then the text ends in an ellipsis

#### Scenario: Archived in the next month
- **GIVEN** an archived change in the folder `2026-11-30-tidy-up`, archived at 00:03 local time on Dec 1
- **WHEN** the Archived tab is shown
- **THEN** its row comes under the divider for "Nov 2026"
