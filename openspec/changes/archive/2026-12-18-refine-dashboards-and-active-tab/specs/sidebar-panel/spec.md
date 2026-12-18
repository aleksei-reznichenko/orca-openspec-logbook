# Spec Delta

## ADDED Requirements

### Requirement: Active tab states
The Active tab SHALL list the active changes in one of three states, and its label SHALL name the state it is in: "Active" lists every active change, "Todo" only those with an unchecked task, and "Done" only those with every task checked. A press on the Active tab while it is selected SHALL move it to the next state, from "Active" to "Todo", "Done" and "Active" again, and a press while another tab is selected SHALL select it in the state it was left in.

#### Scenario: What each state lists
- **GIVEN** three active changes: one with an unchecked task, one with every task checked and one without tasks
- **WHEN** the Active tab is on "Active", "Todo" and "Done" in turn
- **THEN** "Active" lists all three, in their order
- **AND** "Todo" lists only the change with an unchecked task
- **AND** "Done" lists only the change with every task checked

#### Scenario: Stepping through the states
- **GIVEN** the Active tab is selected and reads "Todo"
- **WHEN** the person presses it three times
- **THEN** it reads "Done" after the first press, "Active" after the second and "Todo" after the third
- **AND** after each press it lists the changes of the state it reads

#### Scenario: From another tab
- **GIVEN** the person left the Active tab on "Done" and selected the Archived tab
- **WHEN** the person presses the Active tab
- **THEN** the Active tab is selected, still reading "Done"

### Requirement: Active tab's starting state
Until the person picks a state, the Active tab SHALL be on "Todo" while any active change has an unchecked task, and on "Active" otherwise, following each read. A state the person picks, by pressing the tab or the button of one of its empty states, SHALL stay through later reads until the panel is hidden or reloaded, when the tab starts from that default again.

#### Scenario: Opening on the changes to do
- **GIVEN** the person hasn't picked a state, and an active change has an unchecked task
- **WHEN** the panel is shown
- **THEN** the Active tab reads "Todo"

#### Scenario: Nothing left to do
- **GIVEN** the person hasn't picked a state, and no active change has an unchecked task: one has every task checked and the other has no tasks
- **WHEN** the panel is shown
- **THEN** the Active tab reads "Active" and lists both changes

#### Scenario: Following the reads
- **GIVEN** the person hasn't picked a state, and the Active tab reads "Todo" for the only change with an unchecked task
- **WHEN** a reload finds that change's last task checked
- **THEN** the tab reads "Active"
- **AND** it reads "Todo" again once a later reload finds a change with an unchecked task

#### Scenario: A picked state
- **GIVEN** the person moved the Active tab to "Done"
- **WHEN** later reloads find changes added and tasks checked
- **THEN** the tab still reads "Done"
- **AND** the next time the panel is shown, the tab starts from its default again

## MODIFIED Requirements

### Requirement: Views
The panel SHALL show three tabs, Active, Archived and Specs, in that order, as a row under the header, or under the title row while one shows there, and SHALL show the selected tab's content below that row, from its top. Active lists the active changes and Archived the archived ones, never both; the two together are the Changes view. While a change's page shows, the tabs and the selected tab's content SHALL be hidden, and closing the page SHALL show them again with the same tab selected.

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
- **GIVEN** a title row shows under the header, such as "Sample changes"
- **WHEN** the panel is shown
- **THEN** the tabs come directly under the title row

### Requirement: Empty states
A tab with nothing to show SHALL show, below the tabs, an empty state that says so and names what the tab will list. Without changes of their kind, the Active tab, in any state, and the Archived tab SHALL each show a button under that text that selects the other of the two. When there are active changes but none for the Active tab's state, its empty state SHALL say so, over a button that moves the tab to "Active".

#### Scenario: An empty list on first show
- **GIVEN** the person chose the worktree's changes, and the Active tab is selected
- **AND** the focused worktree's `openspec/changes` folder holds no active change
- **WHEN** the panel is shown for the first time after Orca starts, and its first read finishes
- **THEN** an empty state titled "No active changes" appears below the tabs, with the description "New changes will show up here."

#### Scenario: Each tab's empty state
- **GIVEN** there is somewhere to read changes from, but no active or archived change
- **WHEN** each tab is selected in turn
- **THEN** the Active tab's empty state reads "No active changes" and "New changes will show up here.", over a button reading "Archived changes", in any of the tab's states
- **AND** the Archived tab's reads "No archived changes" and "Changes you archive will show up here.", over a button reading "Active changes"
- **AND** the Specs tab's reads "Nothing to show yet" and "Specs will show up here.", with no button

#### Scenario: To the other list
- **GIVEN** the Active tab shows "No active changes"
- **WHEN** the person presses "Archived changes" in it
- **THEN** the Archived tab is selected, as it is when the person presses the tab itself

#### Scenario: After a reload
- **GIVEN** the selected tab has nothing to show
- **WHEN** a reload finishes and the tab still has nothing to show
- **THEN** the panel shows the same empty state

#### Scenario: A tab with content
- **WHEN** the selected tab has something to show
- **THEN** no empty state appears

#### Scenario: Nothing to do
- **GIVEN** two active changes, one with every task checked and one without tasks
- **WHEN** the person moves the Active tab to "Todo"
- **THEN** an empty state reads "Nothing to do" and "Changes show up here while they have unchecked tasks.", over a button reading "Active changes"

#### Scenario: Nothing done yet
- **GIVEN** active changes, none with every task checked
- **WHEN** the person moves the Active tab to "Done"
- **THEN** an empty state reads "Nothing done yet" and "Changes show up here once all their tasks are checked.", over a button reading "Active changes"

#### Scenario: Back to every active change
- **GIVEN** the Active tab shows "Nothing to do" or "Nothing done yet"
- **WHEN** the person presses "Active changes" in it
- **THEN** the tab reads "Active" and lists every active change

### Requirement: Selected view marking
The selected tab SHALL be filled and its label shown at full strength, while the other tabs' labels SHALL be muted. Each tab SHALL be as wide as its label needs, plus an equal share of the room left. When the labels don't all fit, the longer ones SHALL be shortened first, with an ellipsis rather than by wrapping. The tabs SHALL keep their places when the changes button at the row's end comes or goes.

#### Scenario: Marking the selected view
- **GIVEN** the Specs tab is selected
- **WHEN** the tabs are shown
- **THEN** the Specs tab is filled
- **AND** the Active tab's label and "Archived" are muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the three labels
- **WHEN** the tabs are shown
- **THEN** they stay on one row, each label on a single line
- **AND** "Archived", the longest label, ends in an ellipsis before the Active tab's label and "Specs" are shortened

#### Scenario: Without the changes button
- **GIVEN** the Active tab lists changes, so the row ends with the changes button
- **WHEN** the person presses "Specs"
- **THEN** the button no longer shows
- **AND** each tab keeps its place and its width
