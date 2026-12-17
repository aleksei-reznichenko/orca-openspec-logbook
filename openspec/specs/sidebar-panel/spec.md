# sidebar-panel Specification

## Purpose
The OpenSpec panel in Orca's right sidebar: the place where people follow OpenSpec work without leaving Orca. This capability covers the panel's tab, header and Refresh control, the Changes and Specs views under the header, and each view's empty state. What the Changes view lists belongs to the `change-list` capability.

## Requirements

### Requirement: Panel in the right sidebar
The plugin SHALL add a panel titled "OpenSpec" to Orca's right sidebar, opened from its own tab in the sidebar's activity bar.

#### Scenario: Opening the panel from its tab
- **WHEN** the person selects the OpenSpec tab in the right sidebar's activity bar
- **THEN** Orca shows the OpenSpec panel in the right sidebar

#### Scenario: Tab tooltip
- **WHEN** the person hovers over the OpenSpec tab
- **THEN** the tooltip reads "OpenSpec"

### Requirement: Panel header
The panel SHALL show a header at its top with the title "OpenSpec" at the start and an icon-only Refresh button at the end of the same row, matching the header style of Orca's built-in Agents panel.

#### Scenario: Header contents
- **WHEN** the panel is shown
- **THEN** the header shows the title "OpenSpec"
- **AND** an icon-only Refresh button sits at the end of the same row

#### Scenario: Refresh button name
- **WHEN** the person hovers over or focuses the Refresh button
- **THEN** its tooltip and accessible name read "Refresh"

#### Scenario: Matching the Agents panel header
- **WHEN** the OpenSpec panel and Orca's Agents panel are compared at the same sidebar width
- **THEN** both titles use the same text size and weight
- **AND** both Refresh buttons have the same size

### Requirement: Fixed header
The panel's header SHALL stay at the top of the panel while the content below it scrolls.

#### Scenario: Scrolling content taller than the panel
- **GIVEN** the content below the header is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header stays visible at the top of the panel
- **AND** only the content below the header moves

### Requirement: Refresh progress
Pressing Refresh SHALL reload the panel's content and, until that reload finishes, show a busy indicator in place of the Refresh button.

#### Scenario: Pressing Refresh
- **WHEN** the person presses Refresh
- **THEN** a busy indicator replaces the Refresh button until the reload finishes
- **AND** the Refresh button returns when the reload finishes

#### Scenario: No overlapping reloads
- **GIVEN** a reload is in progress
- **THEN** the Refresh button is unavailable until that reload finishes

### Requirement: Empty state
A view with nothing to show SHALL show, below the header and the views row, an empty state titled "Nothing to show yet" whose description names what the view will list. While the Changes view shows the focused worktree's changes and there is nowhere to read them from, the description SHALL say why instead: "Open a worktree to see its changes.", "This worktree has no openspec folder." or "Changes in remote worktrees can't be read yet."

#### Scenario: Empty state on first show
- **GIVEN** the person chose the worktree's changes
- **AND** the Archive button is off
- **AND** the focused worktree's `openspec/changes` folder holds no active change
- **WHEN** the panel is shown for the first time after Orca starts, and its first read finishes
- **THEN** an empty state titled "Nothing to show yet" appears below the views row, with the description "Active changes will show up here."

#### Scenario: Empty state for each view
- **WHEN** the selected view has nothing to show
- **THEN** an empty state titled "Nothing to show yet" appears below the views row
- **AND** its description reads "Active changes will show up here." for Changes, unless the Archive button is on or it says why there is nothing to read, and "Specs will show up here." for Specs

#### Scenario: Empty state with the Archive button on
- **GIVEN** the Archive button is on
- **WHEN** the Changes view has no active change and no archived one to show
- **THEN** its empty state's description reads "Active and archived changes will show up here.", unless it says why there is nothing to read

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

### Requirement: Views
The panel SHALL show two views, Changes and Specs, in that order, as a row under the header, or under the title row while one shows there, and SHALL show the selected view's content below that row. The panel SHALL open on Changes. While a change's page shows, the views row and the selected view's content SHALL be hidden, and closing the page SHALL show them again with Changes selected.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows "Changes" and "Specs", in that order, and no other view
- **AND** Changes is the selected view and its content shows below the row

#### Scenario: Switching views
- **GIVEN** Changes is the selected view
- **WHEN** the person presses "Specs"
- **THEN** Specs becomes the selected view and its content replaces the Changes content

#### Scenario: A change's page
- **GIVEN** Changes is the selected view
- **WHEN** the person opens a change's page
- **THEN** the views row and the Changes content no longer show
- **AND** closing the page shows them again, with Changes selected

#### Scenario: Under a title row
- **GIVEN** a title row shows under the header, such as "Sample changes"
- **WHEN** the panel is shown
- **THEN** the views row comes directly under the title row

### Requirement: Selected view marking
The selected view's item SHALL be filled and its label shown at full strength, while the other view's label SHALL be muted. The two items SHALL share the row's width equally, and a label that does not fit SHALL be shortened with an ellipsis rather than wrap.

#### Scenario: Marking the selected view
- **GIVEN** Specs is the selected view
- **WHEN** the views row is shown
- **THEN** the Specs item is filled
- **AND** the "Changes" label is muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the two labels
- **WHEN** the views row is shown
- **THEN** each item keeps an equal share of the row
- **AND** a label that does not fit ends in an ellipsis on a single line

### Requirement: Fixed views
The views row SHALL stay under the header, at the top of the panel, while the content below it scrolls.

#### Scenario: Scrolling a long view
- **GIVEN** the selected view's content is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header and the views row stay visible at the top of the panel
- **AND** only the view's content moves
