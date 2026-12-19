## ADDED Requirements

### Requirement: A change's busy time
Each of the worktree's changes, active and archived, whose folder holds a `timing.jsonl` with at least one turn SHALL have a busy time: the sum of its turns, a turn running from a prompt to the last event its session logs before its next prompt, with time where turns overlap counted once, as `npm run timing` reports it. A line of the log that isn't a timed event SHALL be passed over.

#### Scenario: Two turns
- **GIVEN** a change whose `timing.jsonl` holds a prompt at 10:00 and its session's last event at 10:20, then a prompt at 11:00 and that session's last event at 11:05
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 25 minutes

#### Scenario: Overlapping sessions
- **GIVEN** a change whose log holds one session's turn from 10:00 to 10:30 and another's from 10:20 to 10:40
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 40 minutes

#### Scenario: A turn under way
- **GIVEN** a change whose log ends with a prompt at 10:00 and a later event of its session at 10:12, with no end of the turn yet
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 12 minutes

#### Scenario: A log without turns
- **GIVEN** a change whose `timing.jsonl` holds an unreadable line and events but no prompt
- **WHEN** the worktree's changes are read
- **THEN** the change has no busy time

#### Scenario: An archived change
- **GIVEN** an archived change whose folder holds a `timing.jsonl` with turns adding up to 1 hour 13 minutes
- **WHEN** the Archived tab is shown
- **THEN** the change's busy time is 1 hour 13 minutes

### Requirement: A change's rough span
A change without a busy time SHALL have a rough span, in whole calendar days, from the `created:` date in its `.openspec.yaml` to its end: for an archived change, the date its folder's name starts with; for an active change with every task checked, or an archived one whose name has no date, the day a file in its folder last changed; for any other change, today. A span that would end before it starts SHALL count as 0 days. A change without a `created:` date SHALL have no time.

#### Scenario: An open change
- **GIVEN** today is 2026-12-19, and an active change with tasks left, no timing log and `created: 2026-12-16`
- **WHEN** the worktree's changes are read
- **THEN** its rough span is 3 days

#### Scenario: An archived change
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`, with no timing log and `created: 2026-12-16`
- **WHEN** the Archived tab is shown
- **THEN** its rough span is 1 day

#### Scenario: A finished change not yet archived
- **GIVEN** an active change with every task checked, no timing log, `created: 2026-12-14`, and a file in its folder last changed on 2026-12-18
- **WHEN** the worktree's changes are read
- **THEN** its rough span is 4 days

#### Scenario: No creation date
- **GIVEN** a change with no timing log whose `.openspec.yaml` has no `created:` line, or that has no `.openspec.yaml`
- **WHEN** the worktree's changes are read
- **THEN** the change has no time

#### Scenario: A log takes precedence
- **GIVEN** a change with `created: 2026-12-10` and a `timing.jsonl` whose turns add up to 13 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's time is its busy time of 13 minutes, not a span
