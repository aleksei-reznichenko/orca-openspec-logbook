# Spec Delta

## MODIFIED Requirements

### Requirement: Change rows
The Changes view SHALL show one row per active change. Each row shows a details button at the row's start, the change's name and, at the row's end, its task count followed by the count's progress line. The count reads `<checked>/<total>` in muted text, or only `<total>` in full color once every task is checked. Every change's name SHALL show as a link. A change without tasks SHALL show neither a count nor a progress line.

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
- **AND** the change's name shows as a link, as other changes' names do

#### Scenario: Long names
- **GIVEN** a change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is shortened with an ellipsis
- **AND** the task count and its progress line keep their full width

### Requirement: Expanding a change
Pressing a change row's details button SHALL show the change's details under its row, and pressing it again SHALL hide them. The button's accessible name SHALL read "Show details for <name>" while the details are hidden and "Hide details for <name>" while they show. Several changes can show their details at once. Pressing a change's name SHALL not show or hide its details; it opens the change's page instead.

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
- **THEN** the change's page opens
- **AND** when the person goes back, the change's details are still hidden under its row

#### Scenario: The name of a change without tasks
- **GIVEN** a change without tasks whose details are hidden
- **WHEN** the person presses the change's name
- **THEN** the change's page opens, as it does for a change with tasks
- **AND** the change's details stay hidden under its row

#### Scenario: Several changes expanded
- **GIVEN** one change's details show
- **WHEN** the person shows a second change's details
- **THEN** both changes' details show
