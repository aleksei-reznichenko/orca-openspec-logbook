## ADDED Requirements

### Requirement: Costs read with the changes
Each of the worktree's changes, active and archived, SHALL be read with its cost: the price of every request its `timing.jsonl` records, as "A change's cost" prices them, and none when the log records no request or one that can't be priced. Each task ticked done SHALL be read with its own cost: the price of the requests its item's lines record, split as its busy time is (see "A task's busy time"), and none when they record none or one can't be priced.

#### Scenario: A change and its tasks
- **GIVEN** a change whose log ticks task 1.1 done on a line that records requests priced at $0.40 and task 1.2 on a line that records requests priced at $1.10, all on a listed model
- **WHEN** the worktree's changes are read
- **THEN** the change's cost is $1.50, task 1.1's $0.40 and task 1.2's $1.10
- **AND** task 1.3, never ticked, has no cost

#### Scenario: A request that can't be priced
- **GIVEN** a change whose log records a request in fast mode on the line that ticks task 2.1, and priced requests elsewhere
- **WHEN** the worktree's changes are read
- **THEN** neither the change nor task 2.1 has a cost
- **AND** the other ticked tasks have theirs

#### Scenario: A log without amounts
- **GIVEN** a change whose log's lines record no requests
- **WHEN** the worktree's changes are read
- **THEN** it has a busy time and no cost

#### Scenario: An archived change
- **GIVEN** an archived change whose log records priced requests adding up to $12.35
- **WHEN** the Archived tab is shown
- **THEN** the change's cost is $12.35

#### Scenario: Sample changes
- **GIVEN** the sample changes show
- **WHEN** their rows show costs
- **THEN** the sample changes with times show costs too, without reading the worktree
