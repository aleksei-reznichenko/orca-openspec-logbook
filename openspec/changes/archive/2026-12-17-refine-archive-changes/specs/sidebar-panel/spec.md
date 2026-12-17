# Spec Delta

## MODIFIED Requirements

### Requirement: Views
The panel SHALL show three tabs, Active, Archived and Specs, in that order, as a row under the header, or under the title row while one shows there, and SHALL show the selected tab's content below that row, from its top. Active lists the active changes and Archived the archived ones, never both; the two together are the Changes view. While a change's page shows, the tabs and the selected tab's content SHALL be hidden, and closing the page SHALL show them again with the same tab selected.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows "Active", "Archived" and "Specs", in that order, and no other tab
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
- **GIVEN** a title row shows under the header, such as "Sample changes"
- **WHEN** the panel is shown
- **THEN** the tabs come directly under the title row

### Requirement: Selected view marking
The selected tab SHALL be filled and its label shown at full strength, while the other tabs' labels SHALL be muted. Each tab SHALL be as wide as its label needs, plus an equal share of the room left. When the labels don't all fit, the longer ones SHALL be shortened first, with an ellipsis rather than by wrapping. The tabs SHALL keep their places when the changes button at the row's end comes or goes.

#### Scenario: Marking the selected view
- **GIVEN** the Specs tab is selected
- **WHEN** the tabs are shown
- **THEN** the Specs tab is filled
- **AND** the "Active" and "Archived" labels are muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the three labels
- **WHEN** the tabs are shown
- **THEN** they stay on one row, each label on a single line
- **AND** "Archived", the longest label, ends in an ellipsis before "Active" and "Specs" are shortened

#### Scenario: Without the changes button
- **GIVEN** the Active tab lists changes, so the row ends with the changes button
- **WHEN** the person presses "Specs"
- **THEN** the button no longer shows
- **AND** each tab keeps its place and its width

### Requirement: Fixed views
The tabs SHALL stay under the header, at the top of the panel, with any title row above them and any dashboard right below them, while the content below those scrolls.

#### Scenario: Scrolling a long view
- **GIVEN** the selected tab's list is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header, the title row, the tabs and the dashboard stay visible at the top of the panel
- **AND** only the list moves

## ADDED Requirements

### Requirement: Remembered tab
The panel SHALL open on the Active tab until the person first presses another one. From then on it SHALL open on the tab the person chose last, across panel reloads and Orca restarts. One choice SHALL cover both the sample changes and the worktree's changes.

#### Scenario: First show
- **GIVEN** the person has never pressed a tab
- **WHEN** the panel is shown
- **THEN** the Active tab is selected

#### Scenario: After a restart
- **GIVEN** the person left the Archived tab selected
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Archived tab is selected

#### Scenario: Switching the data
- **GIVEN** the Archived tab lists the archived sample changes
- **WHEN** the person switches to the worktree's changes
- **THEN** the Archived tab stays selected

### Requirement: Empty states
A tab with nothing to show SHALL show, below the tabs, an empty state that says so and names what the tab will list. On the Active and Archived tabs, a button under that text SHALL select the other of the two.

#### Scenario: An empty list on first show
- **GIVEN** the person chose the worktree's changes, and the Active tab is selected
- **AND** the focused worktree's `openspec/changes` folder holds no active change
- **WHEN** the panel is shown for the first time after Orca starts, and its first read finishes
- **THEN** an empty state titled "No active changes" appears below the tabs, with the description "New changes will show up here."

#### Scenario: Each tab's empty state
- **WHEN** the selected tab has nothing to show, and there is somewhere to read changes from
- **THEN** the Active tab's empty state reads "No active changes" and "New changes will show up here.", over a button reading "Archived changes"
- **AND** the Archived tab's reads "No archived changes" and "Changes you archive will show up here.", over a button reading "Active changes"
- **AND** the Specs tab's reads "Nothing to show yet" and "Specs will show up here.", with no button

#### Scenario: To the other list
- **GIVEN** the Active tab shows its empty state
- **WHEN** the person presses "Archived changes" in it
- **THEN** the Archived tab is selected, as it is when the person presses the tab itself

#### Scenario: After a reload
- **GIVEN** the selected tab has nothing to show
- **WHEN** a reload finishes and the tab still has nothing to show
- **THEN** the panel shows the same empty state

#### Scenario: A tab with content
- **WHEN** the selected tab has something to show
- **THEN** no empty state appears

### Requirement: Nowhere to read changes from
While the focused worktree's changes show and there is nowhere to read them from, the Active and Archived tabs SHALL both show an empty state titled "Nothing to show yet" that says why, with no button: "Open a worktree to see its changes.", "This worktree has no openspec folder." or "Changes in remote worktrees can't be read yet."

#### Scenario: No worktree focused
- **GIVEN** the worktree's changes show, on the Active or the Archived tab
- **WHEN** Orca focuses no worktree
- **THEN** the tab's empty state reads "Open a worktree to see its changes."

#### Scenario: No openspec folder
- **GIVEN** the worktree's changes show, on the Active or the Archived tab
- **WHEN** a read finds no `openspec` folder in the focused worktree
- **THEN** the tab's empty state reads "This worktree has no openspec folder."

#### Scenario: A remote worktree
- **GIVEN** the worktree's changes show, on the Active or the Archived tab
- **WHEN** Orca focuses a worktree on another machine, such as one reached over SSH
- **THEN** the tab's empty state reads "Changes in remote worktrees can't be read yet."

## REMOVED Requirements

### Requirement: Empty state
**Reason**: It gave every view the same title and changed its text with the Archive button, which is gone. Each tab now says what it lacks in its own words, and an empty list offers the other one.
**Migration**: See "Empty states" for each tab's text and button, and "Nowhere to read changes from" for the reasons there is nothing to read, whose texts stay as they were.
