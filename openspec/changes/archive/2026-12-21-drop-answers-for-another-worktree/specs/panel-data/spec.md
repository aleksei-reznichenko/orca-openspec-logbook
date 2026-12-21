## ADDED Requirements

### Requirement: Answers for another worktree
While the worktree's changes show, a read answered for a worktree other than the one the panel follows, such as one Orca answers for a newly focused worktree before the panel learns of the focus, SHALL change nothing the panel shows or remembers: not the active or archived changes, a change's time, a warning, or the choices remembered for the changes that show.

#### Scenario: A read answered for the newly focused worktree
- **GIVEN** the person collapsed the current group of "add-data-worker" in the worktree "show-actual-changes", and a read of its changes is running
- **WHEN** Orca focuses the worktree "main", which has no change "add-data-worker", and the read is answered with the changes of "main" before the panel learns of the focus
- **THEN** the Active tab still lists the changes of "show-actual-changes"
- **AND** once the panel learns of the focus, it reads and lists the changes of "main"
- **AND** when Orca focuses "show-actual-changes" again, the current group of "add-data-worker" is still collapsed

#### Scenario: The archive answered for the newly focused worktree
- **GIVEN** the Archived tab lists the archived changes of "show-actual-changes", and a read of them is running
- **WHEN** Orca focuses "main" and the read is answered with the archived changes of "main" before the panel learns of the focus
- **THEN** the Archived tab still lists the archived changes of "show-actual-changes"

#### Scenario: No worktree focused any more
- **GIVEN** the Active tab lists the changes of "show-actual-changes", and a read of them is running
- **WHEN** Orca focuses no worktree and the read is answered before the panel learns of it
- **THEN** the Active tab still lists the changes of "show-actual-changes" until the panel learns that no worktree is focused
