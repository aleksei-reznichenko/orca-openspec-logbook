# Spec Delta

## ADDED Requirements

### Requirement: An archived change's log is closed
Once a change is archived, the line that records the archive SHALL be the last in its `timing.jsonl`, so that a commit made after it, in the same turn or later, holds the log as it stays. What the turn does after that line SHALL count towards the change it goes on to, or towards none.

#### Scenario: Archived and committed in one turn
- **GIVEN** a change in a Git repository
- **WHEN** a session archives the change, then commits everything, and its turn ends
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: A prompt sent while the archive's turn runs
- **GIVEN** a turn that archives a change, and a prompt to commit that the person sends before the turn ends
- **WHEN** the turn ends, and the next one commits everything and ends too
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: Another session in the same worktree
- **GIVEN** two sessions in one worktree, each in the middle of a turn
- **WHEN** one archives the change they work on and commits everything, and the other's turn ends after that
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: The next change in the same session
- **GIVEN** a session that archived a change and spent another 30 seconds on the commit before its turn ended
- **WHEN** its next turn applies another change
- **THEN** the other change's log counts nothing of those 30 seconds

#### Scenario: Another change is being worked on
- **GIVEN** a session that applies a change, in a turn that archives another change on the way
- **WHEN** the turn goes on for 30 seconds after the archive, then ends
- **THEN** the applied change's log ends with the turn's stop, which counts those 30 seconds
- **AND** the archived change's log ends with the archive's line

#### Scenario: Archived again
- **GIVEN** an archived change that was moved back to `openspec/changes/` and worked on
- **WHEN** a session archives it again
- **THEN** its log holds the lines of that work after the first archive's line, and ends with the second archive's line

### Requirement: A committed archive stays as it is
Where a change's archive is already committed when the timing hook first finds the change archived, the hook SHALL write nothing to it, whoever archived it and wherever.

#### Scenario: A pull brings the archive
- **GIVEN** a checkout in which a change is active, and a commit made elsewhere that archives it
- **WHEN** a session pulls that commit and its turn ends
- **THEN** `git status` lists nothing in the archived change's folder

#### Scenario: Archived by hand
- **GIVEN** a change that a session worked on
- **WHEN** the person archives and commits it in a terminal, and the session then runs a turn that edits files elsewhere
- **THEN** `git status` lists nothing in the archived change's folder

#### Scenario: One command archives and commits
- **WHEN** a session starts the archive phase of a change, then archives the change and commits everything in one command
- **THEN** the change's log holds the archive phase
- **AND** `git status` doesn't list the log

#### Scenario: A project whose changes aren't in Git
- **GIVEN** a project outside Git, or one whose `.gitignore` lists `openspec/`
- **WHEN** a session archives a change
- **THEN** the change's log ends with the archive's line

### Requirement: An archive phase waits for no later change
An archive phase that a session starts while no change is being worked on SHALL be logged with the change that the session archives in that turn, or not at all. It SHALL NOT go to a change worked on later.

#### Scenario: A change no session has worked on
- **GIVEN** a worktree in which no session has worked on a change since the hook first ran there
- **WHEN** a session sends `/openspec-archive-change` without a name, archives an active change and ends its turn, and then works on another change
- **THEN** the archived change's log ends with the turn's prompt, the archive phase and the archive's line
- **AND** the other change's log holds none of them

#### Scenario: Two changes archived in one turn
- **GIVEN** two finished changes, one of them worked on last
- **WHEN** a session archives that one and then the other in one turn, and starts the archive skill for each without naming it
- **THEN** each change's log ends with an archive phase and the archive's line

#### Scenario: Another idea explored first
- **GIVEN** a session whose explore phase waits for its change
- **WHEN** the session archives a finished change in its next turn, and proposes the idea in the one after
- **THEN** the new change's log starts with the explore phase and holds no archive phase
- **AND** the archived change's log holds no explore phase

### Requirement: Names that aren't a change's
The timing hook SHALL NOT take `openspec/changes/archive/` for a change, nor an archived change for another whose name only ends the same.

#### Scenario: "archive" as the first word
- **GIVEN** a session that worked on a change
- **WHEN** the person sends `/openspec-archive-change archive it and commit` and the session does so
- **THEN** the change's log ends with the turn's prompt, the archive phase and the archive's line
- **AND** `openspec/changes/archive/` holds no `timing.jsonl` of its own

#### Scenario: A dropped change
- **GIVEN** an archived change `add-view` and an active change `view`
- **WHEN** a session deletes the folder of `view`
- **THEN** nothing in the folder of `add-view` changes
