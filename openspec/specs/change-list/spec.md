# change-list Specification

## Purpose
The list of OpenSpec changes in the panel's Changes view: the active ones and, while the Archive button is on, the archived ones below them. It shows each change's progress at a glance and, on request, its planning artifacts and the tasks it is working through.

## Requirements

### Requirement: Change rows
The Changes view SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count followed by the count's progress line. The count reads `<checked>/<total>` in muted text, or only `<total>` in full color once every task is checked. Every change's name SHALL show as a link. A change without tasks SHALL show neither a count nor a progress line.

#### Scenario: A row per change
- **GIVEN** the panel has three active changes
- **WHEN** the Changes view is shown
- **THEN** it shows three rows, one per change

#### Scenario: Details button first
- **WHEN** a change's row is shown
- **THEN** its details button comes before the change's name

#### Scenario: Task count
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "2/11" after the change's name
- **AND** "2/11" is muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "16" after the change's name, not "16/16"
- **AND** "16" shows in full color

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** its row is shown
- **THEN** the row shows no count and no progress line
- **AND** the change's name shows as a link, as other changes' names do

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is cut off where its room ends
- **AND** the task count and its progress line keep their full width

### Requirement: Expanding a change
Pressing a change row's details button SHALL show the change's details under its row, and pressing it again SHALL hide them. The button's accessible name SHALL read "Show details for <name>" while the details are hidden and "Hide details for <name>" while they show. Several changes can show their details at once. Pressing a change's name SHALL not show or hide its details; it opens the change's page instead.

#### Scenario: Showing details
- **GIVEN** a change whose details are hidden
- **WHEN** the person presses its details button
- **THEN** the change's details appear directly under its row
- **AND** the button's accessible name reads "Hide details for <name>"

#### Scenario: Hiding details
- **GIVEN** a change whose details show
- **WHEN** the person presses its details button
- **THEN** the change's details disappear
- **AND** the button's accessible name reads "Show details for <name>"

#### Scenario: Pressing the name
- **GIVEN** a change whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** the change's page opens
- **AND** when the person goes back, the change's details are still hidden under its row

#### Scenario: The name of a change without tasks
- **GIVEN** a change without tasks whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** the change's page opens, as it does for a change with tasks
- **AND** the change's details stay hidden under its row

#### Scenario: Several changes expanded
- **GIVEN** one change's details show
- **WHEN** the person shows a second change's details
- **THEN** both changes' details show

### Requirement: Artifact strip
A change's details SHALL start with its planning artifacts (proposal, specs, design and tasks), in that order, on one row, each a pressable entry named after its artifact. Each entry SHALL take an equal share of the row and shorten its name with an ellipsis when its share is too narrow. The tasks entry SHALL show as the current one, its name in full color and the others' names muted. The entries of blocked and skipped artifacts SHALL be disabled.

#### Scenario: Artifacts in progress
- **GIVEN** a change whose proposal, specs and design are done and whose tasks artifact is ready
- **WHEN** the person shows its details
- **THEN** the details start with "proposal", "specs", "design" and "tasks" in that order, on one row
- **AND** the tasks entry shows as the current one
- **AND** no entry is disabled

#### Scenario: Blocked and skipped artifacts
- **GIVEN** a change that skips specs and whose tasks artifact is blocked
- **WHEN** the person shows its details
- **THEN** the specs and tasks entries are disabled
- **AND** the proposal and design entries are not
- **AND** the tasks entry still shows as the current one

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every artifact's full name
- **WHEN** the person shows a change's details
- **THEN** the four entries stay on one row, equally wide
- **AND** each name that does not fit ends in an ellipsis

### Requirement: Task groups
Below the artifact strip and the change's progress row, a change's details SHALL list the change's task groups in their order in the change's task list. Each group row shows the group's title, its leading number muted, and at the row's end its count of checked tasks and the count's progress line, in the same form as a change row's. A group without any tasks SHALL not be shown.

#### Scenario: Group rows
- **GIVEN** a change whose task list has the groups "1. Worker entry" with 2 of 2 tasks checked and "2. Load changes" with 0 of 4 tasks checked
- **WHEN** the person shows its details
- **THEN** a row for "1. Worker entry" showing "2" in full color and a full progress line comes before a row for "2. Load changes" showing a muted "0/4" and an empty progress line

