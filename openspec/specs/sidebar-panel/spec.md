# sidebar-panel Specification

## Purpose
The OpenSpec panel in Orca's right sidebar: the place where people follow OpenSpec work without leaving Orca. This capability covers the panel's tab, header and Refresh control, the Changes, Archive and Specs views under the header, and each view's empty state. What the Changes view lists belongs to the `change-list` capability.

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
A view with nothing to show SHALL show, below the header and the views row, an empty state titled "Nothing to show yet" whose description names what the view will list.

#### Scenario: Empty state on first show
- **GIVEN** the panel has no active changes
- **WHEN** the panel is shown for the first time
- **THEN** an empty state titled "Nothing to show yet" appears below the views row, with the description "Active changes will show up here."

#### Scenario: Empty state for each view
- **WHEN** the selected view has nothing to show
- **THEN** an empty state titled "Nothing to show yet" appears below the views row
- **AND** its description reads "Active changes will show up here." for Changes, "Archived changes will show up here." for Archive and "Specs will show up here." for Specs

#### Scenario: Empty state after a reload
- **GIVEN** the selected view has nothing to show
- **WHEN** a reload finishes and the view still has nothing to show
- **THEN** the panel shows the same empty state

#### Scenario: A view with content
- **WHEN** the selected view has something to show
- **THEN** no empty state appears

### Requirement: No capabilities requested
The plugin SHALL request no Orca capabilities, so that approving it grants no access to the person's workspaces, agents, terminals, storage or settings.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval lists no capabilities

### Requirement: Views
The panel SHALL show three views, Changes, Archive and Specs, in that order, as a row directly under the header, and SHALL show the selected view's content below that row. The panel SHALL open on Changes. While a change's page shows, the views row and the selected view's content SHALL be hidden, and closing the page SHALL show them again with Changes selected.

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

### Requirement: Selected view marking
The selected view's item SHALL be filled and its label shown at full strength, while the other views' labels SHALL be muted. The three items SHALL share the row's width equally, and a label that does not fit SHALL be shortened with an ellipsis rather than wrap.

#### Scenario: Marking the selected view
- **GIVEN** Archive is the selected view
- **WHEN** the views row is shown
- **THEN** the Archive item is filled
- **AND** the "Changes" and "Specs" labels are muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the three labels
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
