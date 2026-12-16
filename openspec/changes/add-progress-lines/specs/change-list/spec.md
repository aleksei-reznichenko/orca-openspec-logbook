## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Change rows
The Changes view SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count followed by the count's progress line. The count reads `<checked>/<total>` in muted text, or only `<total>` in full color once every task is checked. A change without tasks SHALL show neither a count nor a progress line, and its name SHALL be muted.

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
- **AND** the change's name is muted

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is shortened with an ellipsis
- **AND** the task count and its progress line keep their full width

### Requirement: Expanding a change
Pressing a change row's details button, or the name of a change with tasks, SHALL show the change's details under its row, and pressing either again SHALL hide them. The button's accessible name SHALL read "Show details for <name>" while the details are hidden and "Hide details for <name>" while they show. Several changes can show their details at once. The muted name of a change without tasks SHALL not respond to presses.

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
- **GIVEN** a change with tasks whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** the change's details appear directly under its row
- **AND** the details button's accessible name reads "Hide details for <name>"
- **AND** pressing the name again hides the details

#### Scenario: The name of a change without tasks
- **GIVEN** a change without tasks whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** the details stay hidden

#### Scenario: Several changes expanded
- **GIVEN** one change's details show
- **WHEN** the person shows a second change's details
- **THEN** both changes' details show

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

## REMOVED Requirements

### Requirement: Change done mark
**Reason**: A done-or-not mark can't show how far along a change is. The count's progress line shows that, and its full line together with the count's full color marks a finished change.
**Migration**: Read a change's or group's state from its count's progress line (see "Count progress line") and the count's color. No data or API changes.

### Requirement: Counts in one column
**Reason**: Counts no longer end in a mark. "Progress lines in one column" keeps the same column for the progress lines that took the marks' place.
**Migration**: None. The column, the right edge and the line-up with the tasks' details expanders are unchanged.