#### Scenario: A group's number
- **GIVEN** a group titled "1. Worker entry"
- **WHEN** its row is shown
- **THEN** "1." is muted
- **AND** "Worker entry" shows in the same color as a change's name

#### Scenario: A title without a number
- **GIVEN** a group titled "2024 roadmap"
- **WHEN** its row is shown
- **THEN** the whole title shows in the same color as a change's name

#### Scenario: A group without tasks
- **GIVEN** a change whose task list ends with a group that has notes but no tasks
- **WHEN** the person shows its details
- **THEN** that group is not shown

### Requirement: Task rows
An open group SHALL list its tasks under its row, each with a mark, its number, muted, its text and, at the row's end, a details expander. A checked task's mark is a filled dot in the success color and an unchecked task's mark is a muted hollow circle. Each task's mark SHALL start where its group's title starts. The text SHALL be the first line of the task, without Markdown code marks, on one line shortened with an ellipsis when it does not fit.

#### Scenario: Checked and unchecked tasks
- **GIVEN** an open group whose task 2.1 is checked and whose task 2.2 is not
- **WHEN** the group's tasks are shown
- **THEN** task 2.1 shows "2.1" and a filled dot in the success color
- **AND** task 2.2 shows "2.2" and a muted hollow circle

#### Scenario: Marks under the group's title
- **GIVEN** an open group titled "2. Load changes"
- **WHEN** its tasks are shown
- **THEN** each task's mark starts where the group title's "2." starts

#### Scenario: Long task text
- **GIVEN** a task whose text runs over several lines and contains `` `inline code` ``
- **WHEN** its row is shown
- **THEN** the row shows only the task's first line, on one line, ending in an ellipsis where it is cut
- **AND** the text shows no backticks
- **AND** the details expander stays at the row's end

### Requirement: Task details
Pressing a task's details expander SHALL show a line of details under the task, and pressing it again SHALL hide it. The expander's accessible name SHALL read "Show details for task <number>" while the details are hidden and "Hide details for task <number>" while they show. Until tasks have details to show, the line SHALL read "Details will show up here." Several tasks can show their details at once.

#### Scenario: Showing a task's details
- **GIVEN** task 2.1, whose details are hidden
- **WHEN** the person presses the button labeled "Show details for task 2.1"
- **THEN** the line "Details will show up here." appears directly under task 2.1
- **AND** the button's accessible name reads "Hide details for task 2.1"

#### Scenario: Hiding a task's details
- **GIVEN** task 2.1, whose details show
- **WHEN** the person presses its details expander
- **THEN** the details line disappears
- **AND** the task stays checked or unchecked as it was

#### Scenario: Several tasks' details
- **GIVEN** task 2.1's details show
- **WHEN** the person shows task 2.2's details
- **THEN** both tasks' details show

### Requirement: Read-only checklist
The task checklist SHALL show tasks without letting the person check or uncheck them.

#### Scenario: Pressing a task
- **WHEN** the person presses a task's row or its mark
- **THEN** the task's checked state does not change

### Requirement: Changes without tasks
When a change has no task groups to show, its details SHALL show the line "No tasks yet." below the artifact strip.

#### Scenario: A change with only a proposal
- **GIVEN** a change that has a proposal but no task list
- **WHEN** the person shows its details
- **THEN** the details show the artifact strip followed by "No tasks yet."

### Requirement: Changes without artifacts
A change without artifacts to show, such as one on a schema other than spec-driven, SHALL show no artifact strip, in the list or on its page. Its details SHALL start with its progress row, or with "No tasks yet." when it has no tasks.

#### Scenario: A change on another schema
- **GIVEN** a change on a schema other than spec-driven, with 1 of its 3 tasks checked
- **WHEN** the person shows its details
- **THEN** no artifact strip shows
- **AND** its details start with its progress row, reading "1/3 · 33%"

#### Scenario: On its page
- **GIVEN** a change on a schema other than spec-driven
- **WHEN** the person opens its page
- **THEN** no artifact strip shows under the title row

#### Scenario: Without tasks either
- **GIVEN** a change on a schema other than spec-driven, without tasks
- **WHEN** the person shows its details
- **THEN** its details show only "No tasks yet."

