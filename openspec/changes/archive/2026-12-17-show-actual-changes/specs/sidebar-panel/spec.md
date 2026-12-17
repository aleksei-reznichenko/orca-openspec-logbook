# Spec Delta

## ADDED Requirements

### Requirement: Requested access
The plugin SHALL ask Orca for one capability, reading the person's projects and workspaces, and SHALL run its own code in a separate process only to read the `openspec` folder of the worktree focused in Orca. It SHALL change no file, and SHALL read no file outside that folder.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval says that the plugin runs its own code in a separate process
- **AND** reading the person's projects and workspaces is the only capability it lists

#### Scenario: Reading the worktree
- **GIVEN** the worktree's changes show
- **WHEN** the panel reads them
- **THEN** no file in the worktree changes
- **AND** no file outside the worktree's `openspec` folder is read

## MODIFIED Requirements

### Requirement: Views
The panel SHALL show three views, Changes, Archive and Specs, in that order, as a row under the header, or under the title row while one shows there, and SHALL show the selected view's content below that row. The panel SHALL open on Changes. While a change's page shows, the views row and the selected view's content SHALL be hidden, and closing the page SHALL show them again with Changes selected.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows "Changes", "Archive" and "Specs" in that order
- **AND** Changes is the selected view and its content shows below the row

#### Scenario: Switching views
- **GIVEN** Changes is the selected view
- **WHEN** the person presses "Archive"
- **THEN** Archive becomes the selected view and its content replaces the Changes content

#### Scenario: A change's page
- **GIVEN** Changes is the selected view
- **WHEN** the person opens a change's page
- **THEN** the views row and the Changes content no longer show
- **AND** closing the page shows them again, with Changes selected

#### Scenario: Under a title row
- **GIVEN** a title row shows under the header, such as "Sample changes"
- **WHEN** the panel is shown
- **THEN** the views row comes directly under the title row

### Requirement: Empty state
A view with nothing to show SHALL show, below the header and the views row, an empty state titled "Nothing to show yet" whose description names what the view will list. While the Changes view shows the focused worktree's changes and there is nowhere to read them from, the description SHALL say why instead: "Open a worktree to see its changes.", "This worktree has no openspec folder." or "Changes in remote worktrees can't be read yet."

#### Scenario: Empty state on first show
- **GIVEN** the person chose the worktree's changes
- **AND** the focused worktree's `openspec/changes` folder holds no change
- **WHEN** the panel is shown for the first time after Orca starts, and its first read finishes
- **THEN** an empty state titled "Nothing to show yet" appears below the views row, with the description "Active changes will show up here."

#### Scenario: Empty state for each view
- **WHEN** the selected view has nothing to show
- **THEN** an empty state titled "Nothing to show yet" appears below the views row
- **AND** its description reads "Active changes will show up here." for Changes, unless it says why there is nothing to read, "Archived changes will show up here." for Archive and "Specs will show up here." for Specs

#### Scenario: Empty state after a reload
- **GIVEN** the selected view has nothing to show
- **WHEN** a reload finishes and the view still has nothing to show
- **THEN** the panel shows the same empty state

#### Scenario: A view with content
- **WHEN** the selected view has something to show
- **THEN** no empty state appears

#### Scenario: No worktree focused
- **GIVEN** the worktree's changes show
- **WHEN** Orca focuses no worktree
- **THEN** the Changes view's empty state reads "Open a worktree to see its changes."

#### Scenario: No openspec folder
- **GIVEN** the worktree's changes show
- **WHEN** a read finds no `openspec` folder in the focused worktree
- **THEN** the Changes view's empty state reads "This worktree has no openspec folder."

#### Scenario: A remote worktree
- **GIVEN** the worktree's changes show
- **WHEN** Orca focuses a worktree on another machine, such as one reached over SSH
- **THEN** the Changes view's empty state reads "Changes in remote worktrees can't be read yet."

## REMOVED Requirements

### Requirement: No capabilities requested
**Reason**: Showing the focused worktree's own changes means reading that worktree's files, which a sandboxed panel can't do, and knowing which worktree Orca focuses. The manifest already asks for `workspace:read`, to name the focused worktree.
**Migration**: Approve the plugin again when Orca asks. "Requested access" says what the approval grants.
