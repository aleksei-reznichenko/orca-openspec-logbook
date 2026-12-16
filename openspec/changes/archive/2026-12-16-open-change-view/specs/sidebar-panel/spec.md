# Spec Delta

## MODIFIED Requirements

### Requirement: Views
The panel SHALL show three views, Changes, Archive and Specs, in that order, as a row directly under the header, and SHALL show the selected view's content below that row. The panel SHALL open on Changes. While a change's page shows, the views row and the selected view's content SHALL be hidden, and closing the page SHALL show them again with Changes selected.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows "Changes", "Archive" and "Specs" in that order
- **AND** Changes is the selected view and its content shows below the row

#### Scenario: Switching views
- **GIVEN** Changes is the selected view
- **WHEN** the person presses "Archive"
- **THEN** Archive becomes the selected view and its content replaces the Changes content

#### Scenario: A change's page
- **GIVEN** Changes is the selected view
- **WHEN** the person opens a change's page
- **THEN** the views row and the Changes content no longer show
- **AND** closing the page shows them again, with Changes selected