### Requirement: Current group open
When a change's details first show, the group holding the change's first unchecked task SHALL be open and every other group SHALL be collapsed. When every task is checked, every group SHALL be collapsed.

#### Scenario: Work in the second group
- **GIVEN** a change whose first group's tasks are all checked and whose second group has unchecked tasks
- **WHEN** the person shows its details
- **THEN** the second group is open and lists its tasks
- **AND** every other group is collapsed

#### Scenario: Every task checked
- **GIVEN** a change with every task checked
- **WHEN** the person shows its details
- **THEN** every group is collapsed

### Requirement: Opening and closing groups
Each group row SHALL start with a button that opens a collapsed group and collapses an open one. Its accessible name SHALL read "Expand <title>" while the group is collapsed and "Collapse <title>" while it is open.

#### Scenario: Opening a collapsed group
- **GIVEN** a collapsed group titled "1. Worker entry"
- **WHEN** the person presses the button labeled "Expand 1. Worker entry"
- **THEN** the group opens and lists its tasks
- **AND** the button's accessible name reads "Collapse 1. Worker entry"

#### Scenario: Collapsing an open group
- **GIVEN** an open group
- **WHEN** the person presses its button
- **THEN** the group's tasks disappear

### Requirement: Remembered group choices
A group the person has opened or collapsed SHALL keep that state across reloads and while its change's details are hidden and shown again. Groups the person has not opened or collapsed SHALL follow the current-group rule each time the changes are reloaded.

#### Scenario: The current group moves after a reload
- **GIVEN** a change with its details showing, whose current group is group 2, and whose groups the person has not opened or collapsed
- **WHEN** a reload brings in the change with every task in group 2 checked and unchecked tasks in group 3
- **THEN** group 2 is collapsed and group 3 is open

#### Scenario: A group the person opened
- **GIVEN** the person opened group 1 of a change, which is not the current group
- **WHEN** the changes are reloaded
- **THEN** group 1 is still open

#### Scenario: A group the person collapsed
- **GIVEN** the person collapsed the current group of a change
- **WHEN** the person hides the change's details and shows them again
- **THEN** that group is still collapsed

### Requirement: Count progress line
Each count in the list, a change's and its groups' alike, SHALL be followed by a progress line filled to the share of its tasks that are checked. The line SHALL be empty while no task is checked and full once every task is checked. While some but not all tasks are checked, it SHALL be neither empty nor full. The line's accessible name SHALL read "<checked> of <total> tasks done".

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** its count "2/11" is followed by a line filled to 18%
- **AND** the line's accessible name reads "2 of 11 tasks done"

#### Scenario: Nothing checked
- **GIVEN** a group with 0 of its 4 tasks checked
- **WHEN** its row is shown
- **THEN** its count "0/4" is followed by an empty line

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

### Requirement: Progress lines in one column
The progress lines of every count in the list, a change's and its groups' alike, SHALL sit in one column at the list's right edge, the column of the tasks' details expanders, so counts of different lengths end at the same place.

#### Scenario: Progress lines lined up
- **GIVEN** a change showing "2/11", whose details show a group showing "2" and an open group showing "0/4"
- **WHEN** the list is shown
- **THEN** the three counts' progress lines line up in one column
- **AND** the open group's tasks' details expanders sit in that same column

### Requirement: Change progress row
Below the artifact strip, the details of a change with tasks SHALL show a progress row: a progress line as wide as the strip, filled as a count's line is, followed by "<checked>/<total> · <percent>%", where the percent is the share the line shows, rounded to a whole number. The numbers SHALL be muted until every task is checked and then show in full color, and the dot between them SHALL stay muted. A change without tasks SHALL show no progress row.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** a progress row reading "2/11 · 18%" comes directly after the artifact strip and before the first group
- **AND** its numbers are muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** the person shows its details
- **THEN** the progress row shows a full line and reads "16/16 · 100%"
- **AND** "16/16" and "100%" show in full color while the dot between them is muted

#### Scenario: A share that rounds to an end
- **GIVEN** a change with 1 of its 300 tasks checked, and another with 299 of its 300 tasks checked
- **WHEN** the person shows both changes' details
- **THEN** their progress rows read "1/300 · 1%" and "299/300 · 99%"

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** the person shows its details
- **THEN** the details show no progress row

