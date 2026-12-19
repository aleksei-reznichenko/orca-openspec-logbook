## MODIFIED Requirements

### Requirement: A change's busy time
Each of the worktree's changes, active and archived, whose folder holds a `timing.jsonl` with at least one prompt, the line that starts a turn, SHALL have a busy time: the sum of the working time of its log's lines, as `npm run timing` reports it. A line that records its working time, in milliseconds as `ms`, SHALL count that time. Sessions that work at the same time SHALL each count. A line of the log that isn't a timed event SHALL be passed over.

#### Scenario: Two turns
- **GIVEN** a change whose `timing.jsonl` holds a turn whose lines record 12 and 8 minutes, then a turn whose one line records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 25 minutes

#### Scenario: A line's own time, not the clock's
- **GIVEN** a change whose log holds a prompt at 10:00, a task ticked at 10:20 whose line records 12 minutes and a stop at 10:30 whose line records 3 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 15 minutes

#### Scenario: Time on a prompt's line
- **GIVEN** a change whose log holds a turn whose lines record 10 minutes, then a prompt whose line records 2 minutes, the end of a turn that the person interrupted
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 12 minutes

#### Scenario: Overlapping sessions
- **GIVEN** a change whose log holds one session's lines from 10:00 to 10:30, recording 30 minutes, and another's from 10:20 to 10:40, recording 20 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 50 minutes

#### Scenario: A turn under way
- **GIVEN** a change whose log ends with a prompt at 10:00 and a later line of its session that records 9 minutes, with no end of the turn yet
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 9 minutes

#### Scenario: A log without turns
- **GIVEN** a change whose `timing.jsonl` holds an unreadable line and events but no prompt
- **WHEN** the worktree's changes are read
- **THEN** the change has no busy time

#### Scenario: An archived change
- **GIVEN** an archived change whose folder holds a `timing.jsonl` whose lines' working time adds up to 1 hour 13 minutes
- **WHEN** the Archived tab is shown
- **THEN** the change's busy time is 1 hour 13 minutes

### Requirement: A task's busy time
Each task of a change with a busy time SHALL have a busy time of its own once its log records the task ticked done: the working time of the log's lines after the item before it, or after the start of its phase, up to and including the tick's line, as `npm run timing` splits it. An item is a task ticked done or, outside the apply and verify phases, an artifact written. A task ticked more than once SHALL add its times up; a task never ticked SHALL have none.

#### Scenario: Tasks ticked in turn
- **GIVEN** a change whose log starts the apply phase, then ticks task 1.1 done on a line that records 4 minutes and task 1.2 done on a line that records 7 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 4 minutes and task 1.2's is 7 minutes
- **AND** task 1.3, never ticked, has no busy time

#### Scenario: Time between turns
- **GIVEN** a change whose log ticks task 1.3 done, ends that turn on a line that records 5 minutes, and in the next turn ticks task 2.1 done on a line that records 4 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 2.1's busy time is 9 minutes: the 5 minutes left of the first turn and 4 of the second

#### Scenario: Ticked in the same edit
- **GIVEN** a change whose log ticks tasks 1.2 and 1.3 done in one edit, on two lines at the same moment of which the first records 6 minutes and the second 0
- **WHEN** the worktree's changes are read
- **THEN** task 1.2's busy time is 6 minutes and task 1.3's is 0

#### Scenario: No log
- **GIVEN** a change with checked tasks and no `timing.jsonl`
- **WHEN** the worktree's changes are read
- **THEN** none of its tasks has a busy time

#### Scenario: A tick's own time, not the clock's
- **GIVEN** a change whose log starts the apply phase at 10:01 and ticks task 1.1 done at 10:05, on a line that records 1 minute
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 1 minute

#### Scenario: Ticks by the clock
- **GIVEN** a change whose log's lines record no working time: one turn from 10:00 to 10:13, in which the apply phase starts at 10:01, task 1.1 is ticked done at 10:05 and task 1.2 at 10:12
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 4 minutes and task 1.2's is 7 minutes

#### Scenario: Another session's lines
- **GIVEN** a change whose log ticks task 1.1 done, then holds a line of a second session that records 3 minutes, then ticks task 1.2 done on a line that records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 1.2's busy time is 8 minutes

## ADDED Requirements

### Requirement: A line that records no working time
A line of a change's `timing.jsonl` that records no working time SHALL count the time since its session's previous line. Of such lines, a prompt and a line before its session's first prompt SHALL count none.

#### Scenario: Two turns by the clock
- **GIVEN** a change whose log's lines record no working time: a prompt at 10:00 and its session's last event at 10:20, then a prompt at 11:00 and that session's last event at 11:05
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 25 minutes

#### Scenario: A turn under way by the clock
- **GIVEN** a change whose log ends with a prompt at 10:00 and a later event of its session at 10:12, neither recording a working time
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 12 minutes

#### Scenario: Lines of both kinds
- **GIVEN** a change whose log holds a prompt at 10:00, an event at 10:10 that records no working time and a stop at 10:30 that records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 15 minutes

#### Scenario: Overlapping sessions by the clock
- **GIVEN** a change whose log's lines record no working time: one session's turn from 10:00 to 10:30 and another's from 10:20 to 10:40
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 50 minutes

#### Scenario: Events before a session's first prompt
- **GIVEN** a change whose log holds two events of a session, at 10:00 and 10:10, that record no working time, then that session's prompt at 10:20 and an event at 10:25
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 5 minutes
