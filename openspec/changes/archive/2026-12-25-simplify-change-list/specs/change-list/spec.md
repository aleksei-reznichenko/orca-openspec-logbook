# Spec Delta

## ADDED Requirements

### Requirement: What a change's details hold
A change's details in a list SHALL hold its goal and its days: the day it was created and, for an archived change, how many days it stayed open, in the words of its page's header (see change-page's "Facts under a change's name"). A change with tasks and none of these SHALL show "No goal recorded.", muted. Nothing else SHALL show but "No tasks yet." for a change without tasks: all the rest is on the change's page alone.

#### Scenario: A change under way
- **GIVEN** an active change with the goal "Read changes in the worker", created on Dec 14, with a timing log, 4 artifacts and 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** "Read changes in the worker · created Dec 14" shows under its row, and nothing more
- **AND** no progress row, time, count of artifacts, artifact strip or task group shows

#### Scenario: A change without a goal
- **GIVEN** a change without a goal, created on Dec 14
- **WHEN** the person shows its details
- **THEN** "Created Dec 14" shows under its row, and nothing more

#### Scenario: An archived change
- **GIVEN** the archived change "2026-12-17-tidy-up" with the goal "Tidy up", created on Dec 14, with every task checked
- **WHEN** the person shows its details
- **THEN** "Tidy up · created Dec 14 · archived after 3 days" shows under its row, and nothing more

#### Scenario: Not when it was synced
- **GIVEN** an active change whose page's header ends with "4/4 artifacts · synced 14:32"
- **WHEN** the person shows its details in the list
- **THEN** they show neither

#### Scenario: A view chosen on the page
- **GIVEN** the person chose the Spent view on the page of "add-data-worker" and opened its groups before
- **WHEN** the person goes back and shows the details of "add-data-worker"
- **THEN** they hold its goal and its days, as before

#### Scenario: Nothing to say
- **GIVEN** a change with tasks, but no goal and no creation date
- **WHEN** the person shows its details
- **THEN** "No goal recorded." shows under its row, muted

### Requirement: Guide under an open change
While a change's details show, in the Active or the Archived list, a guide SHALL run under the change's details button: a vertical line, 1px wide and in the color of the panel's dividers, under the middle of the button. It SHALL run from right under the change's row to the end of the last row of its details.

#### Scenario: An open change
- **GIVEN** an active change with a goal, whose details show
- **WHEN** the list is shown
- **THEN** a line runs under the middle of its details button, from right under its row to the end of its goal and its days
- **AND** the line ends before the divider that ends the change's details

#### Scenario: Nothing open
- **GIVEN** a change whose details are hidden
- **WHEN** the list is shown
- **THEN** no line runs under its details button

#### Scenario: Several changes open
- **GIVEN** two changes whose details show
- **WHEN** the list is shown
- **THEN** each change's line runs along its own details and ends before the divider after them

#### Scenario: A change without tasks
- **GIVEN** a change without tasks whose details show
- **WHEN** the list is shown
- **THEN** its line runs to the end of "No tasks yet."

#### Scenario: An archived change
- **GIVEN** an archived change whose details show
- **WHEN** the Archived tab is shown
- **THEN** a line runs under its details button along its details, as under an active change's

#### Scenario: Under the dashboard's first line
- **GIVEN** the Active tab lists a change whose details show
- **WHEN** it is shown
- **THEN** the change's line is in the column of the dashboard's first line

## MODIFIED Requirements

### Requirement: Changes without tasks
When a change has no tasks, its details SHALL show the line "No tasks yet.", muted, after its goal and its days if it has any.

#### Scenario: A change with only a proposal
- **GIVEN** a change that has a proposal but no task list, no goal and no creation date
- **WHEN** the person shows its details
- **THEN** the details show "No tasks yet." alone

### Requirement: Count progress line
Each count, a change's in the lists and a group's on the change's page alike, SHALL be followed by a progress line filled to the share of its tasks that are checked. The line SHALL be empty while no task is checked and full once every task is checked. While some but not all tasks are checked, it SHALL be neither empty nor full. The line's accessible name SHALL read "<checked> of <total> tasks done".

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** its count "2/11" is followed by a line filled to 18%
- **AND** the line's accessible name reads "2 of 11 tasks done"

#### Scenario: Nothing checked
- **GIVEN** a group with 0 of its 4 tasks checked
- **WHEN** its row is shown
- **THEN** its count "4" is followed by an empty line
- **AND** the line's accessible name reads "0 of 4 tasks done"

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** its count "16" is followed by a full line

#### Scenario: One task of many checked
- **GIVEN** a change with 1 of its 300 tasks checked
- **WHEN** its row is shown
- **THEN** its line is not empty

#### Scenario: One task of many left
- **GIVEN** a change with 299 of its 300 tasks checked
- **WHEN** its row is shown
- **THEN** its line is not full

### Requirement: Progress line colors
A progress line of a change or a group, active or archived, SHALL be filled in the warning color while some of its tasks are unchecked, and in the theme's accent color once every task is checked.

#### Scenario: Tasks left
- **GIVEN** an active change and an archived one, each with 3 of its 5 tasks checked: 2 of 2 in its first group, and 1 of 3 in its second
- **WHEN** their rows and their pages are shown
- **THEN** each change's own line, its progress row's and its second group's are partly filled, in the warning color
- **AND** its first group's line is full, in the accent color

#### Scenario: Every task checked
- **GIVEN** an active change and an archived one, each with every task checked
- **WHEN** their rows and their pages are shown
- **THEN** their lines, their groups' and their progress rows' are full, in the accent color

### Requirement: Progress lines in one column
The progress lines of the changes' counts in a list SHALL sit in one column, right before the open buttons at the list's right edge, so counts of different lengths end at the same place. On a change's page, whose groups have no open buttons, the groups' progress lines SHALL sit at the right edge, in the column of the tasks' details expanders.

#### Scenario: Progress lines lined up
- **GIVEN** three changes showing "2/11", "16" and "4", one of them with its details shown
- **WHEN** the list is shown
- **THEN** the three counts' progress lines line up in one column
- **AND** the changes' open buttons line up in the next one, at the right edge

#### Scenario: On a change's page
- **GIVEN** a change with an open group
- **WHEN** its page shows
- **THEN** its groups' progress lines line up at the right edge
- **AND** the open group's tasks' details expanders sit in that same column

### Requirement: A change's goal under its row
While a change's details show in a list, they SHALL start with the change's goal, muted, where its name starts, with its days right after it in the same paragraph, apart by " · ", as in its page's header. The goal SHALL show in full, on lines that go as far as the middle of the open button that ends the change's row. A change's row SHALL not show the goal while its details are hidden.

#### Scenario: Showing a change's details
- **GIVEN** the change "add-data-worker", whose goal is "Read changes in the worker" and whose details are hidden
- **WHEN** the person presses its details button
- **THEN** a text that starts with "Read changes in the worker" shows right under its row

#### Scenario: Details hidden
- **GIVEN** a change with a goal, whose details show
- **WHEN** the person presses its details button
- **THEN** the goal goes with the details, and the row alone is left, as for a change without a goal

#### Scenario: A goal longer than a line
- **GIVEN** a panel 280px wide and a change whose goal has 80 characters
- **WHEN** its details show
- **THEN** the whole goal shows on several lines, each starting where the first does and ending before the middle of the row's open button, and nothing of it is cut

#### Scenario: A change without a goal
- **GIVEN** a change with tasks and no goal
- **WHEN** its details show
- **THEN** its days show where the goal would, starting with a capital

#### Scenario: An archived change
- **GIVEN** an archived change with a goal, on the Archived tab
- **WHEN** the person shows its details
- **THEN** they start with its goal

#### Scenario: Whichever view shows
- **GIVEN** a change with a goal, whose page is on its Spent view
- **WHEN** the person goes back and shows its details
- **THEN** they start with its goal

### Requirement: Expander tooltips
Every button that shows or hides part of a list or of a change's page, a change's details button, a group's chevron and a task's details expander alike, SHALL show the tooltip "Expand" while what it shows is hidden and "Collapse" while it shows. Each button's accessible name SHALL stay as its own requirement gives it.

#### Scenario: A collapsed group
- **GIVEN** a collapsed group titled "1. Worker entry"
- **WHEN** the person points at its chevron
- **THEN** the tooltip reads "Expand"
- **AND** the chevron's accessible name reads "Expand 1. Worker entry"

#### Scenario: A change showing its details
- **GIVEN** a change named "add-data-worker" whose details show
- **WHEN** the person points at its details button
- **THEN** the tooltip reads "Collapse"
- **AND** the button's accessible name reads "Hide details for add-data-worker"

#### Scenario: A task's details expander
- **GIVEN** a task whose details are hidden
- **WHEN** the person shows its details and points at its expander
- **THEN** the tooltip reads "Collapse"

### Requirement: Archived change rows
The Archived tab SHALL show one row per archived change, in the same form as an active change's row: a details button, the name, the task count with its progress line, and an open button. The name SHALL leave out the archive date that starts the change's folder name, which the change's page shows (see change-page's "Archive date in the progress row"). The accessible names of the two buttons SHALL use the whole folder name.

