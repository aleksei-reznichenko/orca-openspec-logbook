# Spec Delta

## ADDED Requirements

### Requirement: Views
The panel SHALL show three views, Changes, Archive and Specs, in that order, as a row directly under the header, and SHALL show the selected view's content below that row. The panel SHALL open on Changes.

#### Scenario: Views on first show
- **WHEN** the panel is shown for the first time
- **THEN** a row under the header shows "Changes", "Archive" and "Specs" in that order
- **AND** Changes is the selected view and its content shows below the row

#### Scenario: Switching views
- **GIVEN** Changes is the selected view
- **WHEN** the person presses "Archive"
- **THEN** Archive becomes the selected view and its content replaces the Changes content

### Requirement: Selected view marking
The selected view's item SHALL be filled and its label shown at full strength, while the other views' labels SHALL be muted. The three items SHALL share the row's width equally, and a label that does not fit SHALL be shortened with an ellipsis rather than wrap.

#### Scenario: Marking the selected view
- **GIVEN** Archive is the selected view
- **WHEN** the views row is shown
- **THEN** the Archive item is filled
- **AND** the "Changes" and "Specs" labels are muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the three labels
- **WHEN** the views row is shown
- **THEN** each item keeps an equal share of the row
- **AND** a label that does not fit ends in an ellipsis on a single line

### Requirement: Fixed views
The views row SHALL stay under the header, at the top of the panel, while the content below it scrolls.

#### Scenario: Scrolling a long view
- **GIVEN** the selected view's content is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header and the views row stay visible at the top of the panel
- **AND** only the view's content moves

## MODIFIED Requirements

### Requirement: Empty state
A view with nothing to show SHALL show, below the header and the views row, an empty state titled "Nothing to show yet" whose description names what the view will list.

#### Scenario: Empty state on first show
- **GIVEN** the panel has no active changes
- **WHEN** the panel is shown for the first time
- **THEN** an empty state titled "Nothing to show yet" appears below the views row, with the description "Active changes will show up here."

#### Scenario: Empty state for each view
- **WHEN** the selected view has nothing to show
- **THEN** an empty state titled "Nothing to show yet" appears below the views row
- **AND** its description reads "Active changes will show up here." for Changes, "Archived changes will show up here." for Archive and "Specs will show up here." for Specs

#### Scenario: Empty state after a reload
- **GIVEN** the selected view has nothing to show
- **WHEN** a reload finishes and the view still has nothing to show
- **THEN** the panel shows the same empty state

#### Scenario: A view with content
- **WHEN** the selected view has something to show
- **THEN** no empty state appears
