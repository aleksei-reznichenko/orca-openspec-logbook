# sidebar-panel Specification

## Purpose
The OpenSpec panel in Orca's right sidebar: the place where people follow OpenSpec work without leaving Orca. This capability covers the panel's own tab in the sidebar, its header and Refresh control, the Active, Archived and Specs tabs under the header, and each tab's empty state. What the Active and Archived tabs list belongs to the `change-list` capability.

## Requirements

### Requirement: Panel in the right sidebar
The plugin SHALL add a panel titled "OpenSpec Logbook" to Orca's right sidebar, opened from its own tab in the sidebar's activity bar.

#### Scenario: Opening the panel from its tab
- **WHEN** the person selects the OpenSpec Logbook tab in the right sidebar's activity bar
- **THEN** Orca shows the OpenSpec Logbook panel in the right sidebar

#### Scenario: Tab tooltip
- **WHEN** the person hovers over the OpenSpec Logbook tab
- **THEN** the tooltip reads "OpenSpec Logbook"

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

### Requirement: Fixed header
The panel's header SHALL stay at the top of the panel while the content below it scrolls.

#### Scenario: Scrolling content taller than the panel
- **GIVEN** the content below the header is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header stays visible at the top of the panel
- **AND** only the content below the header moves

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

### Requirement: Note under the workspace's name
While the tabs show over the worktree's changes, the header SHALL show the focused workspace's note (see `panel-data`) under its name and badge, in full color and in smaller text than the name, and the facts, muted, right after it in the same paragraph, apart by " · ". The note SHALL go on to further lines where it doesn't fit on one. A workspace without a note SHALL show its facts right under its name, and nothing in the note's place.

#### Scenario: A workspace with a note
- **GIVEN** Orca focuses the workspace "OSLB-6", whose note is "Payment retries"
- **WHEN** the Active tab shows
- **THEN** the header shows "OSLB-6" and a "Workspace" badge, under them "Payment retries", in full color, and on the same line " · " and the facts, muted

#### Scenario: Each tab
- **GIVEN** the focused workspace has a note
- **WHEN** the person selects Active, Archived and Specs in turn
- **THEN** the note shows under the workspace's name over each of them

#### Scenario: A note longer than a line
- **GIVEN** a panel 280px wide and a workspace whose note has 80 characters
- **WHEN** the Active tab shows
- **THEN** the whole note shows on several lines
- **AND** the name, its badge and the header's buttons stay on the first line

#### Scenario: A workspace without a note
- **GIVEN** the Notes field of the focused workspace is empty
- **WHEN** the Active tab shows
- **THEN** its facts show right under its name, starting with a capital, with no empty line between them

#### Scenario: Nowhere to read changes from
- **GIVEN** the focused workspace has a note and no `openspec` folder
- **WHEN** the Active tab shows
- **THEN** the note shows under the workspace's name, over the tab's empty state

#### Scenario: A change's page
- **GIVEN** the focused workspace has a note
- **WHEN** the person opens a change's page
- **THEN** the note doesn't show there, and the change's goal and facts show as for any workspace

#### Scenario: The sample changes
- **GIVEN** the focused workspace has a note
- **WHEN** the sample changes show
- **THEN** the title row reads "OpenSpec Logbook" with its facts under it, and the note doesn't show

#### Scenario: Scrolling the list
- **GIVEN** the focused workspace has a note, and the list is longer than the panel is tall
- **WHEN** the person scrolls the list
- **THEN** the note stays in place with the header

### Requirement: Facts under the title row
Under the title row's name and badge, after a note if any, the panel SHALL show muted facts, apart by " · ": the focused worktree's branch where the title shows another name, how many changes are active once read, how many are archived once the archive is read, then when the changes were last synced, or the sample changes loaded (see `panel-data`). A fact the panel doesn't know yet SHALL be left out; with none, none SHALL show.

#### Scenario: A worktree whose archive hasn't been read
- **GIVEN** Orca focuses the worktree "open-change-view", on the branch "aleksei/open-change-view", with 2 active changes
- **AND** the panel read them at 14:32 and hasn't read the archive yet
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "Branch aleksei/open-change-view · 2 active · synced 14:32"

#### Scenario: The archive read
- **GIVEN** that worktree has 25 archived changes
- **WHEN** the person opens the Archived tab and the archive is read
- **THEN** the line reads "Branch aleksei/open-change-view · 2 active · 25 archived · synced 14:32", where 14:32 is when the active changes were last synced

#### Scenario: A worktree named after its branch
- **GIVEN** the focused worktree has no name of its own, so the title shows its branch "main"
- **WHEN** its changes show
- **THEN** the line under the title doesn't name the branch again

#### Scenario: The sample changes
- **GIVEN** the sample changes show, 5 active and 4 archived, loaded at 11:53
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "5 active · 4 archived · loaded 11:53", with no branch

