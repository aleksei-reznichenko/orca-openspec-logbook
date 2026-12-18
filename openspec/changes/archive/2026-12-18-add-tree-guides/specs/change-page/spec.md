## ADDED Requirements

### Requirement: Guides on a change's page
While a group's tasks show on a change's page, a guide SHALL run under the group's chevron, as in the Changes view: a vertical line, 1px wide and in the color of the panel's dividers, under the middle of the chevron, from right under the group's row to the end of its last task. As nothing on the page opens the groups themselves, no line SHALL run beside the groups' own rows.

#### Scenario: An open group
- **GIVEN** the page of a change whose second group is open
- **WHEN** it shows
- **THEN** a line runs under the middle of the second group's chevron, from right under its row to the end of its last task
- **AND** the line is in the column of the dashboard's first line
- **AND** the group's tasks' marks start to the right of the line, where the group's title starts

#### Scenario: Beside the groups
- **GIVEN** the page of a change with three groups, only the second one open
- **WHEN** it shows
- **THEN** no line runs beside the three groups' rows
- **AND** the second group's line runs along its tasks alone

#### Scenario: Every group collapsed
- **GIVEN** the page of a change whose groups are all collapsed
- **WHEN** it shows
- **THEN** no line shows under any group's chevron
