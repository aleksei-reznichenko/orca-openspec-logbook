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

### Requirement: The hook's state stays out of Git
The files that the timing hook keeps for itself in a project, unlike the changes' logs, SHALL NOT show up in Git as untracked, whatever the project's `.gitignore` says.

#### Scenario: A project that ignores nothing
- **GIVEN** a Git repository without a `.gitignore`
- **WHEN** the hook logs work on a change
- **THEN** `git status` lists the change's `timing.jsonl` as untracked
- **AND** it lists nothing under `.orca/`

### Requirement: The timing plugin's version
Each release SHALL give the `openspec-timing` plugin the same version as the Orca plugin, so that Claude Code offers the release as an update.

#### Scenario: A release
- **GIVEN** both plugins at one version
- **WHEN** a release raises the Orca plugin's version
- **THEN** the `openspec-timing` plugin of that release has the new version too

#### Scenario: Versions that differ
- **WHEN** the two plugins' versions differ in a pull request
- **THEN** its checks fail and name the file that is behind
