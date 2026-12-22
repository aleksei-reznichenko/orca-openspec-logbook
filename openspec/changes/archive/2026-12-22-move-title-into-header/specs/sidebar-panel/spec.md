# Spec Delta

## ADDED Requirements

### Requirement: Title and Refresh in the header
The panel SHALL show a header at its top. It SHALL start with the title row of what shows, the one above the tabs (see "Title row above the tabs") or a change's (see `change-page`), and an icon-only Refresh button SHALL end the title's line. Where there is no title to show, the header SHALL show its buttons alone, in the same place. The panel SHALL NOT show its own name: "OpenSpec Logbook" SHALL show in it only as the sample project's name.

#### Scenario: Header contents
- **GIVEN** Orca focuses the worktree "open-change-view" and its changes show
- **WHEN** the Active tab shows
- **THEN** the panel's first line starts with "open-change-view", then a "Workspace" badge
- **AND** an icon-only Refresh button sits at the right end of the same line

#### Scenario: No plugin name
- **WHEN** the panel shows the worktree's changes, a change's page or the component gallery
- **THEN** "OpenSpec Logbook" shows nowhere in the panel

#### Scenario: No title to show
- **GIVEN** the panel shows its developer tools
- **WHEN** the person switches to the component gallery
- **THEN** the header shows its buttons alone, where they were beside the title
- **AND** the gallery comes right under the header

#### Scenario: Refresh button name
- **WHEN** the person hovers over or focuses the Refresh button
- **THEN** its tooltip and accessible name read "Refresh"

## MODIFIED Requirements

### Requirement: Title row above the tabs
While the tabs show, the header SHALL start with a title row, above the tabs: the focused worktree's name, or its branch when it has no name of its own, or "OpenSpec Logbook", the name of the sample project, while the sample changes show, then a "Workspace" badge. The name and the badge SHALL stay on one line: a long name SHALL be shortened with an ellipsis, with the badge kept in view right after it. While the worktree's changes show and no worktree is known, there SHALL be no title row.

#### Scenario: A worktree's changes
- **GIVEN** Orca focuses the worktree "open-change-view" and its changes show
- **WHEN** the Active tab shows
- **THEN** the header reads "open-change-view", then a "Workspace" badge, above the tabs

#### Scenario: The sample changes
- **GIVEN** the sample changes show
- **WHEN** the Active tab shows
- **THEN** the title row reads "OpenSpec Logbook", then a "Workspace" badge

#### Scenario: A long name
- **GIVEN** a worktree whose name is longer than the title row has room for
- **WHEN** its changes show
- **THEN** the name is shortened with an ellipsis on a single line
- **AND** the "Workspace" badge shows in full right after it
- **AND** the Refresh button shows in full at the end of the same line

#### Scenario: No worktree known
- **GIVEN** the worktree's changes show and Orca hasn't named a focused worktree yet
- **WHEN** the panel shows
- **THEN** there is no title row, and the header shows its buttons alone, where they are beside a title
- **AND** the tabs come right under the header

### Requirement: Views
The panel SHALL show three tabs, Active, Archived and Specs, in that order, as a row right under the header, and SHALL show the selected tab's content below that row, from its top. Active lists the active changes and Archived the archived ones, never both; the two together are the Changes view. While a change's page shows, the tabs and the selected tab's content SHALL be hidden, and closing the page SHALL show them again with the same tab selected.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows the Active tab, named after its state (see "Active tab states"), then "Archived" and "Specs", and no other tab
- **AND** the Active tab is selected and its content shows below the row

#### Scenario: Switching views
- **GIVEN** the Active tab is selected, its list scrolled down
- **WHEN** the person presses "Archived"
- **THEN** the Archived tab is selected, and the archived changes show in place of the active ones
- **AND** their list shows from its top

#### Scenario: A change's page
- **GIVEN** the Archived tab is selected
- **WHEN** the person opens a change's page
- **THEN** the tabs and the Archived tab's content no longer show
- **AND** closing the page shows them again, with the Archived tab selected

#### Scenario: Under a title row
- **GIVEN** the header shows a title row, such as "open-change-view", with its facts under the name
- **WHEN** the panel is shown
- **THEN** the tabs come directly under those facts

### Requirement: Fixed views
The tabs SHALL stay right under the header, at the top of the panel, with any dashboard right below them, while the content below those scrolls.

#### Scenario: Scrolling a long view
- **GIVEN** the selected tab's list is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header with its title row, the tabs and the dashboard stay visible at the top of the panel
- **AND** only the list moves

## REMOVED Requirements

### Requirement: Panel header
**Reason**: It put the plugin's name in the header, alone on every view, in the look of Orca's Agents panel. The header now shows what the panel shows, a worktree or a change, so neither holds any more.
**Migration**: See "Title and Refresh in the header" for what the header shows; the Refresh button, its name and its size stay as they were. The plugin's name still shows as the tooltip of the panel's tab (see "Panel in the right sidebar").
