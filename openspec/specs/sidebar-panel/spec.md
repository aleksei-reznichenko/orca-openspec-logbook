# sidebar-panel Specification

## Purpose
The OpenSpec panel in Orca's right sidebar: the place where people follow OpenSpec work without leaving Orca. This capability covers the panel's tab, header, Refresh control and empty state.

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
The panel SHALL show an empty state below the header, titled "Nothing to show yet".

#### Scenario: Empty state on first show
- **WHEN** the panel is shown for the first time
- **THEN** an empty state titled "Nothing to show yet" appears below the header

#### Scenario: Empty state after a reload
- **WHEN** a reload finishes
- **THEN** the panel shows the same empty state

### Requirement: No capabilities requested
The plugin SHALL request no Orca capabilities, so that approving it grants no access to the person's workspaces, agents, terminals, storage or settings.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval lists no capabilities
