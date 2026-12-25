# Spec Delta

## ADDED Requirements

### Requirement: Reading one change's proposal
The panel SHALL read a change's proposal on its own, from the `proposal.md` in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one whose `proposal.md` is missing or a symbolic link, SHALL read as having no proposal. An answer for a worktree other than the one the panel follows SHALL change nothing that shows (see "Answers for another worktree").

#### Scenario: An active change
- **GIVEN** the active change "add-data-worker" with a `proposal.md`
- **WHEN** its proposal is read
- **THEN** it comes from `openspec/changes/add-data-worker/proposal.md`

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a `proposal.md`
- **WHEN** its proposal is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/proposal.md`

#### Scenario: A name outside the changes
- **GIVEN** a request for the proposal of a change named `../specs`, and another for one named `archive`
- **WHEN** each is read or opened
- **THEN** it reads as having no proposal, and no file outside the changes' folders is read or opened

#### Scenario: A linked proposal
- **GIVEN** a change whose `proposal.md` is a symbolic link to a file elsewhere
- **WHEN** its proposal is read
- **THEN** it reads as having no proposal

#### Scenario: Another worktree focused
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", whose Proposal view shows in "main"
- **WHEN** Orca focuses "show-actual-changes", where the person left the same view open
- **THEN** the proposal of "main" no longer shows, and that of "show-actual-changes" does once it is read

### Requirement: Length of a proposal
The panel SHALL show a proposal of up to 65,536 characters. For a longer one it SHALL show "The proposal is too long to show here.", muted, in its place, and the button that opens its file (see change-list's "Opening a proposal's file"). A proposal of any length SHALL not keep the panel from updating.

#### Scenario: A brief pasted into the proposal
- **GIVEN** a change whose `proposal.md` holds 200,000 characters
- **WHEN** its Proposal view shows
- **THEN** "The proposal is too long to show here." shows under the Artifacts row, whose button opens the file
- **AND** the panel goes on updating

#### Scenario: Many links to one long address
- **GIVEN** a proposal of 20,000 characters whose 900 links name one address of 200 characters
- **WHEN** its Proposal view shows
- **THEN** all of its text shows, as Orca draws Markdown

### Requirement: Sample changes' proposals
Every sample change whose proposal is done, active or archived, SHALL have a proposal of its own, which shows without reading the worktree.

#### Scenario: A sample change's proposal
- **GIVEN** the sample changes show
- **WHEN** the person shows the Proposal view of "add-data-worker"
- **THEN** its proposal shows at once, with its sections and its capabilities
- **AND** the panel reads nothing from the worktree

#### Scenario: Both looks
- **WHEN** the person looks through the sample changes' proposals
- **THEN** one of them names a new and a modified capability and a breaking change, and one holds a table, so each way a proposal's parts draw shows