#### Scenario: An archived change's row
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`, with 15 of its 15 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its row shows "show-actual-changes", with no date, then "15", a full progress line and an open button

#### Scenario: The details button's name
- **GIVEN** the archived change in the folder `2026-12-17-show-actual-changes`, whose details are hidden
- **WHEN** the person points at or focuses its details button
- **THEN** the button's accessible name reads "Show details for 2026-12-17-show-actual-changes"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the Archived tab is shown
- **THEN** its row shows the name "old-experiment"

#### Scenario: A long name
- **GIVEN** an archived change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name ends in an ellipsis, on a single line
- **AND** the task count and the open button keep their full width

#### Scenario: Showing its details
- **GIVEN** an archived change whose details are hidden
- **WHEN** the person presses its details button
- **THEN** its goal shows under its row, as an active change's does

#### Scenario: Opening its page
- **WHEN** the person presses an archived change's open button
- **THEN** the change's page opens

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`, and both with their details hidden
- **WHEN** the person shows the archived change's details
- **THEN** they show on the Archived tab
- **AND** the active change's details stay hidden on the Active tab

### Requirement: Changes button
While the Active or the Archived tab lists a change, the row of tabs SHALL end with the changes button, after a divider. While the details of any change listed there are hidden, a press SHALL show every one's, and while every one's show, it SHALL hide them all, however they were last shown or hidden. It SHALL leave the changes on the other tab as they are.

