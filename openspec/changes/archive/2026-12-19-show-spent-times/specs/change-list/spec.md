## MODIFIED Requirements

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

### Requirement: Change progress row
Below the artifact strip, the details of a change with tasks SHALL show a progress row in the list: a progress line filled as a count's line is and as wide as the strip, with "<count> · <percent>%" under its right end, the change's count as `<checked>/<total>`, or `<total>` once all are checked, and the line's share in whole percent. These SHALL stay muted. A change without tasks SHALL show no progress row. On a change's page, the row SHALL show in the dashboard instead.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** a progress row comes directly after the artifact strip and before the first group, its line followed by "2/11 · 18%" under the line's right end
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
A change's progress row SHALL start, under its line, with "Spent " and the change's time, muted, then an info button. A busy time (see "A change's busy time") SHALL read in whole seconds under a minute, minutes and two-digit seconds under ten minutes, whole minutes under an hour, and hours and two-digit minutes from an hour on. A rough span (see "A change's rough span") SHALL read "~<days>d", or "<1d" under a whole day. A change with no time SHALL show neither, its count still at the end.

#### Scenario: Logged work
- **GIVEN** a change with 2 of its 11 tasks checked and 1 hour 13 minutes of busy time
- **WHEN** the person shows its details
- **THEN** its progress row reads "Spent 1h 13m" at the start, then shows an info button, and reads "2/11 · 18%" at the end
- **AND** "Spent 1h 13m" is muted

#### Scenario: Short spans of work
- **GIVEN** changes with 37 seconds, 125 seconds and 13 minutes of busy time
- **WHEN** the person shows their details
- **THEN** their progress rows start with "Spent 37s", "Spent 2m 05s" and "Spent 13m"

#### Scenario: No log
- **GIVEN** a change with no busy time and a rough span of 3 days
- **WHEN** the person shows its details
- **THEN** its progress row starts with "Spent ~3d"

#### Scenario: Less than a day
- **GIVEN** a change with no busy time, created and archived on the same day
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Spent <1d", after its archive date (see "Archive date in the progress row")

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked and 2 minutes 5 seconds of busy time
- **WHEN** the person shows its details
- **THEN** "16 · 100%" and "Spent 2m 05s" are both muted

#### Scenario: No time at all
- **GIVEN** a change with 2 of its 11 tasks checked, no timing log and no creation date
- **WHEN** the person shows its details
- **THEN** its progress row shows nothing at the start, no info button, and "2/11 · 18%" at the end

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

### Requirement: List dashboard
Between the tabs and the list, the Active and Archived tabs SHALL show a dashboard that sums up the list: a row of cells, each a muted heading over a larger value, with no progress row under them. The Active tab's cells are "Spent", "Changes", a cell of its state's own, if it has one, and "Tasks"; the Archived tab's are "Spent", "Changes" and "Tasks". Every cell SHALL be as wide as the others, whatever its text, and a heading or value too long for its cell SHALL end in an ellipsis.

#### Scenario: The active changes' dashboard
- **GIVEN** three active changes, one of them with every task checked, two of them with timing logs adding up to 1 hour 13 minutes, and 5 of their 9 tasks checked
- **WHEN** the Active tab is shown on "Active"
- **THEN** its dashboard shows "1h 13m" under "Spent", "3" under "Changes", "1" under "Done" and "5/9" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: The archived changes' dashboard
- **GIVEN** four archived changes, with timing logs adding up to 4 hours 26 minutes and 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "4h 26m" under "Spent", "4" under "Changes" and "6/8" under "Tasks"
- **AND** no progress row shows under them

#### Scenario: An empty list
- **GIVEN** a worktree with no active change
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "–" under "Spent", and "0" under "Changes", "Done" and "Tasks"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** the Active tab is shown
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

### Requirement: List dashboard's values
"Spent" SHALL add up the busy times of the listed changes that have one, written as in "Change time", or read "–" when none has one. "Changes" SHALL count the changes the tab lists, and on the Archived tab the older ones left out of the list too. "Done" SHALL count the listed changes with every task checked. "Tasks" SHALL count the listed changes' tasks, as `<checked>/<total>`, or only `<total>` once every task is checked, (see "Tasks left in a list dashboard").

