## ADDED Requirements

### Requirement: Costs in words
Wherever the panel shows a cost, it SHALL write it as "$" and the dollars: whole dollars, rounded, from $1 on, as "$13", and two decimals under $1, as "$0.36". An amount that two decimals would write as "$1.00" SHALL read "$1". No cost SHALL show a "~".

#### Scenario: Dollars and cents
- **GIVEN** costs of $0.50, $0.994, $0.995, $1.49, $1.50, $12.35 and $340.86
- **WHEN** the panel shows them
- **THEN** they read "$0.50", "$0.99", "$1", "$1", "$2", "$12" and "$341"

### Requirement: Spent cell by what rows show
A dashboard's "Spent" cell SHALL follow what rows show at their end (see "Times button in a list's Spent cell"). While they show nothing, it SHALL read "Spent" over the time, with the cost, when there is one, small and in the success color at the cell's right end. While they show busy times, it SHALL read "Busy" over the time alone, and while they show costs, "Cost" over the cost alone, or "–" without one. Without a time or a cost, it SHALL read "Spent" over "–".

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

#### Scenario: A narrow cell
- **GIVEN** a panel too narrow for the time and the cost in the Spent cell
- **WHEN** the Archived tab is shown
- **THEN** the time keeps its width and the cost ends in an ellipsis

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
An open group, and an open phase of a Spent view, SHALL end with a divider, as a change's details do (see "Details divider"), with the same space around it. Where an open group is the last of a change's details, which end with the change's own divider, it SHALL draw none, so two dividers never stand together.

#### Scenario: An open group
- **GIVEN** a change whose details show two groups, the first one open
- **WHEN** the list is shown
- **THEN** a divider follows the first group's last task, before the second group's row

#### Scenario: The last group
- **GIVEN** a change whose details show two groups, the second one open
- **WHEN** the list is shown
- **THEN** one divider follows the second group's last task: the one that ends the change's details

#### Scenario: An open phase
- **GIVEN** a change's Spent view, its apply phase open
- **WHEN** it shows
- **THEN** a divider follows apply's last item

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
A change's Spent view SHALL end with a row for its wall time (see panel-data's "A change's wall time"), drawn as an item is, its text where the items' text starts: "Wall time", muted, with no mark, and at its end the time, muted, with no line, whatever rows show at their end.

#### Scenario: The last row
- **GIVEN** a change whose log's first and last lines are 59 minutes apart, its phases all collapsed
- **WHEN** its Spent view shows
- **THEN** its last row reads "Wall time" and ends with "59m"