#### Scenario: Stepping through the changes
- **GIVEN** three active changes, the second of which has the first unchecked task, with only that change's details shown
- **WHEN** the person presses the changes button three times
- **THEN** the first press shows every active change's details
- **AND** the second press hides them all
- **AND** the third press shows every active change's details again

#### Scenario: Every task checked
- **GIVEN** two active changes with every task checked, whose details are hidden
- **WHEN** the person presses the changes button
- **THEN** both changes' details show

#### Scenario: Stepping through the archived changes
- **GIVEN** three archived changes, one of them with an unchecked task, whose details are all hidden
- **WHEN** the person presses the changes button on the Archived tab twice
- **THEN** the first press shows every archived change's details
- **AND** the second press hides them all

#### Scenario: Only archived changes
- **GIVEN** a worktree with no active change and six archived ones
- **WHEN** the person looks at the Active tab and then at the Archived one
- **THEN** the row of tabs ends with the changes button on the Archived tab
- **AND** it shows neither the button nor a divider on the Active tab

#### Scenario: Following the changes' own buttons
- **GIVEN** three active changes, whose details the person showed one by one with their own buttons
- **WHEN** the person presses the changes button
- **THEN** every change's details are hidden

#### Scenario: The other tab's changes
- **GIVEN** every active change's details show
- **WHEN** the person shows every archived change's details on the Archived tab and then hides them again
- **THEN** the active changes' details still show on the Active tab

### Requirement: Changes button's tooltip and name
The changes button's tooltip SHALL name what a press does next, "Expand all" or "Collapse all", and its accessible name SHALL read "Expand all changes" or "Collapse all changes".

#### Scenario: Tooltip and name
- **GIVEN** three active changes, with only the first incomplete one's details shown
- **WHEN** the person points at or focuses the changes button
- **THEN** its tooltip reads "Expand all"
- **AND** its accessible name reads "Expand all changes"

#### Scenario: A single change
- **GIVEN** one active change, with unchecked tasks and its details shown
- **WHEN** the person points at the changes button
- **THEN** its tooltip reads "Collapse all"

