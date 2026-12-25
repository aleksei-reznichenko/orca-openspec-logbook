# Spec Delta

## ADDED Requirements

### Requirement: A change's goal
A change's goal SHALL be the text of `goal:` in its `.openspec.yaml`, for active and archived changes alike, read in every form in which `openspec new change --goal` writes it: plain, quoted, or over several lines. Lines and runs of spaces in it SHALL read as one space. A change whose `goal:` is missing or blank SHALL have no goal, and the panel SHALL show no other text for it.

#### Scenario: A plain goal
- **GIVEN** a change whose `.openspec.yaml` reads `goal: Read changes in the worker # short`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is "Read changes in the worker"

#### Scenario: A quoted goal
- **GIVEN** a change whose `.openspec.yaml` reads `goal: "Fix issue #12: keep the \"open\" page"`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is `Fix issue #12: keep the "open" page`, without the quotes around it

#### Scenario: A long goal over several lines
- **GIVEN** a change made with `openspec new change --goal` and a sentence of 160 characters, which the CLI wrote on three lines, the last two indented
- **WHEN** the worktree's changes show
- **THEN** the change's goal is that whole sentence, with one space where each line ended

#### Scenario: A long link in a goal
- **GIVEN** a change made with a goal that holds a ` #` and a link longer than a line, which the CLI wrote in double quotes and folded within the link, with a `\` at the line's end
- **WHEN** the worktree's changes show
- **THEN** the link in the goal is whole, without the `\` and without a space where the line ended

#### Scenario: A goal with line breaks
- **GIVEN** a change made with a goal of two lines, which the CLI wrote as a block after `goal: |-`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is both lines with a space between them, and no `|-`

#### Scenario: No goal
- **GIVEN** a change whose `.openspec.yaml` has no `goal:`, another whose `goal:` is `" "`, and a third without an `.openspec.yaml`, each with a `proposal.md`
- **WHEN** the worktree's changes show
- **THEN** none of the three has a goal, and no text from their proposals shows in its place

#### Scenario: A goal written while the panel shows
- **GIVEN** the panel shows a change without a goal
- **WHEN** an agent adds `goal:` to the change's `.openspec.yaml`
- **THEN** within a few seconds the panel shows the goal, without a press on Refresh

#### Scenario: Sample changes
- **WHEN** the sample changes show, active or archived
- **THEN** some of the tab's changes have a goal and some have none, so both looks show

### Requirement: Length of a goal
The panel SHALL show a goal of up to 300 characters whole, and a longer one cut to 300, the last of them an ellipsis, wherever it shows. A goal of any length SHALL not keep the panel from updating.

#### Scenario: A brief as the goal
- **GIVEN** a change made with `openspec new change --goal` and a text of 20,000 characters
- **WHEN** the change's details show in the list, or its page opens
- **THEN** the goal shows its first 299 characters or, where a space comes last, one fewer, and "…"
- **AND** the panel goes on updating
