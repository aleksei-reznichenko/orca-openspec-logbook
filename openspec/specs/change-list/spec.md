# change-list Specification

## Purpose
The lists of OpenSpec changes in the panel's Changes view: the active ones on the Active tab and the archived ones on the Archived tab, each under a dashboard that sums it up. They show each change's progress at a glance and, on request, its planning artifacts and the tasks it is working through.

## Requirements

### Requirement: Change rows
The Active tab SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count, the count's progress line and an open button. The count reads as "Count colors" says. The name SHALL show as plain text on one line, ending in an ellipsis when it is too long. A change without tasks SHALL show neither a count nor a progress line.

#### Scenario: A row per change
- **GIVEN** the panel has three active changes
- **WHEN** the Active tab is shown
- **THEN** it shows three rows, one per change

#### Scenario: Details button first
- **WHEN** a change's row is shown
- **THEN** its details button comes before the change's name

#### Scenario: Task count
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "2/11" after the change's name
- **AND** "2/11" shows in the warning color

#### Scenario: No task checked yet
- **GIVEN** a change with 0 of its 4 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "4" after the change's name, not "0/4"
- **AND** "4" is muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "16" after the change's name, not "16/16"
- **AND** "16" shows in the success color

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** its row is shown
- **THEN** the row shows no count and no progress line
- **AND** it still ends with an open button, as other changes' rows do

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name ends in an ellipsis, on a single line
- **AND** the task count, its progress line and the open button keep their full width

### Requirement: Expanding a change
Pressing a change row's details button SHALL show the change's details under its row, and pressing it again SHALL hide them. The button's accessible name SHALL read "Show details for <name>" while the details are hidden and "Hide details for <name>" while they show. Several changes can show their details at once. Pressing a change's name SHALL do nothing.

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
- **THEN** the change's details stay hidden
- **AND** its page does not open

#### Scenario: The name of a change without tasks
- **GIVEN** a change without tasks whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** nothing changes, as for a change with tasks

#### Scenario: Several changes expanded
- **GIVEN** one change's details show
- **WHEN** the person shows a second change's details
- **THEN** both changes' details show

### Requirement: Open button
Every change's row, active or archived, SHALL end with an icon-only open button that opens the change's page. Its tooltip SHALL read "Open" and its accessible name "Open <name>", with the change's whole folder name. The open buttons SHALL sit in one column at the list's right edge, whether or not the changes have tasks.

#### Scenario: Opening a change's page
- **GIVEN** a change whose details are hidden
- **WHEN** the person presses the open button in its row
- **THEN** the change's page opens
- **AND** when the person goes back, the change's details are still hidden under its row

#### Scenario: Tooltip and name
- **GIVEN** the archived change in the folder `2026-12-17-show-actual-changes`
- **WHEN** the person points at or focuses its open button
- **THEN** the button's tooltip reads "Open"
- **AND** its accessible name reads "Open 2026-12-17-show-actual-changes"

#### Scenario: A change without tasks
- **GIVEN** one change with tasks and one without
- **WHEN** their rows are shown
- **THEN** both rows end with an open button, one right under the other

### Requirement: Artifact strip
A change's details SHALL show three pressable entries on one row: "Tasks", "Spent" and "Artifacts". Each entry SHALL be as wide as its name needs, plus an equal share of the room left; when the names don't all fit, the longer ones SHALL be shortened first, with an ellipsis. The view's entry SHALL show as the current one, its name in full color and bold and the others' muted. Tasks SHALL be disabled while its artifact is blocked or skipped, and Artifacts while every artifact under it is.

#### Scenario: Artifacts in progress
- **GIVEN** a change with a timing log, whose proposal, specs and design are done and whose tasks artifact is ready, and whose view nobody chose
- **WHEN** the person shows its details
- **THEN** its artifact strip shows "Tasks", "Spent" and "Artifacts" in that order, on one row
- **AND** the Tasks entry shows as the current one, its name bold
- **AND** no entry is disabled

#### Scenario: Blocked and skipped artifacts
- **GIVEN** a change that skips specs and whose tasks artifact is blocked
- **WHEN** the person shows its details
- **THEN** the Tasks entry is disabled
- **AND** the Artifacts entry is not, as its proposal is done
- **AND** the Tasks entry still shows as the current one

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** the person shows a change's details
- **THEN** the three entries stay on one row
- **AND** "Artifacts", the longest name, ends in an ellipsis before the others are shortened

#### Scenario: Every planning artifact blocked
- **GIVEN** a change on another schema, whose artifacts other than tasks are all blocked
- **WHEN** the person shows its details
- **THEN** its Artifacts entry is disabled

#### Scenario: Tasks as the only artifact
- **GIVEN** a change with a timing log, whose only artifact is tasks
- **WHEN** the person shows its details
- **THEN** its strip shows "Tasks" and "Spent", and no Artifacts entry

### Requirement: Change views
Pressing an enabled entry of a change's artifact strip SHALL show that entry's view under the strip, in place of the one that showed, and mark the entry as the current one. Tasks SHALL show the change's task groups and tasks, or "No tasks yet."; Artifacts SHALL show its row (see "Artifacts row") and the current artifact's view; Spent SHALL show the change's time tree (see "Spent view"). Specs and Design SHALL each show one muted line, such as "Design will show here."

#### Scenario: Choosing Design
- **GIVEN** a change whose details show its task groups
- **WHEN** the person presses "Artifacts", then "Design" in its Artifacts row
- **THEN** the groups disappear and "Design will show here." shows under the row, muted
- **AND** Artifacts is the strip's current entry and Design the row's, and the Tasks entry's name is muted

#### Scenario: Choosing Proposal
- **GIVEN** a change with a proposal, whose details show its task groups, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row and its proposal (see "Proposal view") show under the strip, in place of the groups

#### Scenario: Back to Tasks
- **GIVEN** a change whose details show its Design view, with its second group open
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, with the second group still open
- **AND** its Artifacts row no longer shows

#### Scenario: One change's view
- **GIVEN** two changes show their details, both on Tasks
- **WHEN** the person presses "Artifacts" in the first change's strip, then "Specs" in its row
- **THEN** the first change shows "Specs will show here."
- **AND** the second change still shows its task groups, and no Artifacts row

#### Scenario: A disabled entry
- **GIVEN** a change without a timing log, showing its task groups
- **WHEN** the person presses its disabled "Spent" entry
- **THEN** its task groups still show, and Tasks stays the current entry

### Requirement: Groups button in the list
While a change's details show its Tasks view in the list, its artifact strip SHALL end with the groups button, after a divider. A press SHALL step that change's groups alone, as the groups button on its page does (see "Groups button's next step" in `change-page`). Without task groups, or in another view, the strip SHALL show no groups button, its entries keeping their places. Without artifacts, it SHALL show only the open button and, with task groups, the groups button, with no divider.

#### Scenario: Stepping one change's groups
- **GIVEN** two changes show their details, each with only the group holding its first unchecked task open
- **WHEN** the person presses the first change's groups button
- **THEN** every group of the first change opens
- **AND** the second change's groups stay as they are

#### Scenario: No task groups
- **GIVEN** a change with artifacts and no task groups
- **WHEN** the person shows its details
- **THEN** its artifact strip shows no groups button
- **AND** its entries are as wide as those of a change with task groups

#### Scenario: No artifact strip
- **GIVEN** a change on a schema other than spec-driven, with task groups
- **WHEN** the person shows its details in the list
- **THEN** they show its open button and then its groups button, with no entries and no divider before them

#### Scenario: Another view
- **GIVEN** a change with task groups, whose details show
- **WHEN** the person presses "Artifacts" in its artifact strip
- **THEN** its strip shows no groups button
- **AND** its entries keep their places

### Requirement: Task groups
Below the artifact strip and the change's progress row, a change's details SHALL list the change's task groups in their order in the change's task list. Each group row shows the group's title, its leading number muted, and at the row's end its count of checked tasks and the count's progress line, in the same form as a change row's. A group without any tasks SHALL not be shown.

#### Scenario: Group rows
- **GIVEN** a change whose task list has the groups "1. Worker entry" with 2 of 2 tasks checked, "2. Load changes" with 2 of 4 tasks checked and "3. Order" with 0 of 3 tasks checked
- **WHEN** the person shows its details
- **THEN** a row for "1. Worker entry" showing "2" in the success color and a full progress line comes first
- **AND** a row for "2. Load changes" showing "2/4" in the warning color and a half-filled progress line comes next
- **AND** a row for "3. Order" showing a muted "3" and an empty progress line comes last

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
An open group SHALL list its tasks under its row, each with a mark, its number, muted, its text and, at the row's end, a details expander. A checked task's mark is a filled dot in the success color and an unchecked task's mark is a muted hollow circle. Each task's mark SHALL start where its group's title starts. While the task's details are hidden, the text SHALL be the first line of the task, without Markdown code marks, on one line shortened with an ellipsis when it does not fit.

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
- **GIVEN** a task whose details are hidden, and whose text runs over several lines and contains `` `inline code` ``
- **WHEN** its row is shown
- **THEN** the row shows only the task's first line, on one line, ending in an ellipsis where it is cut
- **AND** the text shows no backticks
- **AND** the details expander stays at the row's end

### Requirement: Task details
Pressing a task's details expander SHALL show the task's full text in its row, in place of its shortened first line (see "Full task text"), and pressing it again SHALL show the first line alone again. The expander's accessible name SHALL read "Show details for task <number>" while the details are hidden and "Hide details for task <number>" while they show. Several tasks can show their details at once.

#### Scenario: Showing a task's details
- **GIVEN** task 2.1, whose details are hidden and whose first line is too long for its row
- **WHEN** the person presses the button labeled "Show details for task 2.1"
- **THEN** task 2.1's row shows its number and its full text as one block, with no ellipsis
- **AND** no line reading "Details will show up here." appears
- **AND** the button's accessible name reads "Hide details for task 2.1"

#### Scenario: Hiding a task's details
- **GIVEN** task 2.1, whose details show
- **WHEN** the person presses its details expander
- **THEN** the row shows only the task's first line again, on one line, ending in an ellipsis where it is cut
- **AND** the task stays checked or unchecked as it was

#### Scenario: Several tasks' details
- **GIVEN** task 2.1's details show
- **WHEN** the person shows task 2.2's details
- **THEN** both tasks' details show

### Requirement: Full task text
A task's full text, as its row shows it while its details show, SHALL form one block with the task's number: the number, muted, SHALL start the first line, and every line after it SHALL start under the number. Each of the task's lines SHALL start on a line of its own, a line that does not fit SHALL wrap onto the next, and the text SHALL show no Markdown code marks. The task's mark and its details expander SHALL stay level with the first line.

#### Scenario: A long line
- **GIVEN** task 2.1, whose details show and whose first line is too long for its row
- **WHEN** its row is shown
- **THEN** the row shows "2.1", muted, then the line, wrapped over as many lines as it needs, with no ellipsis
- **AND** the wrapped lines start under "2.1"
- **AND** the task's mark and its expander stay level with the first line

#### Scenario: A task of several lines
- **GIVEN** task 2.1, whose details show and whose text has a second line that contains `` `inline code` ``
- **WHEN** its row is shown
- **THEN** the second line starts on a line of its own, under "2.1"
- **AND** the text shows no backticks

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
A change without artifacts to show, such as one on a schema other than spec-driven, SHALL show no artifact strip, in the list or on its page. In the list, its details SHALL start with its progress row, or with "No tasks yet." when it has no tasks, after its goal if it has one.

#### Scenario: A change on another schema
- **GIVEN** a change on a schema other than spec-driven, without a goal, with 1 of its 3 tasks checked
- **WHEN** the person shows its details
- **THEN** no artifact strip shows
- **AND** its details start with its progress row, reading "33%"

#### Scenario: On its page
- **GIVEN** a change on a schema other than spec-driven
- **WHEN** the person opens its page
- **THEN** no artifact strip shows under its dashboard