### Requirement: Times at the end of rows
While rows show busy times, a change's row with a busy time SHALL show it before its count, muted, then a dot, or alone without a count. On a change's page, a group's row SHALL show its tasks' busy times added up (see "A task's busy time") before its count in the same way, and a task's row its own busy time, muted, before its details expander. A row without one, or with one that rounds to 0 seconds, SHALL show none. Every list and change page SHALL share the choice.

#### Scenario: A change, a group and a task
- **GIVEN** the times show, and an archived change with 3 minutes 5 seconds of busy time and 2 of its 4 tasks checked, whose page shows a group "1. Work" with 2 of 3 tasks checked, of which task 1.1 has 1 minute and task 1.2 2 minutes 5 seconds of busy time
- **WHEN** the Archived tab shows, and then its page with that group open
- **THEN** the change's row ends with "3m · 2/4"
- **AND** the group's row ends with "3m · 2/3"
- **AND** task 1.1's row ends with "1m", task 1.2's with "2m", and task 1.3's with no time
- **AND** every time is muted

#### Scenario: A change without a log
- **GIVEN** the times show, and an active change with no timing log and a rough span of 3 days
- **WHEN** its row is shown
- **THEN** its row ends with its count alone, with no rough span

#### Scenario: Active changes
- **GIVEN** the person showed the times on the Archived tab, and an active change has a busy time of 1 hour 13 minutes and 16 tasks, all checked
- **WHEN** the person shows the Active tab
- **THEN** the active change's row ends with "1h 13m · 16"

### Requirement: Guides take no room
A guide SHALL take no room of its own: every row it runs beside SHALL keep its place, and the line SHALL run through the space before what each row shows, crossing no text, mark or button.

#### Scenario: Beside the rows
- **GIVEN** an active change with a goal, whose details show
- **WHEN** the list is shown
- **THEN** its goal and its days start to the right of the change's line, where the change's name starts

### Requirement: Choices for each worktree
The choices the panel remembers about changes, their details, groups and tasks' details, SHALL be kept separately for the sample changes and for each worktree. A change SHALL show the choices made for it among the changes that show, never those made for a change of the same name elsewhere.

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person collapsed its current group in "main"
- **WHEN** Orca focuses "show-actual-changes" and the person opens the page of "add-data-worker" there
- **THEN** that group is open, following the current-group rule
- **AND** when Orca focuses "main" again, the group is collapsed

#### Scenario: Sample and worktree changes
- **GIVEN** the person hid the details of the sample change "add-data-worker"
- **WHEN** the person switches to a worktree with a current change "add-data-worker"
- **THEN** its details show