### Requirement: Expander tooltips
Every button that shows or hides part of the list, a change's details button, a group's chevron and a task's details expander alike, SHALL show the tooltip "Expand" while what it shows is hidden and "Collapse" while it shows. Each button's accessible name SHALL stay as its own requirement gives it.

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

### Requirement: Details divider
While a change's details show, they SHALL end with a divider across the list, between the change's last detail row and whatever follows. A change whose details are hidden SHALL show no divider.

#### Scenario: Details showing
- **GIVEN** two changes, the first showing its details
- **WHEN** the list is shown
- **THEN** a divider follows the first change's last detail row
- **AND** the second change's row follows the divider

#### Scenario: Details hidden
- **GIVEN** changes whose details are all hidden
- **WHEN** the list is shown
- **THEN** no divider shows

#### Scenario: The last change
- **GIVEN** the last change in the list, showing its details
- **WHEN** the list is shown
- **THEN** its details end with a divider

### Requirement: Archive button
The Changes view's title row SHALL hold a text button reading "Archive", at the row's end or right before the changes button while that shows. Pressing it SHALL add the archived changes to the list, and pressing it again SHALL take them away. It SHALL be filled while they show. Its tooltip SHALL read "Show archived changes" while they are hidden and "Hide archived changes" while they show. It SHALL show in no other view and on no change's page.

#### Scenario: Showing archived changes
- **GIVEN** the Changes view lists active changes, with the archived ones hidden
- **WHEN** the person presses "Archive"
- **THEN** the archived changes show below the active ones
- **AND** the button is filled

#### Scenario: Hiding archived changes
- **GIVEN** the archived changes show
- **WHEN** the person presses "Archive"
- **THEN** the list shows the active changes only
- **AND** the button is no longer filled

#### Scenario: The button's tooltip
- **GIVEN** the archived changes are hidden
- **WHEN** the person points at or focuses the Archive button
- **THEN** its tooltip reads "Show archived changes"

#### Scenario: No active change
- **GIVEN** a worktree with no active change and six archived ones
- **WHEN** the person presses "Archive"
- **THEN** the six archived changes take the place of the empty state

#### Scenario: Elsewhere in the panel
- **WHEN** the Specs view or a change's page shows
- **THEN** no Archive button shows

### Requirement: Remembered Archive choice
Archived changes SHALL stay hidden until the person first presses the Archive button. From then on the panel SHALL open with them shown or hidden as the person last left them, across panel reloads and Orca restarts. One choice SHALL cover both the sample changes and the worktree's changes.

#### Scenario: First show
- **GIVEN** the person has never pressed the Archive button
- **WHEN** the panel is shown
- **THEN** the list shows active changes only

#### Scenario: After a restart
- **GIVEN** the person left the archived changes showing
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the archived changes show

#### Scenario: Switching the data
- **GIVEN** the sample changes show, the archived ones included
- **WHEN** the person switches to the worktree's changes
- **THEN** the worktree's archived changes show below its active ones

### Requirement: Archived change rows
While archived changes show, the list SHALL show one row per archived change below the active changes, in the same form as an active change's row: a details button, the name as a link that opens the change's page, and the task count with its progress line. Before the name, the row SHALL show the archive date, muted, taken from the start of the change's folder name. The details button's accessible name SHALL use the whole folder name.

#### Scenario: An archived change's row
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`, with 15 of its 15 tasks checked
- **WHEN** the archived changes show
- **THEN** its row shows "2026-12-17" muted, then "show-actual-changes" as a link, then "15" and a full progress line

#### Scenario: The details button's name
- **GIVEN** the archived change in the folder `2026-12-17-show-actual-changes`, whose details are hidden
- **WHEN** the person points at or focuses its details button
- **THEN** the button's accessible name reads "Show details for 2026-12-17-show-actual-changes"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the archived changes show
- **THEN** its row shows the name "old-experiment" with no date before it

#### Scenario: A long name
- **GIVEN** an archived change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is cut off where its room ends
- **AND** the date and the task count keep their full width

#### Scenario: Showing its details
- **GIVEN** an archived change whose details are hidden
- **WHEN** the person presses its details button
- **THEN** its artifact strip, progress row and task groups show under its row, as an active change's do

#### Scenario: Opening its page
- **WHEN** the person presses an archived change's name
- **THEN** the change's page opens

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`, and both with their details hidden
- **WHEN** the person shows the archived change's details
- **THEN** both changes still have their rows
- **AND** the active change's details stay hidden

