# Spec Delta

## MODIFIED Requirements

### Requirement: Title and Refresh in the header
The panel SHALL show a header at its top. It SHALL start with the title row of what shows, the one above the tabs (see "Title row above the tabs"), a change's (see `change-page`) or "About" (see `about-page`), and an icon-only Refresh button, then the About button (see `about-page`), SHALL end the title's line. Where there is no title to show, the header SHALL show its buttons alone, in the same place. Off the About page, "OpenSpec Logbook" SHALL show only as the sample project's name.

#### Scenario: Header contents
- **GIVEN** Orca focuses the worktree "open-change-view" and its changes show
- **WHEN** the Active tab shows
- **THEN** the panel's first line starts with "open-change-view", then a "Workspace" badge
- **AND** an icon-only Refresh button and, right after it, the (i) button sit at the right end of the same line

#### Scenario: No plugin name
- **WHEN** the panel shows the worktree's changes, a change's page or the component gallery
- **THEN** "OpenSpec Logbook" shows nowhere in the panel

#### Scenario: No title to show
- **GIVEN** the About page shows its developer tools
- **WHEN** the person switches to the component gallery
- **THEN** the header shows its buttons alone, where they are beside a title
- **AND** the gallery comes right under the header

#### Scenario: Refresh button name
- **WHEN** the person hovers over or focuses the Refresh button
- **THEN** its tooltip and accessible name read "Refresh"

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
- **AND** the header's buttons show in full at the end of the same line

#### Scenario: No worktree known
- **GIVEN** the worktree's changes show and Orca hasn't named a focused worktree yet
- **WHEN** the panel shows
- **THEN** there is no title row, and the header shows its buttons alone, where they are beside a title
- **AND** the tabs come right under the header

### Requirement: Requested access
The plugin SHALL ask Orca for one capability, reading the person's projects and workspaces, and SHALL run its own code in a separate process to read the `openspec` folder of the worktree focused in Orca, and for what the About page shows and its buttons do (see `about-page`). That code SHALL change no file itself, and SHALL read no file outside that folder but the plugin's own.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval says that the plugin runs its own code in a separate process
- **AND** reading the person's projects and workspaces is the only capability it lists

#### Scenario: Reading the worktree
- **GIVEN** the worktree's changes show
- **WHEN** the panel reads them
- **THEN** no file in the worktree changes
- **AND** no file outside the worktree's `openspec` folder is read

#### Scenario: Checking versions
- **GIVEN** the person has pressed no install or update button
- **WHEN** the plugin checks which versions are installed and which release is the latest
- **THEN** the plugin and the timing hook stay as they are
- **AND** no file in the worktree changes
