## ADDED Requirements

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
- **THEN** the group's line runs past the task's details line to the end of the group's last task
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
- **AND** the tasks' marks and the task's details line start to the right of the group's line
- **AND** each task's mark starts where its group's title starts
