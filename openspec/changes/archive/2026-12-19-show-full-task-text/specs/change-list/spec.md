# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