### Requirement: Times in words
A busy time (see panel-data's "A change's busy time") SHALL read in whole seconds under a minute, minutes and two-digit seconds under ten minutes, whole minutes under an hour, and hours and two-digit minutes from an hour on. A rough span (see panel-data's "A change's rough span") SHALL read "~<days>d", or "<1d" under a whole day.

#### Scenario: Busy times
- **GIVEN** busy times of 37 seconds, 125 seconds, 13 minutes and 73 minutes
- **WHEN** the panel shows them
- **THEN** they read "37s", "2m 05s", "13m" and "1h 13m"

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

### Requirement: Artifact item marks
An artifact item of a Spent view SHALL be marked by how its timing log says it was written: "+" for created, "~" for edited, and a mark of its own for any other way.

#### Scenario: Created and edited
- **GIVEN** an explore phase that created `proposal.md`, then edited it
- **WHEN** the phase is open
- **THEN** the first item's row starts with "+" and the second's with "~"

## MODIFIED Requirements

### Requirement: Artifact strip
A change's details SHALL show three pressable entries on one row: "Tasks", "Artifacts" and "Spent". Each entry SHALL be as wide as its name needs, plus an equal share of the room left; when the names don't all fit, the longer ones SHALL be shortened first, with an ellipsis. The view's entry SHALL show as the current one, its name in full color and bold and the others' muted. Tasks SHALL be disabled while its artifact is blocked or skipped, and Artifacts while every artifact under it is.

#### Scenario: Artifacts in progress
- **GIVEN** a change with a timing log, whose proposal, specs and design are done and whose tasks artifact is ready, and whose view nobody chose
- **WHEN** the person shows its details
- **THEN** its artifact strip shows "Tasks", "Artifacts" and "Spent" in that order, on one row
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
- **THEN** their progress rows start with "37s", "2m 05s" and "13m"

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
- **THEN** "16 · 100%" and "2m 05s · $0.36" are both muted

#### Scenario: No time at all
- **GIVEN** a change with 2 of its 11 tasks checked, no timing log and no creation date
- **WHEN** the person shows its details
- **THEN** its progress row shows nothing at the start and "2/11 · 18%" at the end

### Requirement: Archive date in the progress row
An archived change's progress row SHALL show its archive date, written as "Archive dates in words" says, in the middle of the row, between its time at the start (see "Change time") and its count at the end, whatever their lengths. Where its archive time (see the `panel-data` spec) falls on another day in local time, an arrow and that day SHALL follow the date. Without a date in the folder's name, the row SHALL show nothing in the middle.

#### Scenario: Date and time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-11-show-change-time` with 4 minutes 50 seconds of busy time, costing $1.35
- **WHEN** the person shows its details in the Archived tab
- **THEN** its progress row reads "4m 50s · $1" at the start and "Dec 11" in the middle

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
While rows show times or costs, a task whose details show SHALL end its full text with a dot and its amount, muted, instead of showing the amount before its details expander. The dot and the amount SHALL wrap together with the text's last word.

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
What rows show at their end SHALL be one choice for the whole panel, every list, change page and set of changes, remembered when the panel is hidden and shown again, and after Orca restarts. Until the person first presses a Spent cell's button, rows SHALL show nothing, except among changes for which an earlier version of the panel was left showing the times, which SHALL show busy times.

#### Scenario: Hidden and shown again
- **GIVEN** the person stepped rows to costs
- **WHEN** the panel is hidden and shown again
- **THEN** the costs still show at the end of rows

#### Scenario: Two worktrees
- **GIVEN** the person showed the times in worktree "main"
- **WHEN** Orca focuses worktree "show-actual-changes", where the person never pressed a Spent cell's button
- **THEN** the times show there too

### Requirement: Spent view
A change's Spent view SHALL show, under its artifact strip, a row for each phase of the change's time breakdown (see panel-data's "A change's time breakdown"), in its order, then its wall time's row (see "Wall time in the Spent view"). An open phase SHALL list its items under its row. The rows SHALL be drawn as the task groups and tasks are: a phase like a group, with a chevron and a guide while open, and an item like a task, its mark where its phase's name starts.

#### Scenario: Phases in order
- **GIVEN** a change whose log started explore, then apply, then verify
- **WHEN** the person shows its Spent view
- **THEN** rows for "Explore", "Apply" and "Verify" show first, in that order, then the wall time's row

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
- **AND** task 1.1's row ends with "1m 54s" and a line filled to 6%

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
An item that ticks a task SHALL show the done mark, the task's number, muted, and its text's first line, as a task row does. An item that writes an artifact SHALL show a muted mark for how it was written (see "Artifact item marks"), its file and, muted after a dot, how. A phase with time left after its last item SHALL end with "After the last of these", muted, without a mark. A task ticked in the same edit as the one before it SHALL show "with <number>", muted, in place of its amount and line.

#### Scenario: A task item
- **GIVEN** an apply phase whose item ticks task 2.1, "Add the Spent view's rows", done
- **WHEN** the phase is open
- **THEN** its row shows a filled dot in the success color, "2.1", muted, and "Add the Spent view's rows"

#### Scenario: An artifact item
- **GIVEN** an explore phase whose first item created `proposal.md` and whose second edited `design.md`
- **WHEN** the phase is open
- **THEN** its first row shows "+", "proposal.md" and "created", muted
- **AND** its second row shows "~", "design.md" and "edited", muted

#### Scenario: Time after the last item
- **GIVEN** an apply phase with 1 minute 11 seconds of busy time after its last task was ticked, and rows showing busy times
- **WHEN** the phase is open
- **THEN** its last row reads "After the last of these", muted, and ends with "1m 11s"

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

### Requirement: Spent entry
A change's "Spent" entry SHALL show the change's Spent view (see "Spent view") under its strip. It SHALL be enabled only for a change with a timing log, and disabled for one whose time is only a rough span, or that has no time at all.

#### Scenario: A change with a timing log
- **GIVEN** a change with 13 minutes of busy time from its timing log
- **WHEN** the person shows its details
- **THEN** its strip shows an enabled "Spent" entry after "Artifacts"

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

## REMOVED Requirements

### Requirement: Spent measure
**Reason**: The Spent view's own Busy/Cost row is gone: the view follows what the Spent cells' button makes rows show, and its wall time is the tree's last row.
**Migration**: See "Spent view's measure" and "Wall time in the Spent view". Step the Spent cell's button to costs to see a Spent view's costs.

### Requirement: Narrow measure row
**Reason**: There is no measure row left to narrow.
**Migration**: The wall time's row ends with its time, as an item ends with its amount (see "Wall time in the Spent view").

### Requirement: Remembered Spent measure
**Reason**: The measure is no longer a choice of its own, kept for each set of changes: it follows what rows show, one choice for the whole panel.
**Migration**: See "Remembered times". A measure chosen before is no longer read: a Spent view shows costs once the Spent cell's button steps rows to costs.
