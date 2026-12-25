# change-list Specification

## Purpose
The lists of OpenSpec changes in the panel's Changes view: the active ones on the Active tab and the archived ones on the Archived tab, each under a dashboard that sums it up. They show each change's progress at a glance, or what it took next to the others, and, on request, its goal and its days, and lead to its page for all the rest (see `change-page`).

## Requirements

### Requirement: Change rows
The Active tab SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count, the count's progress line and an open button. The count reads as "Count colors" says. While tasks are hidden, the row's end is as "Rows while tasks are hidden" says. The name SHALL show as plain text on one line, ending in an ellipsis when it is too long. A change without tasks SHALL show neither a count nor a progress line.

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

### Requirement: Changes without tasks
When a change has no tasks, its details SHALL show the line "No tasks yet.", muted, after its goal and its days if it has any.

#### Scenario: A change with only a proposal
- **GIVEN** a change that has a proposal but no task list, no goal and no creation date
- **WHEN** the person shows its details
- **THEN** the details show "No tasks yet." alone

### Requirement: Count progress line
Each count, a change's in the lists and a group's on the change's page alike, SHALL be followed by a progress line filled to the share of its tasks that are checked, but for a change's in the lists while tasks are hidden (see "Rows while tasks are hidden"). The line SHALL be empty while no task is checked and full once every task is checked. While some but not all tasks are checked, it SHALL be neither empty nor full. The line's accessible name SHALL read "<checked> of <total> tasks done".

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

### Requirement: Count colors
A count in a change's or a group's row SHALL read `<checked>/<total>` in the warning color while some but not all tasks are checked, only `<total>`, muted, while none is checked, and only `<total>` in the success color once every task is checked. While tasks are hidden, a change's count in the lists SHALL be written so too, but always muted.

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

#### Scenario: While tasks are hidden
- **GIVEN** tasks are hidden, and changes with 2 of their 11, 0 of their 4 and 16 of their 16 tasks checked are listed
- **WHEN** their rows are shown
- **THEN** their counts read "2/11", "4" and "16", all muted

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
The Archived tab SHALL show one row per archived change, in the same form as an active change's row: a details button, the name, the task count with its progress line, or what takes their place while tasks are hidden, and an open button. The name SHALL leave out the archive date that starts the change's folder name, which the change's page shows (see change-page's "Archive date in the progress row"). The accessible names of the two buttons SHALL use the whole folder name.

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
A list dashboard's "Tasks" SHALL show in the warning color, with the number of unchecked tasks after "+" at the cell's right end in the same color, while any listed task is unchecked, and in the default color, alone, once every one is checked. Its "Changes" SHALL show so too, with the number of changes not done, while any listed change isn't done.

#### Scenario: Tasks left
- **GIVEN** archived changes with 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "6/8" under "Tasks" in the warning color, and "+2" in the same color

#### Scenario: On the Todo state
- **GIVEN** active changes listed on "Todo" with 2 of their 6 tasks checked
- **WHEN** the Active tab is on "Todo"
- **THEN** its dashboard shows "2/6" under "Tasks" in the warning color, and "+4" in the same color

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
While a list dashboard's "Spent" has a time, an info button SHALL follow its heading. Each press SHALL step what rows show at their end (see "Times at the end of rows"): nothing, then busy times, then costs, then nothing again, a step that a list's button SHALL skip while tasks are hidden. Its accessible name and tooltip SHALL say what the next press shows: "Show times", "Show costs" or "Hide costs". It SHALL look pressed while rows show times or costs.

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
While rows show busy times, a change's row with a busy time SHALL show it before its count, muted, then a dot, or alone without a count, unless tasks are hidden. On a change's page, a group's row SHALL show its tasks' busy times added up (see "A task's busy time") before its count in the same way, and a task's row its own busy time, muted, before its details expander. A row without one, or with one that rounds to 0 seconds, SHALL show none. Every list and change page SHALL share the choice.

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