#### Scenario: After a note
- **GIVEN** the focused worktree "OSLB-6", on the branch "aleksei/OSLB-6", has the note "Payment retries" and 2 active changes, last synced at 14:32
- **WHEN** the Active tab shows
- **THEN** the text under the title reads, with no capital after the note, "Payment retries · branch aleksei/OSLB-6 · 2 active · synced 14:32"

### Requirement: Width of the lines under a title
What the header shows under a title, the workspace's note and the facts under the title row above the tabs, and a change's goal and facts (see `change-page`), SHALL start where the title's text starts and go on, under the header's buttons too, as far as the middle of the last one, half its width before the panel's right edge. It SHALL wrap where it doesn't fit.

#### Scenario: Facts of a worktree
- **GIVEN** a panel 280px wide and a worktree whose facts don't fit on one line
- **WHEN** the Active tab shows
- **THEN** the facts take two lines from the panel's left edge, both of which can run under the header's buttons, up to the middle of the last one
- **AND** the title, its badge and the header's buttons stay on the first line

#### Scenario: A change's page
- **GIVEN** the page of a change with a goal
- **WHEN** the page shows
- **THEN** the goal and the facts start under the change's name, not under the back button, and go on to under the middle of the header's last button

#### Scenario: A workspace's note
- **GIVEN** a panel 280px wide and a workspace whose note has 80 characters
- **WHEN** the Active tab shows
- **THEN** the note and the facts take several lines from the panel's left edge, each up to the middle of the header's last button at most

### Requirement: Refresh progress
Pressing Refresh SHALL reload the panel's content and, until that reload finishes, show a busy indicator in place of the Refresh button.

#### Scenario: Pressing Refresh
- **WHEN** the person presses Refresh
- **THEN** a busy indicator replaces the Refresh button until the reload finishes
- **AND** the Refresh button returns when the reload finishes

#### Scenario: No overlapping reloads
- **GIVEN** a reload is in progress
- **THEN** the Refresh button is unavailable until that reload finishes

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

### Requirement: Requested access
The plugin SHALL ask Orca for four capabilities: reading the person's projects and workspaces, their agents' status and the list of their past sessions, and changing workspaces, which it SHALL use only to show a session (see `sessions`). It SHALL run its own code in a separate process to read the focused worktree's `openspec` folder and note, and for the About page (see `about-page`). That code SHALL change no file itself, and SHALL read no file outside that folder but the plugin's own.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval says that the plugin runs its own code in a separate process
- **AND** the only capabilities it lists are reading the person's projects and workspaces, reading their agents' status, reading the list of their past sessions, and changing workspaces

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

#### Scenario: Reading the note
- **GIVEN** the focused workspace has a note (see `panel-data`)
- **WHEN** the panel reads it
- **THEN** the note stays as it is in Orca, and no file in the worktree changes
- **AND** the approval that Orca asks for lists no capability for it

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

### Requirement: Remembered tab
The panel SHALL open on the Active tab until the person first presses another one. From then on it SHALL open on the tab the person chose last, across panel reloads and Orca restarts. The choice SHALL be kept separately for the sample changes and for each worktree: the panel SHALL show the tab chosen last for the changes that show, and the Active tab for changes the person never chose a tab for.

#### Scenario: First show
- **GIVEN** the person has never pressed a tab
- **WHEN** the panel is shown
- **THEN** the Active tab is selected

#### Scenario: After a restart
- **GIVEN** the person left the Archived tab selected
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Archived tab is selected

#### Scenario: Switching the data
- **GIVEN** the Archived tab lists the archived sample changes, and the person never chose a tab for the worktree's changes
- **WHEN** the person switches to the worktree's changes
- **THEN** the Active tab is selected
- **AND** switching back to the sample changes selects the Archived tab again

#### Scenario: Another worktree focused
- **GIVEN** the person left the Archived tab selected in "main" and the Specs tab in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Specs tab is selected
- **AND** when Orca focuses "main" again, the Archived tab is selected and its archived changes are read at once

#### Scenario: A worktree with no choice yet
- **GIVEN** the person left the Archived tab selected in "main", and never chose a tab in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Active tab is selected

### Requirement: Selected view marking
The selected tab SHALL be filled and its label shown at full strength and bold, while the other tabs' labels SHALL be muted. Each tab SHALL be as wide as its label needs, plus an equal share of the room left. When the labels don't all fit, the longer ones SHALL be shortened first, with an ellipsis rather than by wrapping. The tabs SHALL keep their places when the changes button at the row's end comes or goes.

#### Scenario: Marking the selected view
- **GIVEN** the Specs tab is selected
- **WHEN** the tabs are shown
- **THEN** the Specs tab is filled, its label bold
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

### Requirement: Fixed views
The tabs SHALL stay right under the header, at the top of the panel, with any dashboard right below them, while the content below those scrolls.

#### Scenario: Scrolling a long view
- **GIVEN** the selected tab's list is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header with its title row, the tabs and the dashboard stay visible at the top of the panel
- **AND** only the list moves
