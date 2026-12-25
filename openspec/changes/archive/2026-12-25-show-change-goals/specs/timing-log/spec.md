# Spec Delta

## ADDED Requirements

### Requirement: Asking for a change's goal
When Claude runs `openspec instructions proposal` in a project that the plugin logs, the plugin SHALL tell Claude, along with the command's output, to set `goal` in the change's `.openspec.yaml`: one sentence of at most 80 characters, in double quotes, that says what the change does, not the problem it solves. It SHALL also say to leave a goal that still fits as it is.

#### Scenario: A proposal under way
- **GIVEN** a project with an `openspec/changes` folder, the plugin enabled and no rule about goals in its `openspec/config.yaml`
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode --json`
- **THEN** Claude gets the command's output and, with it, the plugin's text on the goal
- **AND** the change's `.openspec.yaml` is as it was: only Claude writes the goal

#### Scenario: A goal that is there already
- **GIVEN** a change made with `openspec new change add-dark-mode --goal "Add a dark theme"`
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode`
- **THEN** the plugin's text says to keep a goal that still fits

#### Scenario: A command that failed
- **WHEN** Claude runs `openspec instructions proposal --change no-such-change` and the command fails
- **THEN** the plugin tells Claude nothing

#### Scenario: The log goes on
- **GIVEN** a session in which the plugin told Claude about the goal
- **WHEN** Claude writes the proposal and its turn ends
- **THEN** the change's `timing.jsonl` holds the turn's lines with their working time and tokens, as without that text

### Requirement: Nothing else told to Claude
The plugin SHALL tell Claude nothing on any other command, tool call, prompt or end of a turn. It SHALL tell Claude nothing in a project where it logs nothing: one without an `openspec/changes` folder, and one whose own settings run a copy of the hook.

#### Scenario: Another artifact
- **WHEN** Claude runs `openspec instructions design --change add-dark-mode`, or reads a `proposal.md`
- **THEN** the plugin tells Claude nothing

#### Scenario: A project without OpenSpec
- **GIVEN** the plugin is enabled and the project has no `openspec/changes` folder
- **WHEN** Claude runs any command there
- **THEN** the plugin tells Claude nothing

#### Scenario: A project with its own copy of the hook
- **GIVEN** a project whose settings run its own copy of the hook, and the plugin enabled
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode`
- **THEN** the plugin tells Claude nothing, so that Claude is told at most once