#### Scenario: Every task checked
- **GIVEN** archived changes with 92 of their 92 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "92" under "Tasks", not in the warning color

#### Scenario: A change without tasks
- **GIVEN** two active changes, one with every task checked and one without tasks
- **WHEN** the Active tab is shown
- **THEN** its dashboard shows "2" under "Changes" and "1" under "Done"

#### Scenario: Older changes left out
- **GIVEN** a worktree with 112 archived changes, of which the list shows 100
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "112" under "Changes"
- **AND** "Spent" and "Tasks" count the 100 listed ones

#### Scenario: No archive date
- **GIVEN** a worktree whose only archived change is in the folder `old-experiment`, with no timing log
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "–" under "Spent" and "1" under "Changes"

#### Scenario: Rough spans left out
- **GIVEN** two active changes, one with a timing log of 13 minutes and one with no log and a rough span of 3 days
- **WHEN** the Active tab is shown on "Active"
- **THEN** its dashboard shows "13m" under "Spent"

### Requirement: List dashboard of each Active state
On the Active tab, the dashboard SHALL sum up the changes that the tab's state lists, and SHALL have a third cell of the state's own on "Active" and "Todo": on "Active", "Done", the number of them with every task checked; on "Todo", "Left", the number of their unchecked tasks. On "Done" it SHALL have only "Spent", "Changes" and "Tasks".

#### Scenario: Each state's dashboard
- **GIVEN** four active changes: one with a timing log of 13 minutes and 2 of its 6 tasks checked; two with every task checked, with 3 and 1 tasks and timing logs of 1 hour and 5 minutes; and one without tasks or a log
- **WHEN** the Active tab is on "Todo", "Done" and "Active" in turn
- **THEN** on "Todo" its dashboard shows "13m" under "Spent", "1" under "Changes", "4" under "Left" and "2/6" under "Tasks"
- **AND** on "Done" it shows "1h 05m" under "Spent", "2" under "Changes" and "4" under "Tasks", and no other cell
- **AND** on "Active" it shows "1h 18m" under "Spent", "4" under "Changes", "2" under "Done" and "6/10" under "Tasks"

#### Scenario: A state with nothing listed
- **GIVEN** active changes, none with every task checked
- **WHEN** the Active tab is on "Done"
- **THEN** its dashboard shows "–" under "Spent", and "0" under "Changes" and "Tasks"

## ADDED Requirements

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

### Requirement: Archive date in the progress row
An archived change's progress row SHALL start with its archive date, written as "Archive dates in words" says, then a dot and the rest of its start. Without a time, the date SHALL show alone; without a date, the row SHALL start as an active change's does.

#### Scenario: Date and time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-show-change-time` with 4 minutes 50 seconds of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 11 · Spent 4m 50s"

