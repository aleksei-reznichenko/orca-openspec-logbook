## MODIFIED Requirements

### Requirement: Change page content
Below its dashboard, which ends with its progress row, a change's page SHALL show the change's details as the Changes view shows them under the change's row: its artifact strip, which stays in place (see "Fixed title row and artifacts"), then the view chosen in it: for Tasks, its task groups and their tasks. The details SHALL start at the page's left edge, without the indent they have under a change's name in the list, and SHALL not end with the divider that ends them in the list.

#### Scenario: Details on the page
- **GIVEN** a change with tasks, whose second group holds its first unchecked task, and whose view nobody chose
- **WHEN** its page shows
- **THEN** the page shows its dashboard, which ends with its progress row, then its artifact strip, then its task groups
- **AND** the second group is open and the others are collapsed

#### Scenario: Details from the left edge
- **GIVEN** the page for a change with tasks
- **WHEN** the page shows
- **THEN** its progress row, its artifact strip and its groups' buttons start at the page's left edge

#### Scenario: A change without tasks
- **GIVEN** a change without tasks, showing its Tasks view
- **WHEN** its page shows
- **THEN** the page shows its artifact strip followed by "No tasks yet."

#### Scenario: Another view on the page
- **GIVEN** the page for a change with tasks and a timing log
- **WHEN** the person presses its zap button
- **THEN** its time tree shows under the strip, starting with its measure row, in place of the task groups
- **AND** the dashboard and its progress row stay as they were

## ADDED Requirements

### Requirement: Time view on a change's page
A change's page SHALL show its Time view as the Changes view does (see change-list's "Time view"), from the page's left edge: the measure row, phase chevrons and their guides start there. The measure, the open phases and the reading of the change's time SHALL be shared with the Changes view.

#### Scenario: From the left edge
- **GIVEN** the page for a change with a timing log, showing its Time view
- **WHEN** the page shows
- **THEN** its measure row and its phases' chevrons start at the page's left edge

#### Scenario: The measure carries over
- **GIVEN** the person chose Cost on the page of "add-data-worker"
- **WHEN** the person goes back and another change's Time view shows in the Changes view
- **THEN** it shows costs
