# change-list Specification

## Purpose
The list of active OpenSpec changes in the panel's Changes view. It shows each change's progress at a glance and, on request, its planning artifacts and the tasks it is working through.

## Requirements

### Requirement: Change rows
The Changes view SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count followed by the count's mark. The count reads `<checked>/<total>`, or only `<total>` when every task is checked. A change without tasks SHALL show neither a count nor a mark, and its name SHALL be muted.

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

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "16" after the change's name, not "16/16"

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** its row is shown
- **THEN** the row shows no count and no mark
- **AND** the change's name is muted

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is shortened with an ellipsis
- **AND** the task count and its mark keep their full width

### Requirement: Change done mark
A change's count SHALL be followed by a mark: a filled dot in the success color when every task is checked, and a muted hollow circle otherwise. No mark SHALL come before the change's name.

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** the count is followed by a filled dot in the success color
- **AND** no mark comes before the change's name

#### Scenario: Tasks left
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the count is followed by a muted hollow circle

#### Scenario: No tasks
- **GIVEN** a change with no tasks
- **WHEN** its row is shown
- **THEN** the row shows no mark

### Requirement: Expanding a change
Pressing a change row's details button SHALL show the change's details under its row, and pressing it again SHALL hide them. The button's accessible name SHALL read "Show details for <name>" while the details are hidden and "Hide details for <name>" while they show. Several changes can show their details at once.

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
Below the artifact strip, a change's details SHALL list the change's task groups in their order in the change's task list. Each group row shows the group's title, its leading number muted, and at the row's end its count of checked tasks and the count's mark, in the same form as a change row's. A group without any tasks SHALL not be shown.

#### Scenario: Group rows
- **GIVEN** a change whose task list has the groups "1. Worker entry" with 2 of 2 tasks checked and "2. Load changes" with 0 of 4 tasks checked
- **WHEN** the person shows its details
- **THEN** a row for "1. Worker entry" showing "2" and a filled dot in the success color comes before a row for "2. Load changes" showing "0/4" and a muted hollow circle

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
An open group SHALL list its tasks under its row, each with a mark, its number, muted, its text and, at the row's end, a details expander. A checked task's mark is a filled dot in the success color and an unchecked task's mark is a muted hollow circle. The text SHALL be the first line of the task, without Markdown code marks, on one line shortened with an ellipsis when it does not fit.

#### Scenario: Checked and unchecked tasks
- **GIVEN** an open group whose task 2.1 is checked and whose task 2.2 is not
- **WHEN** the group's tasks are shown
- **THEN** task 2.1 shows "2.1" and a filled dot in the success color
- **AND** task 2.2 shows "2.2" and a muted hollow circle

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

### Requirement: Counts in one column
The marks of every count in the list, a change's and its groups' alike, SHALL sit in one column at the list's right edge, the column of the tasks' details expanders, so counts of different lengths end at the same place.

#### Scenario: Marks lined up
- **GIVEN** a change showing "2/11", whose details show a group showing "2" and an open group showing "0/4"
- **WHEN** the list is shown
- **THEN** the three counts' marks line up in one column
- **AND** the open group's tasks' details expanders sit in that same column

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