#### Scenario: No time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-tidy-up` with no timing log and no creation date
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Dec 11", with no info button

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment` with 13 minutes of busy time
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row starts with "Spent 13m"

### Requirement: Time details button
The info button after a change's time in its progress row SHALL be named "Time details", with that tooltip, and pressing it SHALL do nothing yet. It SHALL show in a change's details and on its page.

#### Scenario: Pressing it
- **GIVEN** a change with a time, whose details show
- **WHEN** the person presses the info button after its time
- **THEN** nothing changes in the panel
- **AND** the button's accessible name reads "Time details"

### Requirement: Tasks left in a list dashboard
A list dashboard's "Tasks" SHALL show in the warning color while any listed task is unchecked, and in the default color once every one is checked.

#### Scenario: Tasks left
- **GIVEN** archived changes with 6 of their 8 tasks checked
- **WHEN** the Archived tab is shown
- **THEN** its dashboard shows "6/8" under "Tasks" in the warning color

#### Scenario: On the Todo state
- **GIVEN** active changes listed on "Todo" with 2 of their 6 tasks checked
- **WHEN** the Active tab is on "Todo"
- **THEN** its dashboard shows "2/6" under "Tasks" in the warning color

### Requirement: Archive months
The Archived tab SHALL divide its rows by the month their archive date falls in, each month starting with a divider as tall as a row: a line, then the month's short name and year, muted, then a dot and the busy times of that month's listed changes added up, as on the dashboard's "Spent", then a line to the row's end. A month without a busy time SHALL show the month alone. Changes without an archive date SHALL come under "No date".

#### Scenario: Two months
- **GIVEN** the archive holds two changes archived in December 2026, with timing logs adding up to 4 hours 26 minutes, then one archived in November 2026 with no log
- **WHEN** the Archived tab is shown
- **THEN** a divider reading "Dec 2026 · 4h 26m" comes before the first two rows
- **AND** a divider reading "Nov 2026" comes before the third

#### Scenario: No date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the Archived tab is shown
- **THEN** its row comes under a divider reading "No date"

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for a divider's text and its lines
- **WHEN** the Archived tab is shown
- **THEN** the lines give way first, then the text ends in an ellipsis

### Requirement: Times button in a list's Spent cell
While a list dashboard's "Spent" has a time, an info button SHALL follow its heading. Pressing it SHALL show the busy times at the end of rows (see "Times at the end of rows"), and pressing it again SHALL hide them. Its accessible name and tooltip SHALL read "Show times" while they are hidden and "Hide times" while they show, and it SHALL look pressed while they show.

#### Scenario: Showing the times
- **GIVEN** the Archived tab shows "4h 26m" under "Spent", and no times show at the end of rows
- **WHEN** the person presses the button labeled "Show times" after "Spent"
- **THEN** the busy times show at the end of rows
- **AND** the button's accessible name reads "Hide times"

#### Scenario: Hiding them
- **GIVEN** the times show at the end of rows
- **WHEN** the person presses the button labeled "Hide times"
- **THEN** no times show at the end of rows

#### Scenario: Nothing to show
- **GIVEN** the Active tab on "Done" shows "–" under "Spent"
- **WHEN** it is shown
- **THEN** no button follows "Spent"

### Requirement: Times at the end of rows
While the times show, a change's row with a busy time SHALL show it before its count, muted, then a dot, or alone without a count. A group's row SHALL show its tasks' busy times added up (see "A task's busy time") before its count in the same way, and a task's row its own busy time, muted, before its details expander. A row without a busy time, or with one that rounds to 0 seconds, SHALL show none. The Active and Archived tabs SHALL share the choice.

#### Scenario: A change, a group and a task
- **GIVEN** the times show, and an archived change with 3 minutes 5 seconds of busy time and 2 of its 4 tasks checked, whose details show a group "1. Work" with 2 of 3 tasks checked, of which task 1.1 has 1 minute and task 1.2 2 minutes 5 seconds of busy time
- **WHEN** its group is open
- **THEN** the change's row ends with "3m 05s · 2/4"
- **AND** the group's row ends with "3m 05s · 2/3"
- **AND** task 1.1's row ends with "1m 00s", task 1.2's with "2m 05s", and task 1.3's with no time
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
While the times show, a task whose details show SHALL end its full text with a dot and its busy time, muted, instead of showing the time before its details expander. The dot and the time SHALL wrap together with the text's last word.

#### Scenario: A task's details
- **GIVEN** the times show, and task 1.1 has 1 minute 25 seconds of busy time and the text "Draw the change list. Verify that it shows in Orca."
- **WHEN** the person shows task 1.1's details
- **THEN** its full text ends with "Verify that it shows in Orca. · 1m 25s", " · 1m 25s" muted
- **AND** no time shows before its details expander

#### Scenario: Wrapping
- **GIVEN** a task whose details show, whose full text ends at the edge of its row while the times show
- **WHEN** its row is shown
- **THEN** the text's last word, the dot and the time move to the next line together

### Requirement: Remembered times
Whether the times show at the end of rows SHALL be remembered when the panel is hidden and shown again, and after Orca restarts, separately for the sample changes and for each worktree. Until the person presses a times button among the changes that show, the times SHALL be hidden.

#### Scenario: Hidden and shown again
- **GIVEN** the person showed the times
- **WHEN** the panel is hidden and shown again
- **THEN** the times still show at the end of rows

#### Scenario: Two worktrees
- **GIVEN** the person showed the times in worktree "main"
- **WHEN** Orca focuses worktree "show-actual-changes", where the person never pressed a times button
- **THEN** no times show there
- **AND** when Orca focuses "main" again, the times show
