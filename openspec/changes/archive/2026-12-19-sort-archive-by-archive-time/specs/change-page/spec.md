## ADDED Requirements

### Requirement: Archive time on a change's page
Where an archived change has an archive time (see the `panel-data` spec), the progress row of its page SHALL follow the archive date with a comma and that time's hours and minutes, on a 24-hour clock in local time, before the dot. Where the time falls on another day, the folder's date, an arrow, then the time's own day and the time SHALL show. A folder without a date SHALL show the time's day and the time alone. The "Archived" cell SHALL still show the folder's date alone.

#### Scenario: The same day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-show-spent-times` archived at 13:57 local time on Dec 19, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row starts with "Dec 19, 13:57 · Spent 1h 13m"
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Another day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-tidy-up` archived at 00:03 local time on Dec 20, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row starts with "Dec 19 → Dec 20, 00:03 · Spent 1h 13m"
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Across a year
- **GIVEN** the year is 2027, and an archived change in the folder `2026-12-31-tidy-up` archived at 00:03 local time on Jan 1, 2027, with its one task checked
- **WHEN** its page shows
- **THEN** its progress row starts with "Dec 31, 2026 → Jan 1, 00:03"

#### Scenario: A folder without a date
- **GIVEN** the year is 2026, and an archived change in the folder `old-experiment` archived at 16:40 local time on Dec 12, with 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row starts with "Dec 12, 16:40 · Spent 13m"
- **AND** its dashboard shows "Unknown" under "Archived"

#### Scenario: No archive time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` with no timing log, its tasks checked and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its progress row starts with "Dec 17 · Spent ~1d"

#### Scenario: A change without tasks
- **GIVEN** an archived change without tasks, with an archive time
- **WHEN** its page shows
- **THEN** no progress row shows, and so no archive time
- **AND** its dashboard shows its folder's date under "Archived"
