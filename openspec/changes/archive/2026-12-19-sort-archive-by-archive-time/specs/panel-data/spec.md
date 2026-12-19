## MODIFIED Requirements

### Requirement: Order of archived changes
Archived changes SHALL be listed newest first by the date at the start of their folders' names, and, where the dates are the same, newest first by their archive times (see "An archived change's archive time"), those without one after them by name. Those without such a date SHALL come last, ordered the same way among themselves. Which changes are the 100 newest SHALL follow this order. The times of the files in them SHALL not matter, since a fresh checkout gives every file the same one.

#### Scenario: Newest first
- **GIVEN** the archived changes `2026-12-14-add-openspec-panel`, `2026-12-17-show-actual-changes` and `2026-12-15-add-change-list`
- **WHEN** the archived changes show
- **THEN** they show in the order "show-actual-changes", "add-change-list", "add-openspec-panel"

#### Scenario: The same date
- **GIVEN** the archived changes `2026-12-16-refine-changes-view` and `2026-12-16-add-progress-lines`, neither with a timing log
- **WHEN** the archived changes show
- **THEN** "add-progress-lines" comes before "refine-changes-view"

#### Scenario: Archived later the same day
- **GIVEN** the archived changes `2026-12-19-remember-panel-state`, archived at 06:42, and `2026-12-19-show-spent-times`, archived at 13:57
- **WHEN** the archived changes show
- **THEN** "show-spent-times" comes before "remember-panel-state"

#### Scenario: One of the day without a log
- **GIVEN** the archived changes `2026-12-19-add-notes`, with no timing log, and `2026-12-19-show-spent-times`, archived at 13:57
- **WHEN** the archived changes show
- **THEN** "show-spent-times" comes before "add-notes"

#### Scenario: No date
- **GIVEN** the archived changes `old-experiment` and `2026-12-14-add-openspec-panel`
- **WHEN** the archived changes show
- **THEN** "old-experiment" comes last

#### Scenario: A file edited later
- **GIVEN** the archived changes "show-actual-changes" and "add-change-list" are listed in that order
- **WHEN** a file in the folder of "add-change-list" changes and the archived changes are read again
- **THEN** their order stays the same

#### Scenario: A day across the limit
- **GIVEN** 101 archived changes, the two oldest `2026-12-01-a-early`, archived at 09:00, and `2026-12-01-b-late`, archived at 17:00 the same day
- **WHEN** the archived changes show
- **THEN** "b-late" is among the 100 that show and "a-early" is not

## ADDED Requirements

### Requirement: An archived change's archive time
Each of the worktree's archived changes whose `timing.jsonl` logs the start of its archive phase SHALL have an archive time: the latest such start in the log. A log with timed events but no archive phase SHALL give the time of its last event instead. A change without a log, or whose log holds no timed event, SHALL have none, and so SHALL every active change. A line of the log that isn't a timed event SHALL be passed over.

#### Scenario: Archived once
- **GIVEN** an archived change whose log holds the start of its archive phase at 13:57 and a later event at 13:58
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 13:57

#### Scenario: Archived twice
- **GIVEN** an archived change whose log holds starts of its archive phase at 10:15 and at 13:57
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 13:57

#### Scenario: No archive phase
- **GIVEN** an archived change whose log holds turns but no archive phase, its last event at 16:40
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 16:40

#### Scenario: No log
- **GIVEN** an archived change whose folder holds no `timing.jsonl`, or one with no timed event
- **WHEN** the Archived tab is shown
- **THEN** the change has no archive time

#### Scenario: An active change
- **GIVEN** an active change whose log holds the start of an archive phase
- **WHEN** the Active tab is shown
- **THEN** the change has no archive time