#### Scenario: Without tasks either
- **GIVEN** a change on a schema other than spec-driven, without tasks or a goal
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
A group the person has opened or collapsed SHALL keep that state across reloads, while its change's details are hidden and shown again, when the panel is hidden and shown again, and after Orca restarts. Groups the person has not opened or collapsed SHALL follow the current-group rule each time the changes are reloaded.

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

#### Scenario: After the panel was hidden
- **GIVEN** the person opened group 1 of a change and collapsed its current group, group 2
- **WHEN** the panel is hidden and shown again
- **THEN** group 1 is open and group 2 is collapsed

#### Scenario: After a restart
- **GIVEN** the person opened group 1 of a change, which is not the current group
- **WHEN** Orca restarts and the panel is shown again
- **THEN** group 1 is open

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
- **WHEN** their rows and details are shown
- **THEN** each change's own line, its progress row's and its second group's are partly filled, in the warning color
- **AND** its first group's line is full, in the accent color

#### Scenario: Every task checked
- **GIVEN** an active change and an archived one, each with every task checked
- **WHEN** their rows and details are shown
- **THEN** their lines, their groups' and their progress rows' are full, in the accent color

### Requirement: Count colors
A count in a change's or a group's row SHALL read `<checked>/<total>` in the warning color while some but not all tasks are checked, only `<total>`, muted, while none is checked, and only `<total>` in the success color once every task is checked.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked, an archived one with 2 of its 3, and a group with 1 of its 4
- **WHEN** their rows are shown
- **THEN** "2/11", "2/3" and "1/4" show in the warning color

#### Scenario: Not started
- **GIVEN** a group with 0 of its 4 tasks checked
- **WHEN** its row is shown
- **THEN** it shows "4", muted

#### Scenario: Finished
- **GIVEN** a group with 4 of its 4 tasks checked
- **WHEN** its row is shown
- **THEN** it shows "4" in the success color

### Requirement: Progress lines in one column
The progress lines of every count in the list, a change's and its groups' alike, SHALL sit in one column, right before the open buttons at the list's right edge, so counts of different lengths end at the same place. The tasks' details expanders SHALL sit in the open buttons' column. On a change's page, which has no open buttons, the groups' progress lines SHALL sit at the right edge, in the expanders' column.

#### Scenario: Progress lines lined up
- **GIVEN** a change showing "2/11", whose details show a group showing "2" and an open group showing "4" with none of its tasks checked
- **WHEN** the list is shown
- **THEN** the three counts' progress lines line up in one column
- **AND** the change's open button and the open group's tasks' details expanders line up in the next one, at the right edge

#### Scenario: On a change's page
- **GIVEN** a change with an open group
- **WHEN** its page shows
- **THEN** its groups' progress lines line up at the right edge
- **AND** the open group's tasks' details expanders sit in that same column

### Requirement: A change's goal under its row
While a change's details show in a list, they SHALL start with the change's goal, muted, where its name starts and above its progress row. The goal SHALL show in full, going on to further lines where it doesn't fit on one. A change without a goal SHALL show no line for it. A change's row SHALL not show the goal while its details are hidden.

#### Scenario: Showing a change's details
- **GIVEN** the change "add-data-worker", whose goal is "Read changes in the worker" and whose details are hidden
- **WHEN** the person presses its details button
- **THEN** "Read changes in the worker" shows right under its row, then its progress row, its artifact strip and its groups

#### Scenario: Details hidden
- **GIVEN** a change with a goal, whose details show
- **WHEN** the person presses its details button
- **THEN** the goal goes with the details, and the row alone is left, as for a change without a goal

#### Scenario: A goal longer than a line
- **GIVEN** a panel 280px wide and a change whose goal has 80 characters
- **WHEN** its details show
- **THEN** the whole goal shows on several lines, each starting where the first does, and nothing of it is cut

#### Scenario: A change without a goal
- **GIVEN** a change with tasks and no goal
- **WHEN** its details show
- **THEN** they start with its progress row, as far under the change's row as before

#### Scenario: An archived change
- **GIVEN** an archived change with a goal, on the Archived tab
- **WHEN** the person shows its details
- **THEN** they start with its goal

#### Scenario: Whichever view shows
- **GIVEN** a change with a goal, whose details show
- **WHEN** the person presses "Spent" in its artifact strip
- **THEN** the goal stays where it is

### Requirement: Change progress row
The details of a change with tasks SHALL start with a progress row in the list, after its goal and above the artifact strip: a progress line filled as a count's line is and as wide as the strip, with "<count> · <percent>%" under its right end, the change's count as `<checked>/<total>`, or `<total>` once all are checked, and the line's share in whole percent. These SHALL stay muted. A change without tasks SHALL show no progress row. On a change's page, the row SHALL show in the dashboard instead.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** the details start with a progress row, followed by the artifact strip and then the first group, its line followed by "2/11 · 18%" under the line's right end
- **AND** "2/11 · 18%" is muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** the person shows its details
- **THEN** the progress row shows a full line and reads "16 · 100%"
- **AND** "16 · 100%" is muted, while the row's count shows in the success color

#### Scenario: A share that rounds to an end
- **GIVEN** a change with 1 of its 300 tasks checked, and another with 299 of its 300 tasks checked
- **WHEN** the person shows both changes' details
- **THEN** their progress rows read "1/300 · 1%" and "299/300 · 99%"

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** the person shows its details
- **THEN** the details show no progress row