### Requirement: Archived changes start closed
An archived change's details SHALL stay hidden until the person shows them, even when it has unchecked tasks and no active change does.

#### Scenario: Unchecked tasks
- **GIVEN** an archived change with 2 of its 3 tasks checked, and no active change with an unchecked task
- **WHEN** the archived changes show
- **THEN** its row shows "2/3"
- **AND** its details stay hidden

### Requirement: No archived changes
While the Archive button is on and there is no archived change, the list SHALL show the line "No archived changes yet." below the active changes. With no active change either, the Changes view SHALL show its empty state instead of that line.

#### Scenario: Active changes only
- **GIVEN** a worktree with two active changes and no archived one
- **WHEN** the person presses "Archive"
- **THEN** the line "No archived changes yet." shows below the two changes

#### Scenario: No changes at all
- **GIVEN** a worktree with no active change and no archived one
- **WHEN** the person presses "Archive"
- **THEN** the Changes view shows its empty state
- **AND** the line "No archived changes yet." doesn't show

### Requirement: Limit on archived changes
The list SHALL show at most the 100 newest archived changes, or fewer when their task lists are too large to read at once. While some are left out, a muted line under the archived changes SHALL say how many older ones there are.

#### Scenario: More than 100
- **GIVEN** a worktree with 112 archived changes
- **WHEN** the archived changes show
- **THEN** the list shows the 100 newest
- **AND** a muted line under them reads "12 older archived changes aren't shown."

#### Scenario: One left out
- **GIVEN** a worktree with 101 archived changes
- **WHEN** the archived changes show
- **THEN** the line reads "1 older archived change isn't shown."

#### Scenario: None left out
- **GIVEN** a worktree with six archived changes
- **WHEN** the archived changes show
- **THEN** all six show, with no such line under them

#### Scenario: Very large task lists
- **GIVEN** 40 archived changes whose task lists are too large to read at once
- **WHEN** the archived changes show
- **THEN** the newest of them that fit in one read show
- **AND** the line under them counts the rest

### Requirement: Changes button
While the list shows an active change, the Changes view's title row SHALL end with the changes button. It steps the active changes' details through three states: only the first incomplete change's shown, then every active change's, then none, and round again. The first incomplete change is the first active one with an unchecked task. Without one, a press SHALL show every active change's details while any are hidden.

#### Scenario: Stepping through the changes
- **GIVEN** three active changes, the second of which has the first unchecked task, with only that change's details shown
- **WHEN** the person presses the changes button three times
- **THEN** the first press shows every active change's details
- **AND** the second press hides them all
- **AND** the third press shows only the second change's details

#### Scenario: Every task checked
- **GIVEN** two active changes with every task checked, whose details are hidden
- **WHEN** the person presses the changes button
- **THEN** both changes' details show

#### Scenario: Only archived changes
- **GIVEN** a worktree with no active change, whose archived changes show
- **WHEN** the person looks at the title row
- **THEN** it ends with the Archive button, and no changes button shows

### Requirement: Changes button and archived changes
The changes button SHALL never show an archived change's details. When a press shows every active change's details, the archived changes' SHALL stay as they are; any other press SHALL hide them. While archived changes show, the button's tooltip SHALL read "Expand all active" in place of "Expand all", and its accessible name "Expand all active changes" in place of "Expand all changes".

#### Scenario: Expanding with archived changes showing
- **GIVEN** two active changes and three archived ones show, with only the first incomplete change's details shown
- **WHEN** the person presses the changes button
- **THEN** both active changes' details show
- **AND** the archived changes' details stay hidden

#### Scenario: Collapsing with archived changes showing
- **GIVEN** every active change's details and one archived change's details show
- **WHEN** the person presses the changes button
- **THEN** no change's details show, active or archived

#### Scenario: Tooltip with archived changes showing
- **GIVEN** two active changes, with only the first incomplete one's details shown
- **AND** the archived changes show
- **WHEN** the person points at the changes button
- **THEN** its tooltip reads "Expand all active"
