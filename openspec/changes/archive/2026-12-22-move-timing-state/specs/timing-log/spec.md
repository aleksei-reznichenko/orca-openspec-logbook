# Spec Delta

## ADDED Requirements

### Requirement: The hook's files stay under `openspec/`
The timing hook SHALL keep everything it writes in a project under `openspec/`: the changes' logs in the changes' folders, and its own files in `openspec/.local/timing/`, inside the folder where the OpenSpec CLI keeps state that belongs to one machine.

#### Scenario: A project that never opened in Orca
- **GIVEN** a project with an active change and no `.orca/` folder, and the plugin enabled
- **WHEN** a session works on the change
- **THEN** the change's log gets the session's work
- **AND** the project still has no `.orca/` folder

#### Scenario: The CLI's list of changes
- **GIVEN** a project where the hook has logged work
- **WHEN** the person runs `openspec list`
- **THEN** it lists the project's changes and nothing of the hook's

### Requirement: Updating from a version that kept its files elsewhere
Where a project holds the files of an earlier version of the hook, in `.orca/openspec-timing/`, the hook SHALL take them over on its first run there, so that an update loses no work that still waits to be logged. It SHALL leave everything else in `.orca/` as it is, and remove `.orca/` itself only when nothing is left in it.

#### Scenario: Exploring during an update
- **GIVEN** a session whose explore phase, kept by the earlier version, waits for a change
- **WHEN** the hook is updated and the session then creates its change
- **THEN** the change's log starts with the session's prompt and its explore phase

#### Scenario: A turn under way during an update
- **GIVEN** a turn that works on a change and started with the earlier version
- **WHEN** the hook is updated and the turn then ends
- **THEN** the change's log gets the turn's stop, with the time and tokens that the session spent since its previous line

#### Scenario: Orca's files in the same folder
- **GIVEN** a project whose `.orca/` also holds files of Orca's
- **WHEN** the hook takes its own files over
- **THEN** Orca's files are as they were

#### Scenario: Nothing else in the folder
- **GIVEN** a project whose `.orca/` holds only the hook's files
- **WHEN** the hook takes them over
- **THEN** the project has no `.orca/` folder

#### Scenario: Files that can't be moved
- **GIVEN** a project where the earlier version's files can't be moved
- **WHEN** a session works on a change
- **THEN** the change's log gets the session's work
- **AND** the earlier version's files are as they were

## MODIFIED Requirements

### Requirement: The hook's state stays out of Git
The files that the timing hook keeps for itself in a project, unlike the changes' logs, SHALL NOT show up in Git as untracked, whatever the project's `.gitignore` says.

#### Scenario: A project that ignores nothing
- **GIVEN** a Git repository without a `.gitignore`
- **WHEN** the hook logs work on a change
- **THEN** `git status` lists the change's `timing.jsonl` as untracked
- **AND** it lists nothing under `openspec/.local/`