### Requirement: Change time
A change's progress row SHALL start, under its line, with the change's time, muted, written as "Times in words" says, then, when it has a cost (see panel-data's "Costs read with the changes"), a dot and the cost, written as "Costs in words" says. A change with no time SHALL show neither, its count still at the end.

#### Scenario: Logged work
- **GIVEN** a change with 2 of its 11 tasks checked and 1 hour 13 minutes of busy time, costing $12.35
- **WHEN** the person shows its details
- **THEN** its progress row reads "1h 13m · $12" at the start and "2/11 · 18%" at the end
- **AND** "1h 13m · $12" is muted

#### Scenario: Short spans of work
- **GIVEN** changes with 37 seconds, 125 seconds and 13 minutes of busy time, whose requests can't be priced
- **WHEN** the person shows their details
- **THEN** their progress rows start with "1m", "2m" and "13m"

#### Scenario: No log
- **GIVEN** a change with no busy time and a rough span of 3 days
- **WHEN** the person shows its details
- **THEN** its progress row starts with "~3d"

#### Scenario: Less than a day
- **GIVEN** a change with no busy time, created and archived on the same day
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "<1d", its archive date in the middle (see "Archive date in the progress row")

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked and 2 minutes 5 seconds of busy time, costing $0.36
- **WHEN** the person shows its details
- **THEN** "16 · 100%" and "2m · $0.36" are both muted

#### Scenario: No time at all
- **GIVEN** a change with 2 of its 11 tasks checked, no timing log and no creation date
- **WHEN** the person shows its details
- **THEN** its progress row shows nothing at the start and "2/11 · 18%" at the end

### Requirement: Archive date in the progress row
An archived change's progress row SHALL show its archive date, written as "Archive dates in words" says, in the middle of the row, between its time at the start (see "Change time") and its count at the end, whatever their lengths. Where its archive time (see the `panel-data` spec) falls on another day in local time, an arrow and that day SHALL follow the date. Without a date in the folder's name, the row SHALL show nothing in the middle.

#### Scenario: Date and time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-show-change-time` with 4 minutes 50 seconds of busy time, costing $1.35
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row reads "5m · $1" at the start and "Dec 11" in the middle

#### Scenario: No time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-tidy-up` with no timing log and no creation date
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row shows nothing at the start and "Dec 11" in the middle

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment` with 13 minutes of busy time, whose requests can't be priced
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "13m" and shows nothing in the middle

#### Scenario: Archived the same day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-show-spent-times`, archived at 13:57 local time on Dec 19, with 1 hour 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row shows "Dec 19" in the middle

#### Scenario: Archived on another day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-tidy-up`, archived at 00:03 local time on Dec 20, with 1 hour 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row shows "Dec 19 → Dec 20" in the middle
- **AND** the progress row on its page shows "Dec 19 → Dec 20, 00:03" in the middle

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

### Requirement: Archived change rows
The Archived tab SHALL show one row per archived change, in the same form as an active change's row: a details button, the name, the task count with its progress line, and an open button. The name SHALL leave out the archive date that starts the change's folder name, which the change's progress row shows (see "Change time"). The accessible names of the two buttons SHALL use the whole folder name.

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
- **THEN** its artifact strip, progress row and task groups show under its row, as an active change's do

#### Scenario: Opening its page
- **WHEN** the person presses an archived change's open button
- **THEN** the change's page opens

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`, and both with their details hidden
- **WHEN** the person shows the archived change's details
- **THEN** they show on the Archived tab
- **AND** the active change's details stay hidden on the Active tab

### Requirement: Archived changes start closed
An archived change's details SHALL stay hidden until the person shows them, even when it has unchecked tasks and no active change does.

#### Scenario: Unchecked tasks
- **GIVEN** an archived change with 2 of its 3 tasks checked, and no active change with an unchecked task
- **WHEN** the archived changes show
- **THEN** its row shows "2/3"
- **AND** its details stay hidden

### Requirement: Archive months
The Archived tab SHALL divide its rows by the month of the date their folders' names start with, whatever their archive times, each month starting with a divider as tall as a row: a line, the month's short name and year, muted, a dot and its listed changes' busy times added up, then, when some have one, a dot and their costs added up, and a line to the row's end. A month without a busy time SHALL show the month alone. Changes without such a date SHALL come under "No date".

#### Scenario: Two months
- **GIVEN** the archive holds two changes archived in December 2026, with timing logs adding up to 4 hours 26 minutes and costs adding up to $12.35, then one archived in November 2026 with no log
- **WHEN** the Archived tab is shown
- **THEN** a divider reading "Dec 2026 · 4h 26m · $12" comes before the first two rows
- **AND** a divider reading "Nov 2026" comes before the third

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the Archived tab is shown
- **THEN** its row comes under a divider reading "No date"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for a divider's text and its lines
- **WHEN** the Archived tab is shown
- **THEN** the lines give way first, then the text ends in an ellipsis

#### Scenario: Archived in the next month
- **GIVEN** an archived change in the folder `2026-11-30-tidy-up`, archived at 00:03 local time on Dec 1
- **WHEN** the Archived tab is shown
- **THEN** its row comes under the divider for "Nov 2026"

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
While the Active or the Archived tab lists a change, the row of tabs SHALL end with the changes button, after a divider. It steps the details of the changes listed there through three states: only the first incomplete change's shown, then every change's, then none, and round again. The first incomplete change is the first active one with an unchecked task. Without one, and so always on the Archived tab, a press SHALL show every change's details while any are hidden.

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

### Requirement: Changes button's next step
A press of the changes button SHALL move on from the details as they show, however they were last shown or hidden: while the first incomplete change's are hidden, it SHALL show them, with only that change's current group open, and hide the others'; while they show and another change's don't, it SHALL show every change's; while every change's show, it SHALL hide them all. It SHALL leave the changes on the other tab as they are.

#### Scenario: Following the changes' own buttons
- **GIVEN** three active changes, the second of which has the first unchecked task
- **AND** the person hid that change's details and showed the first one's with their own buttons
- **WHEN** the person presses the changes button
- **THEN** the second change's details show
- **AND** the first change's details are hidden

#### Scenario: Back to the current group
- **GIVEN** every change's details are hidden, and the person had opened every group of the first incomplete change
- **WHEN** the person presses the changes button
- **THEN** that change's details show, with only the group holding its first unchecked task open

#### Scenario: The other tab's changes
- **GIVEN** every active change's details show
- **WHEN** the person shows every archived change's details on the Archived tab and then hides them again
- **THEN** the active changes' details still show on the Active tab

### Requirement: Changes button's tooltip and name
The changes button's tooltip SHALL name what a press does next, "Expand first incomplete", "Expand all" or "Collapse all", and its accessible name SHALL read "Expand the first incomplete change", "Expand all changes" or "Collapse all changes". With a single change listed, showing the first incomplete change's details shows every change's, so the button SHALL say "Expand all".

#### Scenario: Tooltip and name
- **GIVEN** three active changes, with only the first incomplete one's details shown
- **WHEN** the person points at or focuses the changes button
- **THEN** its tooltip reads "Expand all"
- **AND** its accessible name reads "Expand all changes"

#### Scenario: A single change
- **GIVEN** one active change, with unchecked tasks and its details hidden
- **WHEN** the person points at the changes button
- **THEN** its tooltip reads "Expand all", not "Expand first incomplete"

### Requirement: Expanding only what fits
Orca draws a panel only up to a certain size. When the details of every listed change wouldn't fit in it, a press of the changes button that shows every change's SHALL show those of the first changes that fit, at least one, and hide the others'. Its tooltip SHALL then read "Expand first <number>" and its accessible name "Expand the first <number> changes". Once those changes' details show, a press SHALL hide every change's.

#### Scenario: Many archived changes
- **GIVEN** 100 archived changes, with room for the details of only the first 17
- **WHEN** the person points at the changes button and presses it
- **THEN** its tooltip read "Expand first 17"
- **AND** the first 17 changes' details show, and the others' stay hidden

#### Scenario: Hiding them again
- **GIVEN** the changes button showed the details of the first 17 of 100 changes
- **WHEN** the person presses it again
- **THEN** no change's details show

### Requirement: List dashboard
Between the tabs and the list, the Active and Archived tabs SHALL show a dashboard that sums up the list: a row of cells, each a muted heading over a larger value, with no progress row under them. Both tabs' cells are "Spent", "Changes" and "Tasks", on each of the Active tab's states. Every cell SHALL be as wide as the others, whatever its text, and a heading or value too long for its cell SHALL end in an ellipsis.

#### Scenario: The active changes' dashboard
- **GIVEN** three active changes, one of them with every task checked, two of them with timing logs adding up to 1 hour 13 minutes and costs adding up to $4.36, and 5 of their 9 tasks checked, and rows show nothing at their end
- **WHEN** the Active tab is shown on "Active"
- **THEN** its dashboard shows "1h 13m" and "$4" under "Spent", "1/3" and "+2" under "Changes" and "5/9" and "+4" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: The archived changes' dashboard
- **GIVEN** four archived changes, three of them with every task checked, with timing logs adding up to 4 hours 26 minutes, whose requests can't be priced, and 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "4h 26m" under "Spent", "3/4" and "+1" under "Changes" and "6/8" and "+2" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: An empty list
- **GIVEN** a worktree with no active change
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "–" under "Spent", and "0" under "Changes" and "Tasks"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** the Active tab is shown
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

### Requirement: List dashboard alignment
A list dashboard SHALL have a vertical line before each of its cells, the first one included. Its first line SHALL be over the middle of the chevrons that start the list's rows, and the text of its first cell SHALL start where the rows' names start.

#### Scenario: Over the rows
- **GIVEN** the Active or the Archived tab lists changes
- **WHEN** it is shown
- **THEN** a line comes before each of the dashboard's cells
- **AND** the first line is over the middle of the rows' chevrons
- **AND** the first cell's heading and value start where the changes' names start

### Requirement: List dashboard's values
"Spent" SHALL add up the busy times of the listed changes that have one, written as in "Change time", or read "–" when none has one, and their costs, as "Spent cell by what rows show" says. "Changes" SHALL count the listed changes with every task checked, of the changes the tab lists; on the Archived tab, the older ones left out of the list SHALL not count. "Tasks" SHALL count the listed changes' checked tasks, of all their tasks. Both SHALL count as "Dashboard counts" says.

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

### Requirement: List dashboard of each Active state
On the Active tab, the dashboard SHALL sum up the changes that the tab's state lists, with the same cells on "Active", "Todo" and "Done": "Spent", "Changes" and "Tasks".

#### Scenario: Each state's dashboard
- **GIVEN** four active changes, with no costs: one with a timing log of 13 minutes and 2 of its 6 tasks checked; two with every task checked, with 3 and 1 tasks and timing logs of 1 hour and 5 minutes; and one without tasks or a log
- **WHEN** the Active tab is on "Todo", "Done" and "Active" in turn
- **THEN** on "Todo" its dashboard shows "13m" under "Spent", "0/1" and "+1" under "Changes" and "2/6" and "+4" under "Tasks"
- **AND** on "Done" it shows "1h 05m" under "Spent", "2" under "Changes" and "4" under "Tasks", and no other cell
- **AND** on "Active" it shows "1h 18m" under "Spent", "2/4" and "+2" under "Changes" and "6/10" and "+4" under "Tasks"

#### Scenario: A state with nothing listed
- **GIVEN** active changes, none with every task checked
- **WHEN** the Active tab is on "Done"
- **THEN** its dashboard shows "–" under "Spent", and "0" under "Changes" and "Tasks"

### Requirement: Tasks left in a list dashboard
A list dashboard's "Tasks" SHALL show in the warning color, with the number of unchecked tasks after "+" at the cell's right end in the danger color, while any listed task is unchecked, and in the default color, alone, once every one is checked. Its "Changes" SHALL show so too, with the number of changes not done, while any listed change isn't done.

#### Scenario: Tasks left
- **GIVEN** archived changes with 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "6/8" under "Tasks" in the warning color, and "+2" in the danger color

#### Scenario: On the Todo state
- **GIVEN** active changes listed on "Todo" with 2 of their 6 tasks checked
- **WHEN** the Active tab is on "Todo"
- **THEN** its dashboard shows "2/6" under "Tasks" in the warning color, and "+4" in the danger color

### Requirement: When the list dashboard shows
The dashboard SHALL show once the tab's changes have been read, and SHALL keep the last numbers read while a later read runs or after one fails. Before a first read has worked, while there is nowhere to read changes from, and on the Specs tab, no dashboard SHALL show. The tabs SHALL stay in place as it comes and goes.

#### Scenario: During the first read
- **GIVEN** the Active tab shows the busy indicator of its first read, with no dashboard
- **WHEN** the read finishes
- **THEN** the dashboard shows between the tabs and the list
- **AND** the tabs stay where they were

#### Scenario: A later read that fails
- **GIVEN** the Active tab shows its dashboard
- **WHEN** a read of the active changes fails
- **THEN** the dashboard still shows the numbers of the last read that worked

#### Scenario: Nowhere to read from
- **GIVEN** the focused worktree has no `openspec` folder
- **WHEN** the Active or the Archived tab shows its empty state
- **THEN** no dashboard shows

#### Scenario: On the Specs tab
- **WHEN** the Specs tab is selected
- **THEN** no dashboard shows

### Requirement: Times button in a list's Spent cell
While a list dashboard's "Spent" has a time, an info button SHALL follow its heading. Each press SHALL step what rows show at their end (see "Times at the end of rows"): nothing, then busy times, then costs, then nothing again. Its accessible name and tooltip SHALL say what the next press shows: "Show times", "Show costs" or "Hide costs". It SHALL look pressed while rows show times or costs.

#### Scenario: Showing the times
- **GIVEN** the Archived tab shows "4h 26m" under "Spent", and nothing shows at the end of rows
- **WHEN** the person presses the button labeled "Show times" after "Spent"
- **THEN** the busy times show at the end of rows
- **AND** the button's accessible name reads "Show costs", and it looks pressed

#### Scenario: Showing the costs
- **GIVEN** the busy times show at the end of rows
- **WHEN** the person presses the button labeled "Show costs"
- **THEN** the costs show at the end of rows in their place
- **AND** the button's accessible name reads "Hide costs"

#### Scenario: Hiding them
- **GIVEN** the costs show at the end of rows
- **WHEN** the person presses the button labeled "Hide costs"
- **THEN** nothing shows at the end of rows
- **AND** the button's accessible name reads "Show times", and it no longer looks pressed

#### Scenario: Nothing to show
- **GIVEN** the Active tab on "Done" shows "–" under "Spent"
- **WHEN** it is shown
- **THEN** no button follows "Spent"

### Requirement: Times at the end of rows
While rows show busy times, a change's row with a busy time SHALL show it before its count, muted, then a dot, or alone without a count. A group's row SHALL show its tasks' busy times added up (see "A task's busy time") before its count in the same way, and a task's row its own busy time, muted, before its details expander. A row without one, or with one that rounds to 0 seconds, SHALL show none. Every list and change page SHALL share the choice.

#### Scenario: A change, a group and a task
- **GIVEN** the times show, and an archived change with 3 minutes 5 seconds of busy time and 2 of its 4 tasks checked, whose details show a group "1. Work" with 2 of 3 tasks checked, of which task 1.1 has 1 minute and task 1.2 2 minutes 5 seconds of busy time
- **WHEN** its group is open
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

### Requirement: An open task's time
While rows show times or costs, a task whose details show SHALL end its full text with a dot and its amount, muted, instead of showing the amount before its details expander. The dot and the amount SHALL wrap together with the text's last word.

#### Scenario: A task's details
- **GIVEN** the times show, and task 1.1 has 1 minute 25 seconds of busy time and the text "Draw the change list. Verify that it shows in Orca."
- **WHEN** the person shows task 1.1's details
- **THEN** its full text ends with "Verify that it shows in Orca. · 1m", " · 1m" muted
- **AND** no time shows before its details expander

#### Scenario: Wrapping
- **GIVEN** a task whose details show, whose full text ends at the edge of its row while the times show
- **WHEN** its row is shown
- **THEN** the text's last word, the dot and the time move to the next line together

### Requirement: Guides under open chevrons
While a change's details show, in the Active or the Archived list, a guide SHALL run under the change's details button, and while a group's tasks show, a guide SHALL run under the group's chevron. A guide is a vertical line, 1px wide and in the color of the panel's dividers, under the middle of the button. It SHALL run from right under the button's row to the end of the last part of what the button shows. A task's details expander SHALL have no guide.

#### Scenario: An open change
- **GIVEN** a change whose details show, with its artifact strip, its progress row and two groups, the second one open
- **WHEN** the list is shown
- **THEN** a line runs under the middle of the change's details button, from right under its row, past the artifact strip, the progress row and both groups' rows, to the end of the second group's last task
- **AND** the line ends before the divider that ends the change's details

#### Scenario: An open group
- **GIVEN** an open group with two tasks
- **WHEN** its tasks are shown
- **THEN** a second line runs under the middle of the group's chevron, from right under the group's row to the end of its second task

#### Scenario: A task's details
- **GIVEN** an open group whose first task shows its details
- **WHEN** the group's tasks are shown
- **THEN** the group's line runs past the first task's full text to the end of the group's last task
- **AND** no line runs under the task's details expander

#### Scenario: Nothing open
- **GIVEN** a change whose details are hidden, and an open change with a collapsed group
- **WHEN** the list is shown
- **THEN** no line runs under the hidden change's details button
- **AND** no line runs under the collapsed group's chevron

#### Scenario: Several changes open
- **GIVEN** two changes whose details show
- **WHEN** the list is shown
- **THEN** each change's line runs along its own details and ends before the divider after them

#### Scenario: A change without tasks
- **GIVEN** a change without tasks whose details show
- **WHEN** the list is shown
- **THEN** its line runs past its artifact strip to the end of "No tasks yet."

#### Scenario: An archived change
- **GIVEN** an archived change whose details show
- **WHEN** the Archived tab is shown
- **THEN** a line runs under its details button along its details, as under an active change's

#### Scenario: Under the dashboard's first line
- **GIVEN** the Active tab lists a change whose details show
- **WHEN** it is shown
- **THEN** the change's line is in the column of the dashboard's first line

### Requirement: Guides take no room
A guide SHALL take no room of its own: every row it runs beside SHALL keep its place, and the line SHALL run through the space before what each row shows, crossing no text, mark or button.

#### Scenario: Beside the rows
- **GIVEN** a change whose details show, with an open group whose first task shows its details
- **WHEN** the list is shown
- **THEN** the artifact strip, the progress row, the groups' chevrons and the tasks' marks start to the right of the change's line
- **AND** the tasks' marks and the first task's full text start to the right of the group's line
- **AND** each task's mark starts where its group's title starts

### Requirement: Remembered details
A change whose details the person showed or hid, active or archived, SHALL show or hide them in the same way when the panel is hidden and shown again, and after Orca restarts, as SHALL a task whose details the person showed. A change the person has not shown or hidden SHALL follow the current change, as before.

#### Scenario: Details the person showed and hid
- **GIVEN** the person hid the current change's details and showed another change's
- **WHEN** the panel is hidden and shown again
- **THEN** the current change's details are hidden and the other change's show

#### Scenario: An archived change
- **GIVEN** the person showed an archived change's details
- **WHEN** Orca restarts and the panel opens on the Archived tab
- **THEN** that change's details show

#### Scenario: A task's details
- **GIVEN** task 2.1's details show
- **WHEN** the panel is hidden and shown again
- **THEN** task 2.1's details still show

#### Scenario: A change nobody touched
- **GIVEN** the person has not shown or hidden any change's details, and the current change is "add-data-worker"
- **WHEN** the panel is hidden, an agent checks the last task of "add-data-worker", and the panel is shown again
- **THEN** the next change with an unchecked task shows its details, and "add-data-worker" doesn't

### Requirement: Remembered view
The view the person chose for a change, and the artifact chosen in its Artifacts row, SHALL show again when its details show again, when the panel is hidden and shown again, and after Orca restarts. They SHALL be kept separately for the sample changes and each worktree, and forgotten with the change's other choices. A change with no chosen view, or whose chosen entry is now disabled, SHALL show Tasks. A view saved as Proposal, Specs or Design SHALL show as Artifacts with that artifact chosen.

#### Scenario: Hidden and shown again
- **GIVEN** the person chose Design in a change's Artifacts row
- **WHEN** the panel is hidden and shown again
- **THEN** that change's details show its Artifacts row, Design current, and "Design will show here."

#### Scenario: Details hidden and shown
- **GIVEN** the person chose Specs in a change's Artifacts row, then hid its details
- **WHEN** the person shows its details again
- **THEN** they show "Specs will show here."

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person chose Design for it in "main"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** "add-data-worker" shows Tasks there
- **AND** when Orca focuses "main" again, it shows Design

#### Scenario: An entry disabled since
- **GIVEN** the person showed a change's Spent view, and its timing log is then removed
- **WHEN** the change is read again
- **THEN** its details show Tasks, and Tasks is the current entry

#### Scenario: A change removed and added again
- **GIVEN** the person chose Design for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** it shows Tasks

#### Scenario: A view saved before the Artifacts entry
- **GIVEN** the panel saved Design as a change's view, from a strip that showed Design as an entry of its own
- **WHEN** the panel shows that change's details
- **THEN** Artifacts is the current entry, and its row shows Design current and "Design will show here."

### Requirement: Choices for each worktree
The choices the panel remembers about changes, their details, groups and tasks' details, SHALL be kept separately for the sample changes and for each worktree. A change SHALL show the choices made for it among the changes that show, never those made for a change of the same name elsewhere.

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person collapsed its current group in "main"
- **WHEN** Orca focuses "show-actual-changes" and its changes show
- **THEN** that group of "add-data-worker" is open there, following the current-group rule
- **AND** when Orca focuses "main" again, the group is collapsed

#### Scenario: Sample and worktree changes
- **GIVEN** the person hid the details of the sample change "add-data-worker"
- **WHEN** the person switches to a worktree with a current change "add-data-worker"
- **THEN** its details show

### Requirement: Remembered times
What rows show at their end SHALL be one choice for the whole panel, every list, change page and set of changes, remembered when the panel is hidden and shown again, and after Orca restarts. Until the person first presses a Spent cell's button, rows SHALL show nothing, except among changes for which an earlier version of the panel was left showing the times, which SHALL show busy times.

#### Scenario: Hidden and shown again
- **GIVEN** the person stepped rows to costs
- **WHEN** the panel is hidden and shown again
- **THEN** the costs still show at the end of rows

#### Scenario: Two worktrees
- **GIVEN** the person showed the times in worktree "main"
- **WHEN** Orca focuses worktree "show-actual-changes", where the person never pressed a Spent cell's button
- **THEN** the times show there too

### Requirement: Forgetting the choices about changes gone
Once a read that works no longer finds a change, the panel SHALL forget the choices about it, its details, groups and tasks' details, unless that change's page shows. An active change SHALL be judged by the reads of the active changes and an archived one by the reads of the archive. A read that fails, or finds nowhere to read from, SHALL forget nothing.

#### Scenario: A change removed and added again
- **GIVEN** the person collapsed the current group of "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its current group is open, following the current-group rule

#### Scenario: A failed read
- **GIVEN** the person collapsed the current group of "add-data-worker"
- **WHEN** a read fails, and the next one works
- **THEN** that group is still collapsed

#### Scenario: The archive isn't read
- **GIVEN** the person showed an archived change's details, and the Active tab is selected
- **WHEN** reads of the active changes finish
- **THEN** the archived change's details show once the person selects the Archived tab

### Requirement: Spent view
A change's Spent view SHALL show, under its artifact strip, a row for each phase of the change's time breakdown (see panel-data's "A change's time breakdown"), in its order, then its footer (see "Footer of the Spent view"). An open phase SHALL list its items under its row. The rows SHALL be drawn as the task groups and tasks are: a phase like a group, with a chevron and a guide while open, and an item like a task, its mark where its phase's name starts.

#### Scenario: Phases in order
- **GIVEN** a change whose log started explore, then apply, then verify
- **WHEN** the person shows its Spent view
- **THEN** rows for "Explore", "Apply" and "Verify" show first, in that order, then the footer

#### Scenario: An open phase
- **GIVEN** a change whose apply phase holds tasks 1.1 and 1.2, and whose apply phase is open
- **WHEN** its Spent view shows
- **THEN** rows for tasks 1.1 and 1.2 show under the "Apply" row
- **AND** a guide runs under the phase's chevron to the end of task 1.2's row
- **AND** each task's mark starts where "Apply" starts

#### Scenario: Lines before the first phase
- **GIVEN** a change whose log holds lines before its first phase started
- **WHEN** its Spent view shows
- **THEN** a phase row "Before a phase" shows first

### Requirement: Spent amounts
While rows show times or costs at their end, each phase and item row SHALL end with its amount in the Spent view's measure (see "Spent view's measure"), muted, then a line in the task counts' column, filled to the row's share of the change's total in that measure; a share above 0 SHALL fill some of it and one under the whole SHALL not fill it all. Its accessible name SHALL read "<share>% of the busy time" or "<share>% of the cost".

#### Scenario: Busy times
- **GIVEN** a change with 32 minutes of busy time, whose apply phase took 24 minutes and whose task 1.1 took 1 minute 54 seconds
- **WHEN** its Spent view shows busy times, with apply open
- **THEN** the "Apply" row ends with "24m" and a line filled to 75%
- **AND** task 1.1's row ends with "2m" and a line filled to 6%

#### Scenario: Costs
- **GIVEN** a change costing $17.27, whose apply phase cost $13.36
- **WHEN** its Spent view shows costs
- **THEN** the "Apply" row ends with "$13" and a line filled to 77%, named "77% of the cost"

#### Scenario: A tiny share
- **GIVEN** a change of 2 hours whose archive phase took 4 seconds
- **WHEN** its Spent view shows busy times
- **THEN** the "Archive" row's line is filled, if only a little

#### Scenario: Lines in one column
- **GIVEN** a change's Spent view, with a phase open
- **WHEN** it shows
- **THEN** every row's line ends at the right edge, in the column where the task groups' count lines end

### Requirement: Spent items
An item that ticks a task SHALL show the done mark, the task's number, muted, and its text's first line, as a task row does. An item that writes an artifact SHALL show a muted bullet, its file and, muted after a dot, how it was written. A phase with time left after its last item SHALL end with "After the last of these", muted, without a mark. A task ticked in the same edit as the one before it SHALL show "with <number>", muted, in place of its amount and line.

#### Scenario: A task item
- **GIVEN** an apply phase whose item ticks task 2.1, "Add the Spent view's rows", done
- **WHEN** the phase is open
- **THEN** its row shows a filled dot in the success color, "2.1", muted, and "Add the Spent view's rows"

#### Scenario: An artifact item
- **GIVEN** an explore phase whose first item created `proposal.md` and whose second edited `design.md`
- **WHEN** the phase is open
- **THEN** its first row shows a muted bullet, "proposal.md" and "created", muted
- **AND** its second row shows a muted bullet, "design.md" and "edited", muted

#### Scenario: Time after the last item
- **GIVEN** an apply phase with 1 minute 11 seconds of busy time after its last task was ticked, and rows showing busy times
- **WHEN** the phase is open
- **THEN** its last row reads "After the last of these", muted, and ends with "1m"

#### Scenario: Ticked in the same edit
- **GIVEN** an apply phase whose tasks 1.2 and 1.3 were ticked in one edit, and rows showing busy times
- **WHEN** the phase is open
- **THEN** task 1.2's row ends with its amount and line
- **AND** task 1.3's row ends with "with 1.2", muted, and no line

### Requirement: Unpriced time
A row whose requests can't all be priced SHALL show no amount and no line while its Spent view shows costs. A change none of whose requests can be priced SHALL show busy times in its Spent view while rows show costs, without changing the choice.

#### Scenario: A fast-mode request
- **GIVEN** rows show costs, and a change whose verify phase holds a request in fast mode, and whose other phases can be priced
- **WHEN** its Spent view shows
- **THEN** the "Verify" row ends with nothing, and the other phases' rows with their costs

#### Scenario: Nothing priced
- **GIVEN** rows show costs, and a change whose every request was made on a model the rates don't list
- **WHEN** its Spent view shows
- **THEN** its rows show busy times
- **AND** another change's Spent view still shows costs

### Requirement: Opening and closing phases
Each phase row SHALL start with a button that opens a collapsed phase and collapses an open one, named "Expand <phase>" or "Collapse <phase>". When a change's Spent view first shows, its latest phase SHALL be open and the others collapsed. A phase the person opened or collapsed, by its chevron or the phases button, SHALL stay so across reads, when the panel is hidden and shown again and after Orca restarts; the others SHALL follow the latest phase.

#### Scenario: The latest phase
- **GIVEN** a change in its apply phase, after explore
- **WHEN** the person shows its Spent view for the first time
- **THEN** "Apply" is open and "Explore" collapsed

#### Scenario: A new phase starts
- **GIVEN** a change whose Spent view shows apply open, a phase the person never pressed
- **WHEN** a read finds the verify phase started, with an item
- **THEN** "Verify" is open and "Apply" collapsed

#### Scenario: A phase the person opened
- **GIVEN** the person opened a change's explore phase
- **WHEN** the panel is hidden and shown again
- **THEN** "Explore" is still open

### Requirement: Remembered phase choices
The phases the person opened or collapsed SHALL be kept separately for the sample changes and each worktree, shared by a change's row and its page, and forgotten with the change's other choices when a read no longer finds it (see "Forgetting the choices about changes gone").

#### Scenario: On the page
- **GIVEN** the person collapsed the apply phase of "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Spent view
- **THEN** "Apply" is collapsed there too

#### Scenario: A change removed and added again
- **GIVEN** the person opened the explore phase of "add-data-worker", which is not its latest
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its latest phase is open and "Explore" collapsed

### Requirement: Reading a change's time
A change's time breakdown SHALL be read only while its Spent view shows: when it first shows, and again when a read finds the change's busy time changed. Until the first answer, the view SHALL show "Reading the time…", muted, under its strip. A read that fails SHALL show "Couldn't read the time: <reason>", muted, in its place, or keep the rows of an earlier answer.

#### Scenario: Showing the view
- **GIVEN** a change with a timing log, whose Spent view never showed
- **WHEN** the person presses its "Spent" entry
- **THEN** "Reading the time…" shows under its strip until its time tree replaces it

#### Scenario: Work goes on
- **GIVEN** a change's Spent view shows, and an agent finishes a turn on the change
- **WHEN** the next read of the changes finds its busy time grown
- **THEN** its time tree is read again and shows the new amounts

#### Scenario: Nothing new
- **GIVEN** a change's Spent view shows, and nothing is written to its log
- **WHEN** further reads of the changes finish
- **THEN** its time breakdown isn't read again

#### Scenario: A failed read
- **GIVEN** a change's Spent view, whose log the person's account may not read
- **WHEN** its time is read
- **THEN** the view shows "Couldn't read the time:" and the reason, muted

#### Scenario: A hidden view
- **GIVEN** a change's Spent view showed, then the person chose Tasks
- **WHEN** its busy time grows
- **THEN** its time breakdown isn't read

### Requirement: Spent entry
A change's "Spent" entry SHALL show the change's Spent view (see "Spent view") under its strip. It SHALL be enabled only for a change with a timing log, and disabled for one whose time is only a rough span, or that has no time at all.

#### Scenario: A change with a timing log
- **GIVEN** a change with 13 minutes of busy time from its timing log
- **WHEN** the person shows its details
- **THEN** its strip shows an enabled "Spent" entry after "Tasks"

#### Scenario: Showing the time
- **GIVEN** a change with a timing log, whose details show its task groups
- **WHEN** the person presses "Spent"
- **THEN** its time tree shows under the strip, starting with its first phase, in place of the groups
- **AND** Spent is the current entry, and the names of Tasks and Artifacts are muted

#### Scenario: Back to Tasks from the time
- **GIVEN** a change whose details show its Spent view
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, and Tasks is the current entry

#### Scenario: A rough span only
- **GIVEN** a change without a timing log, created 3 days ago
- **WHEN** the person shows its details
- **THEN** its "Spent" entry is disabled

#### Scenario: No time at all
- **GIVEN** a change with neither a timing log nor a creation date
- **WHEN** the person shows its details
- **THEN** its "Spent" entry is disabled

### Requirement: Artifacts row
While a change shows its Artifacts view, a row of entries SHALL show right under its strip, drawn as the strip's entries are: one for each of the change's artifacts other than tasks, in their order, named after it. The entries of blocked and skipped artifacts SHALL be disabled. The current entry SHALL be the artifact last chosen in the row for that change while it is enabled, otherwise the first enabled one, and its view SHALL show under the row.

#### Scenario: The row on a spec-driven change
- **GIVEN** a change whose proposal, specs and design are done, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** a row shows "Proposal", "Specs" and "Design" in that order, under the strip
- **AND** Proposal is its current entry, and the change's proposal shows under the row

#### Scenario: Blocked and skipped artifacts in the row
- **GIVEN** a change that skips specs and whose design is blocked, showing its Artifacts row
- **WHEN** the person presses its "Specs" or "Design" entry
- **THEN** both entries are disabled, and the Proposal view still shows, with Proposal current

#### Scenario: The last choice comes back
- **GIVEN** the person chose Design in a change's Artifacts row, then pressed "Tasks"
- **WHEN** the person presses "Artifacts" again
- **THEN** Design is the row's current entry and "Design will show here." shows under it

#### Scenario: A choice disabled since
- **GIVEN** the person chose Specs in a change's Artifacts row, and the change is then marked to skip specs
- **WHEN** the change is read again
- **THEN** its Artifacts row shows Proposal as the current entry, and its Proposal view under it

#### Scenario: A narrow row
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** a change shows its Artifacts row
- **THEN** its three entries stay on one row
- **AND** "Proposal", the longest name, ends in an ellipsis before the others are shortened

### Requirement: Costs in words
Wherever the panel shows a cost, it SHALL write it as "$" and the dollars: whole dollars, rounded, from $1 on, as "$13", and two decimals under $1, as "$0.36". An amount that two decimals would write as "$1.00" SHALL read "$1". No cost SHALL show a "~".

#### Scenario: Dollars and cents
- **GIVEN** costs of $0.50, $0.994, $0.995, $1.49, $1.50, $12.35 and $340.86
- **WHEN** the panel shows them
- **THEN** they read "$0.50", "$0.99", "$1", "$1", "$2", "$12" and "$341"

### Requirement: Spent cell by what rows show
A dashboard's "Spent" cell SHALL follow what rows show at their end (see "Times button in a list's Spent cell"). While they show nothing, it SHALL read "Spent" over the time, with the cost, when there is one, small and in the success color at the cell's right end, on the time's baseline. While they show busy times, it SHALL read "Busy" over the time alone, and while they show costs, "Cost" over the cost alone, or "–" without one. A cell without the button SHALL read "Spent", whatever rows show.

#### Scenario: Time and cost
- **GIVEN** the Archived tab lists changes with 4 hours 26 minutes of busy time costing $12.35, and rows show nothing at their end
- **WHEN** it is shown
- **THEN** its dashboard shows "4h 26m" under "Spent", and "$12" at the cell's right end, small and in the success color

#### Scenario: Busy times
- **GIVEN** the same changes, and rows show busy times
- **WHEN** the Archived tab is shown
- **THEN** its first cell shows "4h 26m" under "Busy", with no cost


#### Scenario: Costs
- **GIVEN** the same changes, and rows show costs
- **WHEN** the Archived tab is shown
- **THEN** its first cell shows "$12" under "Cost"

#### Scenario: Neither
- **GIVEN** rows show costs, and the Active tab on "Done" lists no change
- **WHEN** it is shown
- **THEN** its first cell shows "–" under "Spent"

#### Scenario: A rough span
- **GIVEN** rows show costs, and an active change with no timing log and a rough span of 3 days
- **WHEN** its page shows
- **THEN** its first cell shows "~3d" under "Spent", with no button

#### Scenario: A narrow cell
- **GIVEN** a panel too narrow for the time and the cost in the Spent cell
- **WHEN** the Archived tab is shown
- **THEN** the time keeps its width and the cost ends in an ellipsis

### Requirement: Long times in the Spent cell
Under "Spent", a dashboard's "Spent" cell SHALL show a busy time of 10 hours or more in whole hours, rounded to the nearest, after a small muted "≈", such as "≈14h"; under "Busy" it SHALL keep its minutes. Under "Spent", with a cost and a busy time of an hour or more, the cell SHALL take at least a third of the dashboard's row, the other cells sharing the rest equally; otherwise every cell SHALL take an equal share.

#### Scenario: A long time, rounded
- **GIVEN** the Archived tab lists changes with 13 hours 55 minutes of busy time costing $374, and rows show nothing at their end
- **WHEN** it is shown
- **THEN** its first cell shows "≈14h" under "Spent", "≈" small and muted, and "$374" at its right end
- **AND** the cell takes at least a third of the dashboard's row
- **WHEN** rows show busy times
- **THEN** the cell shows "13h 55m" under "Busy", and takes an equal share of the row

#### Scenario: A short time and a cost
- **GIVEN** the Active tab lists changes with 13 minutes of busy time costing $6, and rows show nothing at their end
- **WHEN** it is shown
- **THEN** its first cell shows "13m" under "Spent" and "$6" at its right end, and takes an equal share of the row

### Requirement: Dashboard counts
A list dashboard's "Changes" and "Tasks", and a change dashboard's "Tasks", SHALL count as a change's row counts its tasks: the number alone, in the default color, once every one is done, else `<done>/<total>` in the warning color, with "+" and the number left at the cell's right end, small and in the danger color. A count of nothing SHALL read "0".

#### Scenario: Some left
- **GIVEN** the Active tab lists 3 changes, 1 of them with every task checked, and 5 of their 9 tasks checked
- **WHEN** it is shown on "Active"
- **THEN** its dashboard shows "1/3" under "Changes" and "5/9" under "Tasks", both in the warning color
- **AND** "+2" and "+4" at the right ends of those cells, in the danger color

#### Scenario: All done
- **GIVEN** the Active tab on "Done" lists 2 changes with 4 tasks, all checked
- **WHEN** it is shown
- **THEN** its dashboard shows "2" under "Changes" and "4" under "Tasks", with no number left

### Requirement: Phases button
While a change's Spent view shows, in the list or on its page, its artifact strip SHALL end with a button, after a divider, that opens every phase with items while any of them is collapsed, and collapses them all once every one is open. It SHALL be named "Expand all phases" or "Collapse all phases", with the tooltip "Expand all" or "Collapse all". Without a phase with items, or until the change's time is read, the strip SHALL show no such button.

#### Scenario: Expanding every phase
- **GIVEN** a change's Spent view shows explore, apply and verify, each with items, and only verify open
- **WHEN** the person presses "Expand all phases"
- **THEN** all three phases are open
- **AND** the button is named "Collapse all phases"

#### Scenario: Collapsing them all
- **GIVEN** every phase with items is open
- **WHEN** the person presses "Collapse all phases"
- **THEN** every phase is collapsed

#### Scenario: Remembered as the chevrons' choices
- **GIVEN** the person expanded every phase of "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Spent view
- **THEN** every phase with items is open there too

#### Scenario: Another view
- **GIVEN** a change whose details show its Tasks view
- **WHEN** they show
- **THEN** its strip ends with the groups button, and no phases button

### Requirement: Dividers under open groups and phases
An open group, and an open phase or footer branch of a Spent view, SHALL end with a divider, as a change's details do (see "Details divider"), with the same space around it. Where another divider follows it, it SHALL draw none, so two dividers never stand together: an open group or "Wall time" that is the last of a change's details, which end with the change's own, and an open phase that is the last, which the footer's divider follows.

#### Scenario: An open group
- **GIVEN** a change whose details show two groups, the first one open
- **WHEN** the list is shown
- **THEN** a divider follows the first group's last task, before the second group's row

#### Scenario: The last group
- **GIVEN** a change whose details show two groups, the second one open
- **WHEN** the list is shown
- **THEN** one divider follows the second group's last task: the one that ends the change's details

#### Scenario: An open phase
- **GIVEN** a change's Spent view, its apply phase open and followed by verify
- **WHEN** it shows
- **THEN** a divider follows apply's last item

#### Scenario: The last phase
- **GIVEN** a change's Spent view, its last phase open
- **WHEN** it shows
- **THEN** one divider follows that phase's last item: the footer's

#### Scenario: The wall time open in the list
- **GIVEN** a change's Spent view in the list, "Wall time" open in its footer
- **WHEN** it shows
- **THEN** one divider follows the last phase's row under "Wall time": the one that ends the change's details

### Requirement: Nothing to open
A branch of a tree, a change's, a group's or a phase's, with nothing under it SHALL show its chevron disabled and pointing right, open or not, and SHALL show no guide and no divider. A choice made for it before SHALL be kept, so it opens as chosen once it has something under it.

#### Scenario: A phase without items
- **GIVEN** a change's Spent view whose archive phase holds no items
- **WHEN** it shows
- **THEN** the "Archive" row's chevron is disabled and points right
- **AND** nothing shows under it

#### Scenario: The latest phase without items
- **GIVEN** a change whose latest phase, verify, holds no items yet, and which the person never opened or collapsed
- **WHEN** its Spent view shows
- **THEN** "Verify" shows collapsed, its chevron disabled

#### Scenario: Items come later
- **GIVEN** a change whose latest phase, verify, holds no items, its chevron disabled, and which the person never opened or collapsed
- **WHEN** a read finds an item in it
- **THEN** "Verify" is open, showing the item

### Requirement: What a Spent row's requests ran on
While rows show nothing at their end, each phase and item row of a Spent view SHALL end, in place of its amount, with what its requests ran on, the model family and effort with the most output tokens, then the most requests, and "+<n>" for the n others, then a dot and its share of the change's busy time in whole percent, muted, then its line. A row without recorded requests SHALL show its share alone.

#### Scenario: One model
- **GIVEN** rows show nothing, and a change whose apply phase took 46% of its busy time, all its requests on Opus at high effort
- **WHEN** its Spent view shows
- **THEN** the "Apply" row ends with "Opus high · 46%" and a line filled to 46%

#### Scenario: Several models
- **GIVEN** rows show nothing, and a phase whose requests ran mostly on Opus at max effort and some on another model
- **WHEN** its Spent view shows
- **THEN** its row ends with "Opus max +1 · " and its share

#### Scenario: No requests recorded
- **GIVEN** rows show nothing, and a phase whose lines record no requests, with 12% of the busy time
- **WHEN** its Spent view shows
- **THEN** its row ends with "12%"

### Requirement: Spent view's measure
A change's Spent view SHALL show costs while rows show costs at their end (see "Times button in a list's Spent cell"), and busy times while they show busy times. Every Spent view, in the list and on the changes' pages, SHALL follow that one choice.

#### Scenario: Costs
- **GIVEN** a change's Spent view shows busy times, and rows show busy times
- **WHEN** the person presses the Spent cell's "Show costs" button
- **THEN** its rows show costs

#### Scenario: Two Spent views
- **GIVEN** two changes show their Spent views, and rows show busy times
- **WHEN** the person steps rows to costs
- **THEN** both show their costs

### Requirement: Wall time in the Spent view
A change's Spent view SHALL end with a row for its wall time (see panel-data's "A change's wall time"), a branch of its footer (see "Footer of the Spent view"): "Wall time", then, muted after a dot, its busy time's share of it in whole percent and "busy", and at its end the time, muted, with no line, whatever rows show at their end. The share SHALL pass 100% when sessions that worked at once add up to more. A wall time of nothing SHALL show no share.

#### Scenario: The last row
- **GIVEN** a change whose log's first and last lines are 59 minutes apart, with 32 minutes of busy time, its phases and its footer's branches all collapsed
- **WHEN** its Spent view shows
- **THEN** its last row reads "Wall time · 54% busy" and ends with "59m"

#### Scenario: Sessions at once
- **GIVEN** a change with a wall time of 60 minutes and 90 minutes of busy time
- **WHEN** its Spent view shows
- **THEN** its wall time's row reads "Wall time · 150% busy" and ends with "1h 00m"

#### Scenario: A log of one moment
- **GIVEN** a change whose log's lines all have the same time
- **WHEN** its Spent view shows
- **THEN** its wall time's row reads "Wall time" and ends with "0m"

### Requirement: Times in words
A busy time (see panel-data's "A change's busy time") SHALL read in whole minutes, with no seconds: "<1m" under half a minute, the minutes rounded to the nearest under an hour, but never to 60, and hours and two-digit minutes from an hour on. A rough span (see panel-data's "A change's rough span") SHALL read "~<days>d", or "<1d" under a whole day.

#### Scenario: Busy times
- **GIVEN** busy times of 20 seconds, 37 seconds, 125 seconds, 13 minutes, 59 minutes 50 seconds and 73 minutes
- **WHEN** the panel shows them
- **THEN** they read "<1m", "1m", "2m", "13m", "59m" and "1h 13m"

#### Scenario: Rough spans
- **GIVEN** rough spans of 3 days and of less than a day
- **WHEN** the panel shows them
- **THEN** they read "~3d" and "<1d"

### Requirement: Narrow progress row
When an archived change's progress row can't hold its time, its archive date and its count, the time and the count SHALL be shortened with an ellipsis, the date kept whole in the middle.

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for an archived change's progress row
- **WHEN** the person shows its details
- **THEN** its archive date shows whole in the middle, and the time and the count end in an ellipsis

### Requirement: Costs at the end of rows
While rows show costs, each change, group and task row SHALL show its cost where it would show its busy time: a change's own, a group's its tasks' added up and a task's its own (see panel-data's "Costs read with the changes"), written as "Costs in words" says, muted. A row without a cost SHALL show none.

#### Scenario: Costs at the end of rows
- **GIVEN** the costs show, and a change costing $4.20 with 2 of its 4 tasks checked, whose open group "1. Work" has 2 of its 3 tasks checked: task 1.1, costing $0.40, and task 1.2, costing $1.10
- **WHEN** its details show
- **THEN** the change's row ends with "$4 · 2/4"
- **AND** the group's row ends with "$2 · 2/3", task 1.1's with "$0.40" and task 1.2's with "$1"

### Requirement: Footer of the Spent view
A change's Spent view SHALL end, under its phases, with a footer: a divider across the view, then the branches "Models", "Tokens" and "Wall time", in that order. Each SHALL be drawn as a phase is, its chevron in the phases' chevrons' column, named "Expand <branch>" or "Collapse <branch>", and its rows as items, each starting with a muted bullet. A branch SHALL be collapsed until the person opens it. Models and Tokens SHALL not show for a change whose log records no requests.

#### Scenario: Shown for the first time
- **GIVEN** a change whose log records requests, and whose Spent view never showed
- **WHEN** the person shows its Spent view
- **THEN** a divider across the view follows its last phase
- **AND** "Models", "Tokens" and "Wall time" follow the divider, in that order, all collapsed

#### Scenario: No requests recorded
- **GIVEN** a change whose log records no requests
- **WHEN** its Spent view shows
- **THEN** its footer holds "Wall time" alone

#### Scenario: Expanding every phase
- **GIVEN** a change's Spent view, its footer's branches collapsed
- **WHEN** the person presses "Expand all phases"
- **THEN** every phase with items is open, and the footer's branches are still collapsed

### Requirement: Remembered footer choices
The branches of a Spent view's footer that the person opened or collapsed SHALL be remembered for each change as its phases are (see "Remembered phase choices"): when the panel is hidden and shown again and after Orca restarts, separately for the sample changes and each worktree, shared by the change's row and its page, and forgotten with the change's other choices.

#### Scenario: Hidden and shown again
- **GIVEN** the person opened "Models" in a change's Spent view
- **WHEN** the panel is hidden and shown again
- **THEN** "Models" is still open, and "Tokens" and "Wall time" collapsed

#### Scenario: On the page
- **GIVEN** the person opened "Tokens" for "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Spent view
- **THEN** "Tokens" is open there too

### Requirement: Models in the Spent view
"Models" SHALL hold a row for each model, effort and speed the change's requests ran on, the most output tokens first, then the most requests. A row SHALL show the model's family and version, its effort and, for fast mode, "fast", then, muted after a dot, how many requests.

#### Scenario: Two models
- **GIVEN** a change whose log records 40 requests on `claude-opus-5-5` at high effort, with 100,000 output tokens, and 223 on `claude-fable-5-2` at max effort, with 300,000
- **WHEN** the person opens "Models"
- **THEN** the first row under it reads "Fable 5.2 max · 223 requests" and the second "Opus 5.5 high · 40 requests"

#### Scenario: Fast mode
- **GIVEN** a change whose log records one request on `claude-opus-5-5` at high effort in fast mode
- **WHEN** the person opens "Models"
- **THEN** a row reads "Opus 5.5 high fast · 1 request"

#### Scenario: A model of another form
- **GIVEN** a change whose log records requests on a model named `local-model`, at no effort
- **WHEN** the person opens "Models"
- **THEN** its row starts with "local-model"

### Requirement: Models by output tokens
While a Spent view shows busy times (see "Spent view's measure"), which the log doesn't record by model, "Models" SHALL show output tokens in their place: "output tokens" after its name, muted after a dot, and the change's at its end, and each of its rows ending with its own, muted, and a line filled to its share of them, named "<share>% of the output tokens".

#### Scenario: Two models
- **GIVEN** rows show busy times, and a change with 300,000 output tokens on Fable at max effort and 100,000 on Opus at high effort
- **WHEN** "Models" is open
- **THEN** its row reads "Models · output tokens" and ends with "400k"
- **AND** the Fable row ends with "300k" and a line filled to 75%, and the Opus one with "100k" and a line filled to 25%

### Requirement: Models by cost
While a Spent view shows costs (see "Spent view's measure"), "Models" SHALL read alone, with nothing after it, and end with the cost of the change's requests that can be priced. Each of its rows SHALL end with its cost and a line filled to its share of that, named "<share>% of the cost", or with nothing when its requests can't be priced.

#### Scenario: One that can't be priced
- **GIVEN** rows show costs, and a change whose requests cost $12 on Fable at max effort and $2 on Opus at high effort, and ran on Opus in fast mode too
- **WHEN** "Models" is open
- **THEN** its row reads "Models" and ends with "$14"
- **AND** the Fable row ends with "$12" and a line filled to 86%, and the Opus one with "$2" and a line filled to 14%
- **AND** the fast mode row ends with nothing

### Requirement: Tokens in the Spent view
"Tokens" SHALL split the cost of the change's requests that can be priced by kind of token: cache reads, cache writes, thinking, answers, which are the output but for the thinking, and input. It SHALL end with that cost, and hold a row for each kind, the most costly first: its name, its token count, muted after a dot, its cost, and a line filled to its share, named "<share>% of the cost". It SHALL show costs while rows show busy times too. A kind under 0.5% of the whole SHALL not show.

#### Scenario: Kinds by cost
- **GIVEN** rows show busy times, and a change whose requests, all on a model priced per million tokens at $20 for output, $0.20 for cache reads, $8 for cache writes and $4 for input, record 30,000 output tokens, 20,000 of them thinking, 1,000,000 read from the cache, 50,000 written to it and 400 of input
- **WHEN** the person opens "Tokens"
- **THEN** its row ends with "$1"
- **AND** its rows read "Cache writes · 50k", "Thinking · 20k", "Cache reads · 1M" and "Answers · 10k", and end with "$0.40", "$0.40", "$0.20" and "$0.20"
- **AND** no row shows for the input

#### Scenario: Nothing priced
- **GIVEN** a change none of whose requests can be priced, which record 60,000 tokens read from the cache, 10,000 written to it and 30,000 of output, 20,000 of them thinking
- **WHEN** the person opens "Tokens"
- **THEN** its row ends with "100k"
- **AND** its first row reads "Cache reads", with nothing after it, and ends with "60k" and a line filled to 60%, named "60% of the tokens"

### Requirement: Footer shares alone
While rows show nothing at their end, each row under the footer's branches SHALL end with its share in whole percent in place of its amount, then its line. "Models" SHALL then end with the model family and effort that ran most and "+<n>" for the n others, as "What a Spent row's requests ran on" says, "Tokens" with nothing, and "Wall time" with its time, as always.

#### Scenario: Shares
- **GIVEN** rows show nothing, and a change with 71% of its output tokens on Opus at high effort and the rest on two other models, each at max effort
- **WHEN** its Spent view shows, with "Models" open
- **THEN** the "Models" row ends with "Opus high +2"
- **AND** the first row under it ends with "71%" and a line filled to 71%

### Requirement: Wall time by phase
"Wall time" SHALL hold a row for each phase of the change's time breakdown, in its order: the phase's name, its busy time and "busy", muted after a dot, then its wall time (see panel-data's "A phase's wall time"), muted, and a line filled to its share of the change's wall time, named "<share>% of the wall time".

#### Scenario: Three phases
- **GIVEN** rows show busy times, and a change with a wall time of 59 minutes, whose explore phase has 5 minutes of busy time and 26 of wall time, apply 24 and 28, and verify 3 and 5
- **WHEN** the person opens "Wall time"
- **THEN** its rows read "Explore · 5m busy", "Apply · 24m busy" and "Verify · 3m busy"
- **AND** they end with "26m", "28m" and "5m", and lines filled to 44%, 47% and 8%

### Requirement: Token counts in words
A count of tokens SHALL read in at most three digits: whole under a thousand, in whole thousands with "k" under a million, and from a million on in millions with "M", with one decimal under ten million unless it is 0.

#### Scenario: Counts
- **GIVEN** counts of 940, 34,259, 999,600, 1,492,100, 2,000,000 and 12,345,678 tokens
- **WHEN** the panel shows them
- **THEN** they read "940", "34k", "1M", "1.5M", "2M" and "12M"

### Requirement: Session's dot on a change's row
While an open session of the focused worktree is on an active change, that change's row on the Active tab SHALL show the session's dot: the one that starts its row in the Sessions footer, yellow or gray, and pulsing in step with it while the session needs the person. The dot SHALL show whether or not the footer is collapsed, and SHALL change and go when the footer's does. An archived change's row SHALL show none.

#### Scenario: An agent works
- **GIVEN** the Active tab lists "add-session-footer" and "tidy-up", and an open session whose agent works is on "add-session-footer"
- **WHEN** a few seconds pass
- **THEN** the row of "add-session-footer" shows a yellow dot, as the session's row in the footer does, which doesn't move
- **AND** the row of "tidy-up" shows none

#### Scenario: An agent asks for permission
- **GIVEN** a change's row shows a yellow dot that doesn't move
- **WHEN** that session's agent asks the person to allow a command
- **THEN** within a second the row's dot shrinks and grows back, a second each, in step with the session's in the footer

#### Scenario: An agent finishes its turn
- **GIVEN** a change's row shows a yellow dot
- **WHEN** that session's agent finishes its turn
- **THEN** within a second the row shows a gray dot, as large as the yellow one, which doesn't move

#### Scenario: The footer is collapsed
- **GIVEN** a change's row shows a session's dot
- **WHEN** the person collapses the Sessions footer
- **THEN** the row still shows the dot

#### Scenario: The session is closed
- **GIVEN** a change's row shows the dot of the only session on it
- **WHEN** the person closes that session's terminal
- **THEN** within 5 seconds the row shows no dot

#### Scenario: Another worktree focused
- **GIVEN** a change's row shows a session's dot
- **WHEN** Orca focuses another worktree
- **THEN** no row shows a dot until the sessions of that worktree are read

#### Scenario: The Archived tab
- **GIVEN** an open session just archived the change "tidy-up"
- **WHEN** the person shows the Archived tab
- **THEN** the row of "tidy-up" shows no dot

#### Scenario: Sample changes
- **WHEN** the sample changes show
- **THEN** the dots of the sample sessions stand on the rows of the sample changes they are on

### Requirement: The change a session is on
A session SHALL count as being on one change at most: the one whose timing log it wrote to last. The other changes it worked on SHALL show no dot for it, though the footer lists them under it. A session that wrote last to an archived change's log, or to none, SHALL be on no active change.

#### Scenario: A session that moved on
- **GIVEN** a session that worked on "add-about-page" and then started on "add-session-footer", both active
- **WHEN** the Active tab shows
- **THEN** the row of "add-session-footer" shows its dot, and that of "add-about-page" none

#### Scenario: A session that archived its change
- **GIVEN** a session that worked on "tidy-up", went on to "add-about-page" and archived that one
- **WHEN** the Active tab shows
- **THEN** no row shows a dot for that session, that of "tidy-up" neither

#### Scenario: A session without a logged change
- **GIVEN** an open session that explores an idea with no change yet, and one of an agent other than Claude Code
- **WHEN** the Active tab shows
- **THEN** no row shows a dot for either

### Requirement: Several sessions on one change
With several open sessions on one change, its row SHALL show one dot: that of a session that needs the person, or without one, of a session whose agent works, or else of an idle one.

#### Scenario: One works and one waits
- **GIVEN** two open sessions on "add-session-footer", one working and one waiting for the person to allow a command
- **WHEN** the Active tab shows
- **THEN** its row shows one dot, yellow and pulsing

#### Scenario: The person answers
- **GIVEN** that pulsing dot
- **WHEN** the person answers and that session's agent works on
- **THEN** the row's dot is yellow and no longer moves

### Requirement: Place of a session's dot
The dot SHALL stand right after the change's name. Names SHALL start at the same place with a dot and without one. A name too long for its row SHALL end in an ellipsis before the dot, and the dot, the amount, the count and its progress line SHALL keep their full width. Nothing in the row SHALL move as the dot pulses, or as its session's status changes.

#### Scenario: A short name
- **GIVEN** two changes, one with a session on it, whose names fit in their rows
- **WHEN** the Active tab shows
- **THEN** both names start at the same place, and the dot stands right after the name it belongs to
- **AND** both counts' progress lines still line up at the right edge

#### Scenario: A long name in a narrow panel
- **GIVEN** a panel 220 px wide, and a session on a change whose name is longer than its row has room for
- **WHEN** the Active tab shows
- **THEN** the name ends in an ellipsis, then come the dot and the change's whole count with its progress line

#### Scenario: From one status to the next
- **GIVEN** a change whose name ends in an ellipsis before a session's dot
- **WHEN** the session's agent finishes its turn, and later starts its next one
- **THEN** the name is shortened at the same place throughout

### Requirement: Proposal view
A change's Proposal view SHALL show, under its Artifacts row, a row for each `##` section of the change's proposal, named as the file names it, in the file's order. An open section SHALL show its text under its row. The rows SHALL be drawn as the task groups are: a chevron, a guide while open, the divider that ends an open group, and what is under the row starting where its name starts. Text before the first section, other than the file's title, SHALL show above the rows.

#### Scenario: A spec-driven proposal
- **GIVEN** a change whose `proposal.md` has the title "# Proposal" and the sections "## Why", "## What Changes", "## Capabilities" and "## Impact"
- **WHEN** its Proposal view shows for the first time
- **THEN** rows for "Why", "What Changes", "Capabilities" and "Impact" show in that order, each open, with its text under it
- **AND** "Proposal", the file's title, shows nowhere under the Artifacts row

#### Scenario: A section the schema doesn't name
- **GIVEN** a proposal with a section "## Rollout" after its "## Impact"
- **WHEN** its Proposal view shows
- **THEN** a row "Rollout" shows after "Impact", with its text under it

#### Scenario: A proposal without sections
- **GIVEN** a `proposal.md` that holds two paragraphs and no `##` heading
- **WHEN** its Proposal view shows
- **THEN** both paragraphs show under the Artifacts row, and no section's row

#### Scenario: A heading inside a code block
- **GIVEN** a proposal whose "## Impact" section holds a code block with the line `## Not a section`
- **WHEN** its Proposal view shows
- **THEN** that line shows in the code block under "Impact", and no row is named after it

#### Scenario: A section with nothing in it
- **GIVEN** a proposal whose "## Impact" section holds only an HTML comment, as OpenSpec's template has it
- **WHEN** its Proposal view shows
- **THEN** the "Impact" row's chevron is disabled, and no text of the comment shows

#### Scenario: On the page
- **GIVEN** the page for a change with a proposal
- **WHEN** its Proposal view shows there
- **THEN** its sections' chevrons start at the page's left edge

### Requirement: Item count of a proposal's section
The row of a section whose text has a list SHALL end with the number of the list's items, muted, those nested in another left out. The "Capabilities" section's row SHALL end with the number of its capabilities instead. A section without either SHALL show no number.

#### Scenario: Changes counted
- **GIVEN** a proposal whose "What Changes" section lists six changes, one of them with three items under it, and whose "Why" section is one paragraph
- **WHEN** its Proposal view shows
- **THEN** the "What Changes" row ends with "6", muted
- **AND** the "Why" row ends with no number

#### Scenario: Capabilities counted
- **GIVEN** a proposal that names one new capability and two modified ones
- **WHEN** its Proposal view shows
- **THEN** the "Capabilities" row ends with "3"

### Requirement: A proposal's text
A proposal's paragraphs and bulleted lists, nested ones too, SHALL show whole, in the size of the panel's other rows, going on to further lines where they don't fit on one. Each item SHALL start with a muted bullet, and a nested one further in. Bold text SHALL show bold and inline code as code, without their Markdown marks. A heading inside a section SHALL show as a bold line of its own. HTML comments SHALL not show.

#### Scenario: Bold text and code
- **GIVEN** a proposal with the item "- **Reading.** The worker reads `proposal.md` on its own."
- **WHEN** its section shows
- **THEN** the item shows a muted bullet, "Reading." in bold, and "proposal.md" as code
- **AND** no `**` and no backtick shows

#### Scenario: Items under an item
- **GIVEN** a proposal whose last item is "- **Not covered:**", with two items indented under it
- **WHEN** its section shows
- **THEN** both show under "Not covered:", each with a bullet of its own that starts further in

#### Scenario: A second paragraph in an item
- **GIVEN** a list whose first item has two items indented under it, then a paragraph indented as they are
- **WHEN** its section shows
- **THEN** the paragraph shows after the two items, under the first item's text and without a bullet, and the list goes on with its second item

#### Scenario: Lines joined
- **GIVEN** a paragraph that `proposal.md` breaks over three lines
- **WHEN** its section shows
- **THEN** it shows as one paragraph, with a space where each line ended

#### Scenario: A narrow panel
- **GIVEN** a panel 280px wide and an item of 300 characters that names a file by a path longer than a line
- **WHEN** its section shows
- **THEN** all of the item shows, on several lines that start under its first word, and nothing is cut or reaches past the panel's edge

### Requirement: Signs in a proposal that look like Markdown's
A proposal's words SHALL show even where a line of it looks like something that Markdown hides. An HTML comment that starts inside a paragraph SHALL end in that paragraph, or else show as text; only one that starts a block MAY go on over blank lines. A line such as `[label]: text` SHALL be taken for a link's address, and left out, only where it is an address that a link of the proposal names.

#### Scenario: A label in brackets
- **GIVEN** a "Why" section with the paragraph "[BREAKING]: The old API goes away in this release."
- **WHEN** its section shows
- **THEN** the whole paragraph shows, "[BREAKING]:" too

#### Scenario: A comment's sign in a sentence
- **GIVEN** a paragraph that says "Each <!-- marker", and an arrow, "A --> B", in a later section
- **WHEN** the Proposal view shows
- **THEN** both show as they are written, and so do the sections between them

#### Scenario: A comment over several paragraphs
- **GIVEN** a line that starts with `<!--`, two paragraphs after it, and a line that ends with `-->`
- **WHEN** the section shows
- **THEN** nothing of the comment shows

### Requirement: Breaking changes in a proposal
A bold "BREAKING" in a proposal's text, alone or with more words in the same bold text, SHALL show in the danger color.

#### Scenario: A breaking change
- **GIVEN** a proposal with the item "- **BREAKING** (for the spec): the button is gone."
- **WHEN** its section shows
- **THEN** "BREAKING" shows bold and in the danger color, and the rest of the item as other text

### Requirement: Other Markdown in a proposal
A paragraph or list that holds anything besides text, bold text, inline code and bullets, such as a link, italics or a numbered item, and any other part of a proposal, such as a table, a code block or a quote, SHALL show whole in its place, as Orca draws Markdown, in Orca's larger text. The parts around it SHALL show as before.

#### Scenario: A table between paragraphs
- **GIVEN** a section with a paragraph, a table of two columns and another paragraph
- **WHEN** the section shows
- **THEN** the table shows as a table between the two paragraphs
- **AND** both paragraphs show in the size of the panel's other rows

#### Scenario: A link in a list
- **GIVEN** a list one of whose items holds `[the issue](https://example.com/issues/12)`
- **WHEN** its section shows
- **THEN** the whole list shows as Orca draws Markdown, with "the issue" as a link

#### Scenario: Signs that aren't Markdown
- **GIVEN** a paragraph that holds "2 * 3", "snake_case_name" and "archive/<name>" as plain text
- **WHEN** its section shows
- **THEN** it shows in the size of the panel's other rows, with those signs as they are written

### Requirement: Capabilities in a proposal
The "Capabilities" section SHALL show a row for each capability that the proposal lists under "New Capabilities" or "Modified Capabilities", in the file's order: a bullet as a list's items have, its name, shortened with an ellipsis where it doesn't fit, and at the row's end a badge, "New" or "Modified". What the proposal says of the capability, its nested items too, SHALL show whole under the name, as the proposal's other text does. The two headings SHALL not show over the rows.

#### Scenario: New and modified
- **GIVEN** a proposal that lists `sessions` under "New Capabilities" as "the footer that lists the sessions", and `change-list` under "Modified Capabilities" as "a new requirement for the goal"
- **WHEN** its "Capabilities" section shows
- **THEN** a row "sessions" with a bullet before it and the badge "New" shows, and "the footer that lists the sessions" under it, not muted
- **AND** then a row "change-list" with the badge "Modified", and "a new requirement for the goal" under it, not muted

#### Scenario: Requirements listed under a capability
- **GIVEN** a proposal that lists `panel-data` under "Modified Capabilities" with two items indented under it
- **WHEN** its "Capabilities" section shows
- **THEN** both items show under "panel-data", each with a bullet of its own that starts further in

#### Scenario: A long name
- **GIVEN** a capability whose name is wider than a 280px panel
- **WHEN** its row shows
- **THEN** the name ends in an ellipsis, and the badge keeps its full width

### Requirement: Capabilities written another way
An item under "New Capabilities" or "Modified Capabilities" SHALL show as a capability's row where it starts with a name, as code, in bold or without marks, then a colon, a dash, a bracket or nothing. Without code, the name has to be in lower-case words joined by hyphens or slashes, such as "user-auth". Whatever else is under one of the two headings SHALL show after the rows, as other text does, with that heading over it.

#### Scenario: Names without marks
- **GIVEN** a proposal that lists "user-auth: people sign in" under "New Capabilities", and "billing: invoices need a signed-in person" under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** a row "user-auth" with the badge "New" and a row "billing" with the badge "Modified" show

#### Scenario: Two capabilities in one item
- **GIVEN** a proposal that lists "`sessions` and `change-list`: a new mark" under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** the item shows as a list's item does, under the heading "Modified Capabilities"

### Requirement: Kinds of capability a proposal has none of
A "New Capabilities" or "Modified Capabilities" heading with "None" alone under it, or nothing, SHALL show nothing while the other lists a capability. A reason after "None." SHALL show as the proposal's other text does, without the heading. With no capability and no other text, the section SHALL show "None.", muted.

#### Scenario: No new capability
- **GIVEN** a proposal with "None." under "New Capabilities" and one capability under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** only the row of that capability shows

#### Scenario: A reason
- **GIVEN** a proposal with "None." under "New Capabilities", and "None. No requirement changes, so the change sets `skip_specs`." under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** "None. No requirement changes, so the change sets skip_specs." shows, with "skip_specs" as code, and nothing else

#### Scenario: None at all
- **GIVEN** a proposal with "None." under both headings
- **WHEN** its "Capabilities" section shows
- **THEN** it shows "None.", once, muted, and its row ends with no number

### Requirement: Opening and closing a proposal's sections
Each section's row SHALL start with a button that collapses an open section and opens a collapsed one, named "Collapse <section>" or "Expand <section>". Every section SHALL be open until the person collapses it. A section the person collapsed or opened SHALL stay so across reads, when the panel is hidden and shown again and after Orca restarts.

#### Scenario: Shown for the first time
- **GIVEN** a change whose Proposal view never showed
- **WHEN** the person shows it
- **THEN** every section with text is open, "Impact" too

#### Scenario: A section the person collapsed
- **GIVEN** the person collapsed "Impact" in a change's Proposal view
- **WHEN** the panel is hidden and shown again
- **THEN** "Impact" is still collapsed, and the other sections are open

#### Scenario: The proposal changes
- **GIVEN** the person collapsed "Why" in a change's Proposal view
- **WHEN** an agent adds an item to the proposal's "What Changes" section, and the proposal is read again
- **THEN** the new item shows, and "Why" is still collapsed

### Requirement: Sections button
While a change's Proposal view shows, in the list or on its page, its artifact strip SHALL end with a button, after a divider, that opens every section with something in it while any of them is collapsed, and collapses them all once every one is open. It SHALL be named "Expand all sections" or "Collapse all sections", with the tooltip "Expand all" or "Collapse all". While no such section's row shows, the strip SHALL show no such button.

#### Scenario: Collapsing every section
- **GIVEN** a change's Proposal view shows for the first time, every section open
- **WHEN** the person presses "Collapse all sections"
- **THEN** every section is collapsed
- **AND** the button is named "Expand all sections"

#### Scenario: One section collapsed
- **GIVEN** the person collapsed "Why" alone
- **WHEN** the person presses "Expand all sections"
- **THEN** every section with something in it is open

#### Scenario: Remembered as the chevrons' choices
- **GIVEN** the person collapsed every section of "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Proposal view
- **THEN** every section is collapsed there too

#### Scenario: Nothing to collapse
- **GIVEN** a change whose proposal isn't read yet, has no sections, or shows whole as Orca draws Markdown
- **WHEN** its Proposal view shows
- **THEN** its strip shows no sections button, and its entries keep their places

#### Scenario: Another artifact
- **GIVEN** a change's Proposal view shows
- **WHEN** the person presses "Design" in its Artifacts row
- **THEN** its strip shows no sections button

### Requirement: Remembered section choices
The sections of a proposal that the person collapsed or opened SHALL be remembered for each change on its own, as the phases of its Spent view are (see "Remembered phase choices"): separately for the sample changes and each worktree, shared by the change's row and its page, and forgotten with the change's other choices.

#### Scenario: On the page
- **GIVEN** the person collapsed "Impact" for "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Proposal view
- **THEN** "Impact" is collapsed there too

#### Scenario: Another change
- **GIVEN** the person collapsed "Impact" for "add-data-worker"
- **WHEN** the person shows the Proposal view of "update-readme"
- **THEN** its "Impact" is open

#### Scenario: A change removed and added again
- **GIVEN** the person collapsed "Impact" for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its "Impact" is open

### Requirement: Reading a change's proposal
A change's proposal SHALL be read only while its Proposal view shows: when it first shows, on Refresh, and again when a read finds that the change's last-modified time, or whether it has a proposal, changed. Until the first answer, the view SHALL show "Reading the proposal…", muted, under the Artifacts row.

#### Scenario: Showing the view
- **GIVEN** a change with a proposal, whose Proposal view never showed
- **WHEN** the person presses "Artifacts", with Proposal the row's current entry
- **THEN** "Reading the proposal…" shows under the row until the proposal replaces it

#### Scenario: An edit while it shows
- **GIVEN** a change's Proposal view shows
- **WHEN** an agent rewrites the first paragraph of the change's `proposal.md`
- **THEN** within a few seconds the new paragraph shows, without a press on Refresh, and "Reading the proposal…" doesn't show meanwhile

#### Scenario: Nothing new
- **GIVEN** a change's Proposal view shows, and no file of the change changes
- **WHEN** further reads of the changes finish
- **THEN** its proposal isn't read again

#### Scenario: A hidden view
- **GIVEN** a change's Proposal view showed, then the person chose Design
- **WHEN** the change's `proposal.md` changes
- **THEN** its proposal isn't read

### Requirement: A proposal that can't be read
A read of a proposal that fails SHALL show "Couldn't read the proposal: <reason>", muted, in its place, or, while the proposal of an earlier answer shows, "Couldn't read the proposal again: <reason>", muted, over it. While the view shows, the proposal SHALL be read again after each further read of the changes until a read works, which takes the line away.

#### Scenario: A failed read
- **GIVEN** a change whose `proposal.md` the person's account may not read
- **WHEN** its Proposal view shows
- **THEN** it shows "Couldn't read the proposal:" and the reason, muted

#### Scenario: An edit whose read fails
- **GIVEN** a change's Proposal view shows
- **WHEN** an agent edits the proposal, and the read for that edit fails
- **THEN** the proposal of the earlier answer still shows, under "Couldn't read the proposal again:" and the reason

#### Scenario: Working again
- **GIVEN** "Couldn't read the proposal again:" shows over a proposal
- **WHEN** the proposal can be read again
- **THEN** within a few seconds the edited proposal shows, and the line goes, without a press on Refresh

### Requirement: A change without a proposal
The Proposal view of a change that has no `proposal.md` yet SHALL show "No proposal yet.", muted, under the Artifacts row.

#### Scenario: Not written yet
- **GIVEN** a change folder that holds only `.openspec.yaml`
- **WHEN** the person presses "Artifacts" in its strip
- **THEN** Proposal is the current entry of its Artifacts row, and "No proposal yet." shows under it

#### Scenario: Written while it shows
- **GIVEN** a change's Proposal view shows "No proposal yet."
- **WHEN** an agent writes the change's `proposal.md`
- **THEN** within a few seconds the proposal shows in its place

#### Scenario: Removed while it shows
- **GIVEN** a change's Proposal view shows its proposal, and another file of the change is newer than its `proposal.md`
- **WHEN** the `proposal.md` is removed
- **THEN** within a few seconds "No proposal yet." shows in its place

### Requirement: Opening a proposal's file
While a change's Proposal view shows a proposal, or a line that says why it can't, its Artifacts row SHALL end with a button, after a divider, that opens the change's `proposal.md` in an editor tab of Orca. Its tooltip SHALL read "Open file" and its accessible name "Open proposal.md". For another artifact, or without a proposal, the row SHALL show no such button, its entries keeping their places. Among the sample changes, which have no files, the button SHALL be disabled.

#### Scenario: Opening the file
- **GIVEN** the Proposal view of the active change "add-data-worker" shows
- **WHEN** the person presses "Open proposal.md"
- **THEN** Orca shows `openspec/changes/add-data-worker/proposal.md` of the focused worktree in an editor tab
- **AND** the panel stays as it is

#### Scenario: An archived change
- **GIVEN** the Proposal view of the archived change in the folder `2026-12-20-add-change-views` shows
- **WHEN** the person presses "Open proposal.md"
- **THEN** Orca shows `openspec/changes/archive/2026-12-20-add-change-views/proposal.md`

#### Scenario: Another worktree focused meanwhile
- **GIVEN** two worktrees that both have a change "add-data-worker", the first one's Proposal view showing
- **WHEN** the person presses "Open proposal.md", and Orca focuses the second worktree before the file opens
- **THEN** the second worktree's file isn't opened, and its Proposal view shows nothing about the press

#### Scenario: Another artifact
- **GIVEN** a change's Proposal view shows, its Artifacts row ending with the button
- **WHEN** the person presses "Design" in the row
- **THEN** the button and its divider go, and the row's entries keep their places

#### Scenario: A sample change
- **GIVEN** the sample changes show, one with its Proposal view
- **WHEN** the person points at its "Open proposal.md" button
- **THEN** the button is disabled

### Requirement: A proposal's file that can't be opened
When Orca can't open a change's `proposal.md`, "Couldn't open the proposal: <reason>" SHALL show, muted, right under the change's Artifacts row, over its sections, until the person presses the button again or leaves the view.

#### Scenario: The file is gone
- **GIVEN** a change's Proposal view shows, and its `proposal.md` was removed since it was read
- **WHEN** the person presses "Open proposal.md"
- **THEN** "Couldn't open the proposal:" and the reason show under the Artifacts row, and no editor tab opens

#### Scenario: Pressed again
- **GIVEN** "Couldn't open the proposal:" shows for a change
- **WHEN** the person presses the button again and Orca opens the file
- **THEN** the line goes

### Requirement: A proposal of many parts
Orca draws a panel only up to a certain size. A proposal with more parts than the panel can set aside for one SHALL show whole as Orca draws Markdown, without its sections' rows. A proposal of any length SHALL not keep the panel from updating.

#### Scenario: Hundreds of items
- **GIVEN** a proposal whose "What Changes" section lists 2,000 items
- **WHEN** its Proposal view shows
- **THEN** all of its text shows as Orca draws Markdown, and no section's row
- **AND** the panel goes on updating

#### Scenario: Many changes on Proposal
- **GIVEN** 100 archived changes, every one of them on its Proposal view, their details hidden
- **WHEN** the person presses the changes button that shows their details
- **THEN** the details of the first changes that fit show, as "Expanding only what fits" says, and the panel goes on updating as their proposals are read