### Requirement: Costs at the end of rows
While rows show costs, each change, group and task row SHALL show its cost where it would show its busy time: a change's own, a group's its tasks' added up and a task's its own (see panel-data's "Costs read with the changes"), written as "Costs in words" says, muted. A row without a cost SHALL show none.

#### Scenario: Costs at the end of rows
- **GIVEN** the costs show, and a change costing $4.20 with 2 of its 4 tasks checked, whose open group "1. Work" has 2 of its 3 tasks checked: task 1.1, costing $0.40, and task 1.2, costing $1.10
- **WHEN** its list shows, and then its page
- **THEN** the change's row ends with "$4 · 2/4"
- **AND** the group's row ends with "$2 · 2/3", task 1.1's with "$0.40" and task 1.2's with "$1"

### Requirement: List dashboard's values
"Spent" SHALL add up the busy times of the listed changes that have one, written as "Times in words" says, or read "–" when none has one, and their costs, as "Spent cell by what rows show" says. "Changes" SHALL count the listed changes with every task checked, of the changes the tab lists; on the Archived tab, the older ones left out of the list SHALL not count. "Tasks" SHALL count the listed changes' checked tasks, of all their tasks. Both SHALL count as "Dashboard counts" says.

#### Scenario: Every task checked
- **GIVEN** archived changes with 92 of their 92 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "92" under "Tasks", not in the warning color, with no number left

#### Scenario: A change without tasks
- **GIVEN** two active changes, one with every task checked and one without tasks
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "1/2" and "+1" under "Changes"

#### Scenario: Older changes left out
- **GIVEN** a worktree with 112 archived changes, of which the list shows 100, all with every task checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "100" under "Changes"
- **AND** "Spent" and "Tasks" count the 100 listed ones

#### Scenario: No archive date
- **GIVEN** a worktree whose only archived change is in the folder `old-experiment`, with no timing log and every task checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "–" under "Spent" and "1" under "Changes"

#### Scenario: Rough spans left out
- **GIVEN** two active changes, one with a timing log of 13 minutes and one with no log and a rough span of 3 days
- **WHEN** the Active tab is shown on "Active"
- **THEN** its dashboard shows "13m" under "Spent"

### Requirement: Tasks left in a list dashboard
A list dashboard's "Tasks" SHALL show in the warning color, with the number of unchecked tasks after "+" at the cell's right end in the same color, while any listed task is unchecked, and in the default color, alone, once every one is checked. Its "Changes" SHALL show so too, with the number of changes not done, while any listed change isn't done.

#### Scenario: Tasks left
- **GIVEN** archived changes with 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "6/8" under "Tasks" in the warning color, and "+2" in the same color

#### Scenario: On the Todo state
- **GIVEN** active changes listed on "Todo" with 2 of their 6 tasks checked
- **WHEN** the Active tab is on "Todo"
- **THEN** its dashboard shows "2/6" under "Tasks" in the warning color, and "+4" in the same color

### Requirement: Dashboard counts
A list dashboard's "Changes" and "Tasks", and a change dashboard's "Tasks", SHALL count as a change's row counts its tasks: the number alone, in the default color, once every one is done, else `<done>/<total>` in the warning color, with "+" and the number left at the cell's right end, small and in the same color. A count of nothing SHALL read "0".

#### Scenario: Some left
- **GIVEN** the Active tab lists 3 changes, 1 of them with every task checked, and 5 of their 9 tasks checked
- **WHEN** it is shown on "Active"
- **THEN** its dashboard shows "1/3" under "Changes" and "5/9" under "Tasks", both in the warning color
- **AND** "+2" and "+4" at the right ends of those cells, small and in the warning color too

#### Scenario: All done
- **GIVEN** the Active tab on "Done" lists 2 changes with 4 tasks, all checked
- **WHEN** it is shown
- **THEN** its dashboard shows "2" under "Changes" and "4" under "Tasks", with no number left

## REMOVED Requirements

### Requirement: Artifact strip
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Artifact strip" in `change-page`, which it moves to.

### Requirement: Change views
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Change views" in `change-page`, which it moves to.

### Requirement: Groups button in the list
**Reason**: The lists no longer show a change's task groups, so there is nothing for the button to step.
**Migration**: Open the change's page, whose strip ends with the same button (see change-page's "Expanding the change's groups").

### Requirement: Task groups
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Task groups" in `change-page`, which it moves to.

### Requirement: Task rows
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Task rows" in `change-page`, which it moves to.

### Requirement: Task details
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Task details" in `change-page`, which it moves to.

### Requirement: Full task text
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Full task text" in `change-page`, which it moves to.

### Requirement: Read-only checklist
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Read-only checklist" in `change-page`, which it moves to.

### Requirement: Changes without artifacts
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Changes without artifacts" in `change-page`, which it moves to.

### Requirement: Current group open
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Current group open" in `change-page`, which it moves to.

### Requirement: Opening and closing groups
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Opening and closing groups" in `change-page`, which it moves to.

### Requirement: Remembered group choices
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Remembered group choices" in `change-page`, which it moves to.

### Requirement: Changes button's next step
**Reason**: The step that showed the first incomplete change alone opened that change's current task group, which the lists no longer show.
**Migration**: See "Changes button", which now says what each press does. The first incomplete change still starts with its details shown.

### Requirement: An open task's time
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "An open task's time" in `change-page`, which it moves to.

### Requirement: Guides under open chevrons
**Reason**: It covered a change's details and its groups in one requirement, and the lists no longer show groups.
**Migration**: See "Guide under an open change" for the lists, and change-page's "Guides on a change's page" for the groups.

### Requirement: Remembered view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Remembered view" in `change-page`, which it moves to.

### Requirement: Spent view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Spent view" in `change-page`, which it moves to.

### Requirement: Spent amounts
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Spent amounts" in `change-page`, which it moves to.

### Requirement: Spent items
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Spent items" in `change-page`, which it moves to.

### Requirement: Unpriced time
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Unpriced time" in `change-page`, which it moves to.

