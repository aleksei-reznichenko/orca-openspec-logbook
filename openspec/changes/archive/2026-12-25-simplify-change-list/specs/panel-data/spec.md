# Spec Delta

## MODIFIED Requirements

### Requirement: Changes on other schemas
A change whose `.openspec.yaml` names a schema other than spec-driven SHALL be listed with its tasks and without artifacts, since the panel only knows the spec-driven schema's artifacts.

#### Scenario: A change on another schema
- **GIVEN** a change whose `.openspec.yaml` reads `schema: research-first`, with 1 of its 3 tasks checked
- **WHEN** the worktree's changes show
- **THEN** its row shows "1/3"
- **AND** its page shows no artifact strip

### Requirement: Reading the archived changes
While the worktree's changes show, the Archived tab SHALL list one archived change per folder in the focused worktree's `openspec/changes/archive` folder, leaving out folders whose names start with a dot, as `openspec list --archived` does. An archived change's task counts, groups, tasks and artifacts SHALL come from its files, as an active change's do.

#### Scenario: One per folder
- **GIVEN** the focused worktree's `openspec/changes/archive` folder holds the folders `2026-12-14-add-openspec-panel`, `2026-12-15-add-change-list` and `.drafts`, and the file `.gitkeep`
- **WHEN** the Archived tab is shown
- **THEN** it lists two archived changes, "add-openspec-panel" and "add-change-list"

#### Scenario: Counts and details
- **GIVEN** an archived change whose folder holds `proposal.md`, `design.md`, a spec file and a `tasks.md` with 15 of its 15 tasks checked
- **WHEN** the Archived tab shows, and the person then opens its page
- **THEN** its row shows "15"
- **AND** its page shows its artifacts, its groups and, under an open group, its tasks

#### Scenario: A linked archive
- **GIVEN** the focused worktree's `openspec/changes/archive` is a symbolic link to a folder elsewhere
- **WHEN** the Archived tab is shown
- **THEN** it lists no change from that folder

### Requirement: Length of a proposal
The panel SHALL show a proposal of up to 65,536 characters. For a longer one it SHALL show "The proposal is too long to show here.", muted, in its place, and the button that opens its file (see change-page's "Opening a proposal's file"). A proposal of any length SHALL not keep the panel from updating.

#### Scenario: A brief pasted into the proposal
- **GIVEN** a change whose `proposal.md` holds 200,000 characters
- **WHEN** its Proposal view shows
- **THEN** "The proposal is too long to show here." shows under the Artifacts row, whose button opens the file
- **AND** the panel goes on updating

#### Scenario: Many links to one long address
- **GIVEN** a proposal of 20,000 characters whose 900 links name one address of 200 characters
- **WHEN** its Proposal view shows
- **THEN** all of its text shows, as Orca draws Markdown
