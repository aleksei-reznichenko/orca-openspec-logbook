# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Costs at the end of rows
While rows show costs, each change, group and task row SHALL show its cost where it would show its busy time: a change's own, a group's its tasks' added up and a task's its own (see panel-data's "Costs read with the changes"), written as "Costs in words" says, muted, but for a change's in the lists while tasks are hidden (see "Colors of a time or a cost while tasks are hidden"). A row without a cost SHALL show none.

#### Scenario: Costs at the end of rows
- **GIVEN** the costs show, and a change costing $4.20 with 2 of its 4 tasks checked, whose open group "1. Work" has 2 of its 3 tasks checked: task 1.1, costing $0.40, and task 1.2, costing $1.10
- **WHEN** its list shows, and then its page
- **THEN** the change's row ends with "$4 · 2/4"
- **AND** the group's row ends with "$2 · 2/3", task 1.1's with "$0.40" and task 1.2's with "$1"
