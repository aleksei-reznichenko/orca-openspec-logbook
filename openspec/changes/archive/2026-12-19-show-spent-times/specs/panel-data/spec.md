## ADDED Requirements

### Requirement: A task's busy time
Each task of a change with a busy time SHALL have a busy time of its own once its log records the task ticked done: the change's busy time from the item before it, or from the start of its phase, to the tick, as `npm run timing` splits it. An item is a task ticked done or, outside the apply and verify phases, an artifact written. A task ticked more than once SHALL add its times up; a task never ticked SHALL have none.

#### Scenario: Tasks ticked in turn
- **GIVEN** a change whose log holds one turn from 10:00 to 10:13, in which the apply phase starts at 10:01, task 1.1 is ticked done at 10:05 and task 1.2 at 10:12
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 4 minutes and task 1.2's is 7 minutes
- **AND** task 1.3, never ticked, has no busy time

#### Scenario: Time between turns
- **GIVEN** a change whose log has a turn that ticks task 1.3 done at 10:05 and ends at 10:10, then a turn from 11:00 that ticks task 2.1 done at 11:04
- **WHEN** the worktree's changes are read
- **THEN** task 2.1's busy time is 9 minutes: the 5 minutes left of the first turn and 4 of the second

#### Scenario: Ticked in the same edit
- **GIVEN** a change whose log ticks tasks 1.2 and 1.3 done at the same moment
- **WHEN** the worktree's changes are read
- **THEN** task 1.3's busy time is 0

#### Scenario: No log
- **GIVEN** a change with checked tasks and no `timing.jsonl`
- **WHEN** the worktree's changes are read
- **THEN** none of its tasks has a busy time
