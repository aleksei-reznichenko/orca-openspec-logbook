## ADDED Requirements

### Requirement: Change views
Pressing an enabled entry of a change's artifact strip SHALL show that entry's view under the strip, in place of the one that showed, and mark the entry as the current one. Tasks SHALL show the change's task groups and tasks, or "No tasks yet."; Proposal, Specs, Design and Time (see "Time button") SHALL each show one muted line: "Proposal will show here.", "Specs will show here.", "Design will show here." and "Time will show here."

#### Scenario: Choosing Design
- **GIVEN** a change whose details show its task groups
- **WHEN** the person presses "Design" in its artifact strip
- **THEN** the groups disappear and "Design will show here." shows under the strip, muted
- **AND** the Design entry shows as the current one, and the Tasks entry's name is muted

#### Scenario: Choosing Proposal
- **GIVEN** a change whose details show its task groups
- **WHEN** the person presses "Proposal" in its artifact strip
- **THEN** "Proposal will show here." shows under the strip, muted, in place of the groups

#### Scenario: Back to Tasks
- **GIVEN** a change whose details show its Design view, with its second group open
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, with the second group still open

#### Scenario: One change's view
- **GIVEN** two changes show their details, both on Tasks
- **WHEN** the person presses "Specs" in the first change's strip
- **THEN** the first change shows "Specs will show here."
- **AND** the second change still shows its task groups

#### Scenario: A disabled entry
- **GIVEN** a change that skips specs, showing its task groups
- **WHEN** the person presses its disabled "Specs" entry
- **THEN** its task groups still show, and Tasks stays the current entry

### Requirement: Time button
A change's artifact strip SHALL show a zap icon button right after the divider that follows its entries, before its other buttons. Pressing it SHALL show the Time view, outline the button and leave no entry current; pressing it again SHALL show Tasks. Its name and tooltip SHALL read "Show time", or "Hide time" while the Time view shows. It SHALL be enabled only for a change with a timing log.

#### Scenario: A change with a timing log
- **GIVEN** a change with 13 minutes of busy time from its timing log
- **WHEN** the person shows its details
- **THEN** its strip shows, after "Design" and a divider, an enabled zap button named "Show time", before its other buttons

#### Scenario: Showing the time
- **GIVEN** a change with a timing log, whose details show its task groups
- **WHEN** the person presses its zap button
- **THEN** "Time will show here." shows under the strip, in place of the groups
- **AND** the button is outlined and named "Hide time", and no entry shows as the current one

#### Scenario: Back to Tasks
- **GIVEN** a change whose details show its Time view
- **WHEN** the person presses its zap button again
- **THEN** its task groups show again, Tasks is the current entry, and the button is named "Show time"

#### Scenario: A rough span only
- **GIVEN** a change without a timing log, created 3 days ago
- **WHEN** the person shows its details
- **THEN** its zap button is disabled

#### Scenario: No time at all
- **GIVEN** a change with neither a timing log nor a creation date
- **WHEN** the person shows its details
- **THEN** its zap button is disabled

### Requirement: Remembered view
The view the person chose for a change SHALL show again when its details show again, when the panel is hidden and shown again, and after Orca restarts. It SHALL be kept separately for the sample changes and each worktree, and forgotten with the change's other choices. A change with no chosen view, or whose chosen entry or Time button is now disabled, SHALL show Tasks.

#### Scenario: Hidden and shown again
- **GIVEN** the person chose Design for a change
- **WHEN** the panel is hidden and shown again
- **THEN** that change's details show "Design will show here."

#### Scenario: Details hidden and shown
- **GIVEN** the person chose Specs for a change, then hid its details
- **WHEN** the person shows its details again
- **THEN** they show "Specs will show here."

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person chose Design for it in "main"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** "add-data-worker" shows Tasks there
- **AND** when Orca focuses "main" again, it shows Design

#### Scenario: An entry disabled since
- **GIVEN** the person showed a change's Time view, and its timing log is then removed
- **WHEN** the change is read again
- **THEN** its details show Tasks, and Tasks is the current entry

#### Scenario: A change removed and added again
- **GIVEN** the person chose Design for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** it shows Tasks

## MODIFIED Requirements

