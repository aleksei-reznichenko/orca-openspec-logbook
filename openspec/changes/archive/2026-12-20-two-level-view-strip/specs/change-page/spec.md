## RENAMED Requirements

- FROM: `### Requirement: Time view on a change's page`
- TO: `### Requirement: Spent view on a change's page`

## MODIFIED Requirements

### Requirement: Expanding the change's groups
While a change with task groups shows its Tasks view on its page, its artifact strip SHALL end with the groups button, after a divider. The button steps the groups through three states: only the group holding the first unchecked task open, then every group open, then every group collapsed, and round again. A change without artifacts has no strip, so its title row SHALL end with the button instead. A change without task groups, or one the last reload no longer found, SHALL show no groups button.

#### Scenario: Stepping through the groups
- **GIVEN** the page for a change with three groups, whose second group holds its first unchecked task, with only that group open
- **WHEN** the person presses the groups button three times
- **THEN** the first press opens every group
- **AND** the second press collapses every group
- **AND** the third press opens only the second group

#### Scenario: At the end of the artifacts
- **GIVEN** a change with the four artifacts and task groups, showing its Tasks view
- **WHEN** its page shows
- **THEN** a divider and then the groups button come after "Spent" in its artifact strip

#### Scenario: No artifacts
- **GIVEN** a change on a schema other than spec-driven, with task groups
- **WHEN** its page shows
- **THEN** its title row ends with the groups button

#### Scenario: No groups
- **GIVEN** a change without task groups
- **WHEN** its page shows
- **THEN** neither its artifact strip nor its title row shows a groups button

#### Scenario: Another view
- **GIVEN** the page for a change with task groups
- **WHEN** the person presses "Artifacts" in its artifact strip
- **THEN** its strip shows no groups button
- **AND** its entries keep their places

### Requirement: Change page content
Below its dashboard, which ends with its progress row, a change's page SHALL show the change's details as the Changes view shows them under the change's row: its artifact strip, which stays in place (see "Fixed title row and artifacts"), then the view chosen in it, which scrolls, the Artifacts row included. The details SHALL start at the page's left edge, without the indent they have in the list, and SHALL not end with the divider that ends them in the list.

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
- **WHEN** the person presses its "Spent" entry
- **THEN** its time tree shows under the strip, starting with its measure row, in place of the task groups
- **AND** the dashboard and its progress row stay as they were

#### Scenario: Artifacts on the page
- **GIVEN** the page for a change with tasks, whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row shows under the strip, starting at the page's left edge, then "Proposal will show here."
- **AND** when the page scrolls, the row moves with the content while the strip stays in place

### Requirement: Choices shared with the Changes view
A change's page SHALL share the Changes view's choices: a group opened or collapsed, with its own button or with the groups button, a task's details shown or hidden, or the view chosen in its artifact strip and the artifact chosen in its Artifacts row, on one SHALL show the same way on the other.

#### Scenario: Choices carry over
- **GIVEN** the person collapsed a group on a change's page
- **WHEN** the person goes back and shows the change's details in the Changes view
- **THEN** that group is collapsed there too

#### Scenario: Choices from the groups button
- **GIVEN** the person collapsed every group of "add-data-worker" with the groups button on its page
- **WHEN** the person goes back and the change's details show in the Changes view
- **THEN** every group is collapsed there too

#### Scenario: The chosen view carries over
- **GIVEN** the person chose Design in the Artifacts row on the page of "add-data-worker"
- **WHEN** the person goes back and the change's details show in the Changes view
- **THEN** they show "Design will show here.", with Artifacts as the strip's current entry and Design as its row's

### Requirement: Spent view on a change's page
A change's page SHALL show its Spent view as the Changes view does (see change-list's "Spent view"), from the page's left edge: the measure row, phase chevrons and their guides start there. The measure, the open phases and the reading of the change's time SHALL be shared with the Changes view.

#### Scenario: From the left edge
- **GIVEN** the page for a change with a timing log, showing its Spent view
- **WHEN** the page shows
- **THEN** its measure row and its phases' chevrons start at the page's left edge

#### Scenario: The measure carries over
- **GIVEN** the person chose Cost on the page of "add-data-worker"
- **WHEN** the person goes back and another change's Spent view shows in the Changes view
- **THEN** it shows costs
