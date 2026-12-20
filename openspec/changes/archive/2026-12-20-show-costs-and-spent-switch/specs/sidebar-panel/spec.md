## MODIFIED Requirements

### Requirement: Selected view marking
The selected tab SHALL be filled and its label shown at full strength and bold, while the other tabs' labels SHALL be muted. Each tab SHALL be as wide as its label needs, plus an equal share of the room left. When the labels don't all fit, the longer ones SHALL be shortened first, with an ellipsis rather than by wrapping. The tabs SHALL keep their places when the changes button at the row's end comes or goes.

#### Scenario: Marking the selected view
- **GIVEN** the Specs tab is selected
- **WHEN** the tabs are shown
- **THEN** the Specs tab is filled, its label bold
- **AND** the Active tab's label and "Archived" are muted

#### Scenario: A narrow panel
- **GIVEN** the panel is too narrow for the three labels
- **WHEN** the tabs are shown
- **THEN** they stay on one row, each label on a single line
- **AND** "Archived", the longest label, ends in an ellipsis before the Active tab's label and "Specs" are shortened

#### Scenario: Without the changes button
- **GIVEN** the Active tab lists changes, so the row ends with the changes button
- **WHEN** the person presses "Specs"
- **THEN** the button no longer shows
- **AND** each tab keeps its place and its width
