## MODIFIED Requirements

### Requirement: Change progress row
Below the artifact strip, the details of a change with tasks SHALL show a progress row in the list: a progress line filled as a count's line is and as wide as the strip, with "<count> · <percent>%" under its right end, the change's count as its row shows it and the line's share in whole percent. These SHALL be muted until every task is checked, then in the success color. A change without tasks SHALL show no progress row. On a change's page, the row SHALL show in the dashboard instead.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** a progress row comes directly after the artifact strip and before the first group, its line followed by "2/11 · 18%" under the line's right end
- **AND** "2/11 · 18%" is muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** the person shows its details
- **THEN** the progress row shows a full line and reads "16 · 100%"
- **AND** "16 · 100%" shows in the success color

#### Scenario: A share that rounds to an end
- **GIVEN** a change with 1 of its 300 tasks checked, and another with 299 of its 300 tasks checked
- **WHEN** the person shows both changes' details
- **THEN** their progress rows read "1/300 · 1%" and "299/300 · 99%"

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** the person shows its details
- **THEN** the details show no progress row

## ADDED Requirements

### Requirement: Change time
A change's progress row SHALL start, under its line, with the change's time in muted text. A busy time (see "A change's busy time") SHALL read in whole seconds under a minute, minutes and two-digit seconds under ten minutes, whole minutes under an hour, and hours and two-digit minutes from an hour on. A rough span (see "A change's rough span") SHALL read "~<days>d", or "<1d" under a whole day. A change with no time SHALL show none, its count and percentage still at the end.

#### Scenario: Logged work
- **GIVEN** a change with 2 of its 11 tasks checked and 1 hour 13 minutes of busy time
- **WHEN** the person shows its details
- **THEN** its progress row reads "1h 13m" at the start and "2/11 · 18%" at the end
- **AND** "1h 13m" is muted

#### Scenario: Short spans of work
- **GIVEN** changes with 37 seconds, 125 seconds and 13 minutes of busy time
- **WHEN** the person shows their details
- **THEN** their progress rows start with "37s", "2m 05s" and "13m"

#### Scenario: No log
- **GIVEN** a change with no busy time and a rough span of 3 days
- **WHEN** the person shows its details
- **THEN** its progress row starts with "~3d"

#### Scenario: Less than a day
- **GIVEN** a change with no busy time, created and archived on the same day
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "<1d"

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked and 2 minutes 5 seconds of busy time
- **WHEN** the person shows its details
- **THEN** "16 · 100%" shows in the success color and "2m 05s" stays muted

#### Scenario: No time at all
- **GIVEN** a change with 2 of its 11 tasks checked, no timing log and no creation date
- **WHEN** the person shows its details
- **THEN** its progress row shows nothing at the start and "2/11 · 18%" at the end