### Requirement: Artifact strip
A change's details SHALL show its planning artifacts on one row, each a pressable entry named after its artifact: Tasks first, then Proposal, Specs and Design. Each entry SHALL be as wide as its name needs, plus an equal share of the room left. When the names don't all fit, the longer ones SHALL be shortened first, with an ellipsis. The view's entry SHALL show as the current one, its name in full color and the others' muted. The entries of blocked and skipped artifacts SHALL be disabled.

#### Scenario: Artifacts in progress
- **GIVEN** a change whose proposal, specs and design are done and whose tasks artifact is ready, and whose view nobody chose
- **WHEN** the person shows its details
- **THEN** its artifact strip shows "Tasks", "Proposal", "Specs" and "Design" in that order, on one row
- **AND** the Tasks entry shows as the current one
- **AND** no entry is disabled

#### Scenario: Blocked and skipped artifacts
- **GIVEN** a change that skips specs and whose tasks artifact is blocked
- **WHEN** the person shows its details
- **THEN** the Specs and Tasks entries are disabled
- **AND** the Proposal and Design entries are not
- **AND** the Tasks entry still shows as the current one

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** the person shows a change's details
- **THEN** the four entries stay on one row
- **AND** "Proposal", the longest name, ends in an ellipsis before the others are shortened

### Requirement: Groups button in the list
While a change's details show its Tasks view in the list, its artifact strip SHALL end with the groups button, after a divider. A press SHALL step that change's groups alone, as the groups button on its page does (see "Groups button's next step" in `change-page`). Without task groups, or in another view, the strip SHALL show no groups button, its entries keeping their places. Without artifacts, it SHALL show only the open button and, with task groups, the groups button, with no divider.

#### Scenario: Stepping one change's groups
- **GIVEN** two changes show their details, each with only the group holding its first unchecked task open
- **WHEN** the person presses the first change's groups button
- **THEN** every group of the first change opens
- **AND** the second change's groups stay as they are

#### Scenario: No task groups
- **GIVEN** a change with artifacts and no task groups
- **WHEN** the person shows its details
- **THEN** its artifact strip shows no groups button
- **AND** its entries are as wide as those of a change with task groups

#### Scenario: No artifact strip
- **GIVEN** a change on a schema other than spec-driven, with task groups
- **WHEN** the person shows its details in the list
- **THEN** they show its open button and then its groups button, with no entries and no divider before them

#### Scenario: Another view
- **GIVEN** a change with task groups, whose details show
- **WHEN** the person presses "Design" in its artifact strip
- **THEN** its strip shows no groups button
- **AND** its entries keep their places

### Requirement: Change progress row
The details of a change with tasks SHALL start with a progress row in the list, above the artifact strip: a progress line filled as a count's line is and as wide as the strip, with "<count> · <percent>%" under its right end, the change's count as `<checked>/<total>`, or `<total>` once all are checked, and the line's share in whole percent. These SHALL stay muted. A change without tasks SHALL show no progress row. On a change's page, the row SHALL show in the dashboard instead.

#### Scenario: Work under way
- **GIVEN** a change with 2 of its 11 tasks checked
- **WHEN** the person shows its details
- **THEN** the details start with a progress row, followed by the artifact strip and then the first group, its line followed by "2/11 · 18%" under the line's right end
- **AND** "2/11 · 18%" is muted

#### Scenario: Every task checked
- **GIVEN** a change with 16 of its 16 tasks checked
- **WHEN** the person shows its details
- **THEN** the progress row shows a full line and reads "16 · 100%"
- **AND** "16 · 100%" is muted, while the row's count shows in the success color

#### Scenario: A share that rounds to an end
- **GIVEN** a change with 1 of its 300 tasks checked, and another with 299 of its 300 tasks checked
- **WHEN** the person shows both changes' details
- **THEN** their progress rows read "1/300 · 1%" and "299/300 · 99%"

#### Scenario: A change without tasks
- **GIVEN** a change with no tasks
- **WHEN** the person shows its details
- **THEN** the details show no progress row

## REMOVED Requirements

### Requirement: Time details button
**Reason**: The placeholder info button after a change's time was removed from the panel; the artifact strip's zap button (see "Time button") is where a change's time details will show.
**Migration**: None needed: the button did nothing when pressed. A change's time shows in its progress row and dashboard as before.
