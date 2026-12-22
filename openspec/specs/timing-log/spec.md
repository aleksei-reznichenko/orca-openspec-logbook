# timing-log Specification

## Purpose
How a project gets the work on its OpenSpec changes logged in each change's `timing.jsonl`, which the panel's times and costs come from: the Claude Code plugin that installs the timing hook, the projects it logs, and how it keeps to one line per event.

## Requirements

### Requirement: Installing the timing hook as a plugin
This repository SHALL offer the timing hook as a Claude Code plugin, `openspec-timing`, from a marketplace of its own, `openspec-logbook`. Naming the plugin and the repository in one install command SHALL be enough: the person copies no script and edits no settings or `.gitignore` in the project.

#### Scenario: Installing from a chat
- **GIVEN** a Claude Code session on a machine without the marketplace or the plugin
- **WHEN** the person sends `/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook`
- **THEN** Claude Code lists `openspec-timing` from `openspec-logbook` as installed and enabled

#### Scenario: Nothing added to the project
- **WHEN** the plugin is installed for the person's user
- **THEN** no file of the project they are in changes

### Requirement: Logging with the plugin
While the plugin is enabled, work on an OpenSpec change of the session's project SHALL be logged in that change's `timing.jsonl`, with the same lines that this repository's own hook writes, so that the panel and `pnpm run timing` read both alike.

#### Scenario: A task ticked
- **GIVEN** a project with an active change, the plugin enabled and no timing hook of its own
- **WHEN** a session applies the change, ticks its task 1.1 and ends its turn
- **THEN** the change's `timing.jsonl` holds the turn's prompt, the apply phase, task 1.1 ticked and the turn's stop, once each
- **AND** the panel shows a busy time for the change

#### Scenario: An interrupted turn
- **GIVEN** a session with the plugin enabled that works on a change
- **WHEN** the person interrupts its turn
- **THEN** the change's log gets the turn's stop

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

### Requirement: Projects without OpenSpec
In a project without an `openspec/changes` folder, the plugin SHALL write nothing, so that it can stay enabled for every project of the person's.

#### Scenario: A project without OpenSpec
- **GIVEN** the plugin is enabled and the session's project has no `openspec/changes` folder
- **WHEN** the session runs a turn that edits files
- **THEN** the plugin adds no file or folder to the project

### Requirement: A project that runs its own copy of the hook
Where the hooks in a project's `.claude/settings.json` or `.claude/settings.local.json` already run the timing hook, the plugin SHALL log nothing, so that each event gets one line. Naming the hook elsewhere in those files, as in a permission, SHALL NOT count.

#### Scenario: Both in one project
- **GIVEN** a project whose settings run its own copy of the hook, and the plugin enabled
- **WHEN** a session applies a change for one turn
- **THEN** the change's log holds that turn's prompt, phase and stop once each

#### Scenario: The copy's hooks removed
- **GIVEN** a project whose settings ran its own copy, and the plugin enabled
- **WHEN** the person removes those hooks from the settings and a session works on a change
- **THEN** the plugin logs the session's work in the change's log, after the lines already there

#### Scenario: Only a permission names the hook
- **GIVEN** a project whose settings allow a command that names the hook's script but have no hook that runs it, and the plugin enabled
- **WHEN** a session works on a change
- **THEN** the plugin logs the session's work

#### Scenario: Settings that can't be read
- **GIVEN** a project whose `.claude/settings.json` isn't valid JSON, and the plugin enabled
- **WHEN** a session works on a change
- **THEN** the plugin logs the session's work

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

### Requirement: The hook's state stays out of Git
The files that the timing hook keeps for itself in a project, unlike the changes' logs, SHALL NOT show up in Git as untracked, whatever the project's `.gitignore` says.

#### Scenario: A project that ignores nothing
- **GIVEN** a Git repository without a `.gitignore`
- **WHEN** the hook logs work on a change
- **THEN** `git status` lists the change's `timing.jsonl` as untracked
- **AND** it lists nothing under `openspec/.local/`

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

### Requirement: The timing plugin's version
Each release SHALL give the `openspec-timing` plugin the same version as the Orca plugin, so that Claude Code offers the release as an update.

#### Scenario: A release
- **GIVEN** both plugins at one version
- **WHEN** a release raises the Orca plugin's version
- **THEN** the `openspec-timing` plugin of that release has the new version too

#### Scenario: Versions that differ
- **WHEN** the two plugins' versions differ in a pull request
- **THEN** its checks fail and name the file that is behind
