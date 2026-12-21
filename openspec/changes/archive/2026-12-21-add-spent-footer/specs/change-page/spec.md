# Spec Delta

## MODIFIED Requirements

### Requirement: Spent view on a change's page
A change's page SHALL show its Spent view as the Changes view does (see change-list's "Spent view"), from the page's left edge: its phase chevrons and their guides start there. The open phases and footer branches, the reading of the change's time and the measure, which follows what rows show (see change-list's "Spent view's measure"), SHALL be shared with the Changes view. While it shows, the page's strip SHALL end with the phases button (see change-list's "Phases button").

#### Scenario: From the left edge
- **GIVEN** the page for a change with a timing log, showing its Spent view
- **WHEN** the page shows
- **THEN** its phases' chevrons start at the page's left edge
- **AND** the divider over its footer runs from the page's left edge to its right edge

#### Scenario: The measure carries over
- **GIVEN** the person stepped the Spent cell's button to costs on the page of "add-data-worker"
- **WHEN** the person goes back and another change's Spent view shows in the Changes view
- **THEN** it shows costs

#### Scenario: The wall time open on the page
- **GIVEN** a change's page showing its Spent view, "Wall time" open in its footer
- **WHEN** the page shows
- **THEN** a divider follows the last phase's row under "Wall time", as the page's details end with none of their own