### Requirement: Remembered times
What rows show at their end SHALL be one choice for the whole panel, every list, change page and set of changes, remembered when the panel is hidden and shown again, and after Orca restarts. Until the person first presses a Spent cell's button, rows SHALL show nothing, except among changes for which an earlier version of the panel was left showing the times, which SHALL show busy times. While tasks are hidden, the lists SHALL show times in place of nothing.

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

### Requirement: Costs at the end of rows
While rows show costs, each change, group and task row SHALL show its cost where it would show its busy time: a change's own, a group's its tasks' added up and a task's its own (see panel-data's "Costs read with the changes"), written as "Costs in words" says, muted, but for a change's in the lists while tasks are hidden (see "Colors of a time or a cost while tasks are hidden"). A row without a cost SHALL show none.

#### Scenario: Costs at the end of rows
- **GIVEN** the costs show, and a change costing $4.20 with 2 of its 4 tasks checked, whose open group "1. Work" has 2 of its 3 tasks checked: task 1.1, costing $0.40, and task 1.2, costing $1.10
- **WHEN** its list shows, and then its page
- **THEN** the change's row ends with "$4 · 2/4"
- **AND** the group's row ends with "$2 · 2/3", task 1.1's with "$0.40" and task 1.2's with "$1"

### Requirement: Tasks button in a list's dashboard
An info button SHALL follow the "Tasks" heading in a list's dashboard, but for a list that keeps its tasks (see "Lists that keep their tasks"). Each press SHALL hide the tasks of the lists' rows, or show them again (see "Rows while tasks are hidden"). Its accessible name and tooltip SHALL say what the next press does, "Hide tasks" or "Show tasks", and it SHALL look pressed while tasks show. The cell's own numbers SHALL be the same either way.

#### Scenario: Hiding tasks
- **GIVEN** the Archived tab shows "4h 26m" under "Spent" and "6/8" and "+2" under "Tasks", and its rows show their tasks
- **WHEN** the person presses the button labeled "Hide tasks" after "Tasks"
- **THEN** the rows' tasks are hidden
- **AND** the button's accessible name reads "Show tasks", and it no longer looks pressed
- **AND** the cell still shows "6/8" and "+2"

#### Scenario: Showing them again
- **GIVEN** the rows' tasks are hidden
- **WHEN** the person presses the button labeled "Show tasks"
- **THEN** every row shows its task count and progress line as before
- **AND** the button's accessible name reads "Hide tasks", and it looks pressed

#### Scenario: Both tabs
- **GIVEN** the person hid the tasks on the Archived tab, and an active change has a busy time
- **WHEN** the person shows the Active tab on "Active"
- **THEN** its rows' tasks are hidden too

### Requirement: Rows while tasks are hidden
While tasks are hidden, a change's row in a list SHALL end with its task count, muted, then a dot, its busy time or its cost, whichever the lists' rows show, and a bar (see "Bar of a time or a cost"), before its open button. A change without tasks SHALL show no count and no dot. A change without that time or cost, or with a time that rounds to 0 seconds, SHALL show its muted count alone. The count SHALL be written as "Count colors" says.

#### Scenario: Busy times
- **GIVEN** tasks are hidden, rows show busy times, and a change has 3 minutes 5 seconds of busy time and 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the row ends with "2/11 · 3m", a bar and the open button
- **AND** "2/11" is muted, and no progress line of its tasks shows

#### Scenario: Costs
- **GIVEN** tasks are hidden, rows show costs, and an archived change cost $12.35 and has 22 tasks, all checked
- **WHEN** its row is shown
- **THEN** the row ends with "22 · $12", a bar and the open button, "22" muted

#### Scenario: A change without a log
- **GIVEN** tasks are hidden, and a change with 7 tasks, all checked, and no timing log is listed with others that have one
- **WHEN** its row is shown
- **THEN** the row ends with "7", muted, with no bar, and the open button

#### Scenario: A change without tasks
- **GIVEN** tasks are hidden, rows show busy times, and a change without tasks has 6 minutes of busy time
- **WHEN** its row is shown
- **THEN** the row ends with "6m", a bar and the open button

#### Scenario: Bars in one column
- **GIVEN** tasks are hidden, and changes with counts and times of different lengths, one of them without a log
- **WHEN** the list is shown
- **THEN** the bars line up in the column where the tasks' progress lines sit while tasks show
- **AND** the last text of every row ends at the same place before it, also in the row without a bar

### Requirement: Colors of a time or a cost while tasks are hidden
While tasks are hidden, a row's time or cost SHALL show in the success color once every task of its change is checked, and in the warning color otherwise. Its bar SHALL be filled in the colors of a progress line of tasks: the theme's accent color once every task is checked, and the warning color otherwise.

#### Scenario: A finished change
- **GIVEN** tasks are hidden, and a change with 22 of its 22 tasks checked and 58 minutes of busy time
- **WHEN** its row is shown
- **THEN** "58m" shows in the success color, and its bar is filled in the accent color

#### Scenario: Tasks left
- **GIVEN** tasks are hidden, and two changes with a busy time, one with 2 of its 11 tasks checked and one with none of its 4
- **WHEN** their rows are shown
- **THEN** both times and both bars show in the warning color

#### Scenario: A change without tasks
- **GIVEN** tasks are hidden, and a change without tasks that has a busy time
- **WHEN** its row is shown
- **THEN** its time and its bar show in the warning color

### Requirement: Bar of a time or a cost
The bar after a row's time or cost SHALL be filled to its share of the largest one: among all active changes, whichever of its states the Active tab is on, for an active change, and among the archived changes that the tab lists for an archived one. An amount above 0 SHALL fill some of it, and one under the largest SHALL not fill it all. Its accessible name SHALL read "<share>% of the longest time" or "<share>% of the highest cost".

#### Scenario: Shares of the largest
- **GIVEN** tasks are hidden, rows show busy times, and three archived changes took 4 hours, 1 hour and 2 minutes
- **WHEN** the Archived tab is shown
- **THEN** their bars are full, filled to 25% and filled to 1%
- **AND** the second one's accessible name reads "25% of the longest time"

#### Scenario: Costs
- **GIVEN** the same changes, which cost $50, $40 and $1, and rows show costs
- **WHEN** the Archived tab is shown
- **THEN** their bars are full, filled to 80% and filled to 2%
- **AND** the second one's accessible name reads "80% of the highest cost"

#### Scenario: The same on each state
- **GIVEN** tasks are hidden, rows show busy times, and two active changes: a finished one that took 2 hours, and one with tasks left that took 30 minutes
- **WHEN** the Active tab is on "Active" and then on "Todo"
- **THEN** the second change's bar is filled to 25% on both, though "Todo" lists that change alone

#### Scenario: Nearly the largest
- **GIVEN** two archived changes that cost $100 and $99.90, tasks are hidden, and rows show costs
- **WHEN** the Archived tab is shown
- **THEN** the first one's bar is full and the second one's isn't

### Requirement: Times or costs while tasks are hidden
While tasks are hidden and rows are set to show neither times nor costs, the lists' rows SHALL show busy times, and "Spent" SHALL read "Busy". While tasks are hidden, a list's "Spent" button SHALL step between busy times and costs alone, named "Show costs" or "Show times". Showing tasks again SHALL bring back what rows showed at their end before, unless the person pressed a "Spent" button meanwhile.

#### Scenario: Hiding tasks while rows show neither
- **GIVEN** the Active tab's rows end with their counts, and "Spent" shows a time and a cost
- **WHEN** the person presses "Hide tasks"
- **THEN** the rows show their busy times and bars
- **AND** the first cell reads "Busy" over the time alone, and its button "Show costs", which looks pressed

#### Scenario: Stepping while tasks are hidden
- **GIVEN** tasks are hidden and rows show busy times
- **WHEN** the person presses the "Spent" button twice
- **THEN** the first press shows costs, with the button named "Show times"
- **AND** the second shows busy times again, never neither

#### Scenario: Back to neither
- **GIVEN** rows showed neither, and the person hid the tasks and pressed no "Spent" button since
- **WHEN** the person presses "Show tasks"
- **THEN** the rows end with their counts and progress lines alone, and the first cell reads "Spent"

#### Scenario: A choice made meanwhile
- **GIVEN** rows showed neither, and the person hid the tasks and then stepped to costs
- **WHEN** the person presses "Show tasks"
- **THEN** a change's row that cost $4.20, with 2 of its 4 tasks checked, ends with "$4 · 2/4"

### Requirement: Lists that keep their tasks
A list SHALL keep its tasks while none of its changes has what its rows would show in their place: a cost while rows show costs, else a busy time that doesn't round to 0 seconds. Its rows SHALL then show their tasks as "Change rows" says, even while the person has them hidden, and no button SHALL follow its "Tasks" heading. While the person has them hidden, its "Spent" button, if it has one, SHALL still step between busy times and costs alone.

#### Scenario: No log in a list
- **GIVEN** the person hid the tasks on the Archived tab, and no active change has a timing log
- **WHEN** the person shows the Active tab
- **THEN** its rows show their counts and progress lines, in their colors
- **AND** no button follows "Tasks"

#### Scenario: A log without time yet
- **GIVEN** the person hid the tasks, and a session just started on the only active change, whose log holds no working time yet
- **WHEN** the Active tab is shown, with "0m" under "Spent"
- **THEN** the change's row shows its count and progress line, and no button follows "Tasks"
- **AND** once the log holds 40 seconds, the row's tasks are hidden and it ends with "1m" and a bar

#### Scenario: No cost in a list
- **GIVEN** the person hid the tasks, rows show costs, and the active changes have busy times but no cost
- **WHEN** the Active tab is shown, with "–" under "Cost"
- **THEN** its rows show their counts and progress lines, in their colors, and no button follows "Tasks"
- **AND** the button after "Cost" is named "Show times", and its press hides the rows' tasks and shows their busy times

#### Scenario: Back on a list with times
- **GIVEN** the Active tab shows its rows' tasks for want of a time, though the person hid them
- **WHEN** the person shows the Archived tab, whose "Spent" shows "4h 26m"
- **THEN** its rows' tasks are hidden

### Requirement: Pages while tasks are hidden
Hiding the lists' tasks SHALL change nothing on a change's page. Its "Tasks" SHALL have no button, its groups' and tasks' rows SHALL end as they do while tasks show, and its "Spent" button SHALL step through nothing, times and costs.

#### Scenario: A page opened while tasks are hidden
- **GIVEN** the person hid the lists' tasks, and rows were set to show neither times nor costs before
- **WHEN** the person opens a change's page
- **THEN** its groups' rows end with their counts and progress lines alone
- **AND** its first cell reads "Spent", with a button named "Show times", and no button follows "Tasks"

### Requirement: Remembered choice of tasks
Whether the lists' rows show their tasks SHALL be one choice for the whole panel, every list and set of changes, remembered when the panel is hidden and shown again, and after Orca restarts. Until the person first presses a "Tasks" button, rows SHALL show their tasks.

#### Scenario: Hidden and shown again
- **GIVEN** the person hid the tasks
- **WHEN** the panel is hidden and shown again
- **THEN** the rows' tasks are still hidden

#### Scenario: Two worktrees
- **GIVEN** the person hid the tasks in worktree "main"
- **WHEN** Orca focuses worktree "show-actual-changes", whose changes have busy times
- **THEN** its rows' tasks are hidden too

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
