## ADDED Requirements

### Requirement: A change's time breakdown
A change's time breakdown SHALL split its busy time by phase, as `pnpm run timing` does: phases in the order they first start, a phase line's own working time counting to the phase before it, and lines before the first phase in a phase of their own. Each phase SHALL hold its items (see "A task's busy time") in order, then the time after its last item, when it holds items and that time is a second or more.

#### Scenario: Two phases
- **GIVEN** a change whose log starts explore, writes `proposal.md` on a line that records 3 minutes, starts apply, ticks task 1.1 on a line that records 4 minutes and ends the turn on a line that records 1 minute
- **WHEN** its time breakdown is read
- **THEN** it holds explore with 3 minutes, whose one item is `proposal.md`, created, with 3 minutes
- **AND** apply with 5 minutes, whose items are task 1.1 with 4 minutes and 1 minute after it

#### Scenario: A phase started twice
- **GIVEN** a change whose log starts apply, then verify, then apply again
- **WHEN** its time breakdown is read
- **THEN** it holds apply, then verify, and apply's busy time counts both of its spans

#### Scenario: Lines before any phase
- **GIVEN** a change whose log holds a turn that records 2 minutes before its first phase starts
- **WHEN** its time breakdown is read
- **THEN** its first phase is one with no name, with 2 minutes

#### Scenario: Ticked in the same edit
- **GIVEN** a change whose log ticks tasks 1.2 and 1.3 done in one edit
- **WHEN** its time breakdown is read
- **THEN** task 1.3's item is marked as ticked with task 1.2

### Requirement: A change's wall time
A change with a busy time SHALL have a wall time: the time from its log's first timed line to its last.

#### Scenario: One turn
- **GIVEN** a change whose log's first line is at 12:24 and its last at 13:23
- **WHEN** its time breakdown is read
- **THEN** its wall time is 59 minutes

### Requirement: A change's cost
A change's cost, and each phase's and item's, SHALL be the price of the tokens its lines record, by the rates per million tokens for each model and kind of token that `pnpm run timing` uses. A part SHALL have a cost only when every request its lines record can be priced: on a model the rates list, not in fast mode. A line that records no amounts SHALL add no tokens.

#### Scenario: Priced tokens
- **GIVEN** a change whose one line records 1,000,000 output tokens on a model priced at $20 per million output tokens, and nothing else
- **WHEN** its time breakdown is read
- **THEN** its cost, and its phase's, is $20

#### Scenario: A model without rates
- **GIVEN** a change whose verify phase records a request on a model the rates don't list, and whose explore phase records requests on a listed one
- **WHEN** its time breakdown is read
- **THEN** explore has a cost, and verify and the change have none

#### Scenario: Fast mode
- **GIVEN** a change whose one task item records a request in fast mode
- **WHEN** its time breakdown is read
- **THEN** that item has no cost

### Requirement: Reading one change's time
The panel SHALL read a change's time breakdown on its own, from the timing log in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one without a log, SHALL read as no breakdown. The sample changes SHALL give their own breakdowns without reading the worktree.

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a timing log
- **WHEN** its time breakdown is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/timing.jsonl`

#### Scenario: A name outside the changes
- **GIVEN** a request for the time of a change named `../specs`
- **WHEN** it is read
- **THEN** it reads as no breakdown, and no file outside the changes' folders is read

#### Scenario: Sample changes
- **GIVEN** the sample changes show, and the sample change "show-change-time" has a busy time
- **WHEN** its Time view shows
- **THEN** its time tree shows, and the worktree isn't read
