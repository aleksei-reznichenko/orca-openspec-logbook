# Spec Delta

## MODIFIED Requirements

### Requirement: Remembered group choices
A group the person has opened or collapsed SHALL keep that state across reloads, while its change's details are hidden and shown again, when the panel is hidden and shown again, and after Orca restarts. Groups the person has not opened or collapsed SHALL follow the current-group rule each time the changes are reloaded.

#### Scenario: The current group moves after a reload
- **GIVEN** a change with its details showing, whose current group is group 2, and whose groups the person has not opened or collapsed
- **WHEN** a reload brings in the change with every task in group 2 checked and unchecked tasks in group 3
- **THEN** group 2 is collapsed and group 3 is open

#### Scenario: A group the person opened
- **GIVEN** the person opened group 1 of a change, which is not the current group
- **WHEN** the changes are reloaded
- **THEN** group 1 is still open

#### Scenario: A group the person collapsed
- **GIVEN** the person collapsed the current group of a change
- **WHEN** the person hides the change's details and shows them again
- **THEN** that group is still collapsed

#### Scenario: After the panel was hidden
- **GIVEN** the person opened group 1 of a change and collapsed its current group, group 2
- **WHEN** the panel is hidden and shown again
- **THEN** group 1 is open and group 2 is collapsed

#### Scenario: After a restart
- **GIVEN** the person opened group 1 of a change, which is not the current group
- **WHEN** Orca restarts and the panel is shown again
- **THEN** group 1 is open

## ADDED Requirements

### Requirement: Remembered details
A change whose details the person showed or hid, active or archived, SHALL show or hide them in the same way when the panel is hidden and shown again, and after Orca restarts, as SHALL a task whose details the person showed. A change the person has not shown or hidden SHALL follow the current change, as before.

#### Scenario: Details the person showed and hid
- **GIVEN** the person hid the current change's details and showed another change's
- **WHEN** the panel is hidden and shown again
- **THEN** the current change's details are hidden and the other change's show

#### Scenario: An archived change
- **GIVEN** the person showed an archived change's details
- **WHEN** Orca restarts and the panel opens on the Archived tab
- **THEN** that change's details show

#### Scenario: A task's details
- **GIVEN** task 2.1's details show
- **WHEN** the panel is hidden and shown again
- **THEN** task 2.1's details still show

#### Scenario: A change nobody touched
- **GIVEN** the person has not shown or hidden any change's details, and the current change is "add-data-worker"
- **WHEN** the panel is hidden, an agent checks the last task of "add-data-worker", and the panel is shown again
- **THEN** the next change with an unchecked task shows its details, and "add-data-worker" doesn't

### Requirement: Choices for each worktree
The choices the panel remembers about changes, their details, groups and tasks' details, SHALL be kept separately for the sample changes and for each worktree. A change SHALL show the choices made for it among the changes that show, never those made for a change of the same name elsewhere.

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person collapsed its current group in "main"
- **WHEN** Orca focuses "show-actual-changes" and its changes show
- **THEN** that group of "add-data-worker" is open there, following the current-group rule
- **AND** when Orca focuses "main" again, the group is collapsed

#### Scenario: Sample and worktree changes
- **GIVEN** the person hid the details of the sample change "add-data-worker"
- **WHEN** the person switches to a worktree with a current change "add-data-worker"
- **THEN** its details show

### Requirement: Forgetting the choices about changes gone
Once a read that works no longer finds a change, the panel SHALL forget the choices about it, its details, groups and tasks' details, unless that change's page shows. An active change SHALL be judged by the reads of the active changes and an archived one by the reads of the archive. A read that fails, or finds nowhere to read from, SHALL forget nothing.

#### Scenario: A change removed and added again
- **GIVEN** the person collapsed the current group of "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its current group is open, following the current-group rule

#### Scenario: A failed read
- **GIVEN** the person collapsed the current group of "add-data-worker"
- **WHEN** a read fails, and the next one works
- **THEN** that group is still collapsed

#### Scenario: The archive isn't read
- **GIVEN** the person showed an archived change's details, and the Active tab is selected
- **WHEN** reads of the active changes finish
- **THEN** the archived change's details show once the person selects the Archived tab
