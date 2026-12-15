# change-list Specification

## Purpose
The list of active OpenSpec changes in the panel's Changes view. It shows each change's progress at a glance and, on request, its planning artifacts and the tasks it is working through.

## Requirements

### Requirement: Change rows
The Changes view SHALL show one row per active change. Each row shows a mark, the change's name, its task count as `<checked>/<total>`, and a details button at the row's end.

#### Scenario: A row per change
- **GIVEN** the panel has three active changes
- **WHEN** the Changes view is shown
- **THEN** it shows three rows, one per change

#### Scenario: Task count
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the row shows "2/11" after the change's name

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is shortened with an ellipsis
- **AND** the task count and the details button keep their full width

### Requirement: Change done mark
A change row's mark SHALL be a filled dot in the success color when the change has at least one task and every task is checked, and a muted hollow circle otherwise.

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** its row is shown
- **THEN** the row's mark is a filled dot in the success color

#### Scenario: Tasks left
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** its row is shown
- **THEN** the row's mark is a muted hollow circle

#### Scenario: No tasks
- **GIVEN** a change with no tasks
- **WHEN** its row is shown
- **THEN** the row's mark is a muted hollow circle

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
A change's details SHALL start with its planning artifacts (proposal, specs, design and tasks), in that order, each named and marked with its state: done, ready, blocked or skipped. Each state SHALL have its own mark.

#### Scenario: Artifacts in progress
- **GIVEN** a change whose proposal, specs and design are done and whose tasks artifact is ready
- **WHEN** the person shows its details
- **THEN** the details start with "proposal", "specs", "design" and "tasks" in that order
- **AND** proposal, specs and design carry the done mark
- **AND** tasks carries the ready mark

#### Scenario: Blocked and skipped artifacts
- **GIVEN** a change that skips specs and whose tasks artifact is blocked
- **WHEN** the person shows its details
- **THEN** specs carries the skipped mark
- **AND** tasks carries the blocked mark

### Requirement: Task groups
Below the artifact strip, a change's details SHALL list the change's task groups in their order in the change's task list. Each group row shows the group's title and its count of checked tasks as `<checked>/<total>`. A group without any tasks SHALL not be shown.

#### Scenario: Group rows
- **GIVEN** a change whose task list has the groups "1. Worker entry" with 2 of 2 tasks checked and "2. Load changes" with 0 of 4 tasks checked
- **WHEN** the person shows its details
- **THEN** a row for "1. Worker entry" showing "2/2" comes before a row for "2. Load changes" showing "0/4"

#### Scenario: A group without tasks
- **GIVEN** a change whose task list ends with a group that has notes but no tasks
- **WHEN** the person shows its details
- **THEN** that group is not shown

### Requirement: Task rows
An open group SHALL list its tasks under its row, each with a mark, its number and its text. A checked task's mark is a filled dot in the success color and an unchecked task's mark is a muted hollow circle. The text SHALL be the first line of the task, without Markdown code marks, on one line shortened with an ellipsis when it does not fit.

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