### Requirement: Opening and closing phases
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Opening and closing phases" in `change-page`, which it moves to.

### Requirement: Remembered phase choices
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Remembered phase choices" in `change-page`, which it moves to.

### Requirement: Reading a change's time
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Reading a change's time" in `change-page`, which it moves to.

### Requirement: Spent entry
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Spent entry" in `change-page`, which it moves to.

### Requirement: Artifacts row
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Artifacts row" in `change-page`, which it moves to.

### Requirement: Phases button
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Phases button" in `change-page`, which it moves to.

### Requirement: Dividers under open groups and phases
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Dividers under open groups and phases" in `change-page`, which it moves to.

### Requirement: Nothing to open
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Nothing to open" in `change-page`, which it moves to.

### Requirement: What a Spent row's requests ran on
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "What a Spent row's requests ran on" in `change-page`, which it moves to.

### Requirement: Spent view's measure
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Spent view's measure" in `change-page`, which it moves to.

### Requirement: Wall time in the Spent view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Wall time in the Spent view" in `change-page`, which it moves to.

### Requirement: Footer of the Spent view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Footer of the Spent view" in `change-page`, which it moves to.

### Requirement: Remembered footer choices
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Remembered footer choices" in `change-page`, which it moves to.

### Requirement: Models in the Spent view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Models in the Spent view" in `change-page`, which it moves to.

### Requirement: Models by output tokens
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Models by output tokens" in `change-page`, which it moves to.

### Requirement: Models by cost
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Models by cost" in `change-page`, which it moves to.

### Requirement: Tokens in the Spent view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Tokens in the Spent view" in `change-page`, which it moves to.

### Requirement: Footer shares alone
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Footer shares alone" in `change-page`, which it moves to.

### Requirement: Wall time by phase
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Wall time by phase" in `change-page`, which it moves to.

### Requirement: Token counts in words
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Token counts in words" in `change-page`, which it moves to.

### Requirement: Proposal view
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Proposal view" in `change-page`, which it moves to.

### Requirement: Item count of a proposal's section
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Item count of a proposal's section" in `change-page`, which it moves to.

### Requirement: A proposal's text
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "A proposal's text" in `change-page`, which it moves to.

### Requirement: Signs in a proposal that look like Markdown's
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Signs in a proposal that look like Markdown's" in `change-page`, which it moves to.

### Requirement: Breaking changes in a proposal
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Breaking changes in a proposal" in `change-page`, which it moves to.

### Requirement: Other Markdown in a proposal
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Other Markdown in a proposal" in `change-page`, which it moves to.

### Requirement: Capabilities in a proposal
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Capabilities in a proposal" in `change-page`, which it moves to.

### Requirement: Capabilities written another way
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Capabilities written another way" in `change-page`, which it moves to.

### Requirement: Kinds of capability a proposal has none of
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Kinds of capability a proposal has none of" in `change-page`, which it moves to.

### Requirement: Opening and closing a proposal's sections
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Opening and closing a proposal's sections" in `change-page`, which it moves to.

### Requirement: Sections button
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Sections button" in `change-page`, which it moves to.

### Requirement: Remembered section choices
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Remembered section choices" in `change-page`, which it moves to.

### Requirement: Reading a change's proposal
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Reading a change's proposal" in `change-page`, which it moves to.

### Requirement: A proposal that can't be read
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "A proposal that can't be read" in `change-page`, which it moves to.

### Requirement: A change without a proposal
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "A change without a proposal" in `change-page`, which it moves to.

### Requirement: Opening a proposal's file
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Opening a proposal's file" in `change-page`, which it moves to.

### Requirement: A proposal's file that can't be opened
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "A proposal's file that can't be opened" in `change-page`, which it moves to.

### Requirement: A proposal of many parts
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "A proposal of many parts" in `change-page`, which it moves to.

### Requirement: Change progress row
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Change progress row" in `change-page`, which it moves to.

### Requirement: Change time
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Change time" in `change-page`, which it moves to.

### Requirement: Archive date in the progress row
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Archive date in the progress row" in `change-page`, which it moves to.

### Requirement: Narrow progress row
**Reason**: The lists no longer show it. It shows on the change's page alone.
**Migration**: See "Narrow progress row" in `change-page`, which it moves to.
