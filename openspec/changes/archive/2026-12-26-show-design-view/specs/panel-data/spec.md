# Spec Delta

## ADDED Requirements

### Requirement: Reading one change's design
The panel SHALL read a change's design on its own, from the `design.md` in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one whose `design.md` is missing or a symbolic link, SHALL read as having no design. An answer for a worktree other than the one the panel follows SHALL change nothing that shows (see "Answers for another worktree").

#### Scenario: An active change
- **GIVEN** the active change "add-data-worker" with a `design.md`
- **WHEN** its design is read
- **THEN** it comes from `openspec/changes/add-data-worker/design.md`

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a `design.md`
- **WHEN** its design is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/design.md`

#### Scenario: A name outside the changes
- **GIVEN** a request for the design of a change named `../specs`, and another for one named `archive`
- **WHEN** each is read or opened
- **THEN** it reads as having no design, and no file outside the changes' folders is read or opened

#### Scenario: A linked design
- **GIVEN** a change whose `design.md` is a symbolic link to a file elsewhere
- **WHEN** its design is read
- **THEN** it reads as having no design

#### Scenario: Another worktree focused
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", whose Design view shows in "main"
- **WHEN** Orca focuses "show-actual-changes", where the person left the same view open
- **THEN** the design of "main" no longer shows, and that of "show-actual-changes" does once it is read

### Requirement: Files of a change that the panel can ask for
Of a change's files, the panel SHALL be able to have only its `proposal.md` and its `design.md` read as text or opened in an editor. A request for any other file SHALL be refused, and nothing read or opened.

#### Scenario: Another file of the change
- **GIVEN** the change "add-data-worker" with a `tasks.md`
- **WHEN** a request asks for its `tasks` or its `../../config.yaml` in place of its proposal or design
- **THEN** the request fails, and no file is read or opened

### Requirement: Length of a design
The panel SHALL show a design of up to 65,536 characters. For a longer one it SHALL show "The design is too long to show here.", muted, in its place, and the button that opens its file (see change-page's "Opening a design's file"). A design of any length SHALL not keep the panel from updating.

#### Scenario: A log pasted into the design
- **GIVEN** a change whose `design.md` holds 200,000 characters
- **WHEN** its Design view shows
- **THEN** "The design is too long to show here." shows under the Artifacts row, whose button opens the file
- **AND** the panel goes on updating

### Requirement: Sample changes' designs
Every sample change whose design is done, active or archived, SHALL have a design of its own, which shows without reading the worktree.

#### Scenario: A sample change's design
- **GIVEN** the sample changes show
- **WHEN** the person shows the Design view of a sample change whose design is done
- **THEN** its design shows at once, with its sections and its decisions
- **AND** the panel reads nothing from the worktree

#### Scenario: A sample change without a design
- **GIVEN** the sample changes show, one whose design isn't written yet
- **WHEN** the person shows its Design view
- **THEN** "No design yet." shows

#### Scenario: Every look
- **WHEN** the person looks through the sample changes' designs
- **THEN** they hold a decision whose title takes two lines, alternatives in italics, a numbered list, a code block and a table, so each way a design's parts draw shows
