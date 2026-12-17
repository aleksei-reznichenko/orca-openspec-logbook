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
- **THEN** the name is cut off where its room ends
- **AND** the task count and its progress line keep their full width

## ADDED Requirements

### Requirement: Archive button
The Changes view's title row SHALL hold a text button reading "Archive", at the row's end or right before the changes button while that shows. Pressing it SHALL add the archived changes to the list, and pressing it again SHALL take them away. It SHALL be filled while they show. Its tooltip SHALL read "Show archived changes" while they are hidden and "Hide archived changes" while they show. It SHALL show in no other view and on no change's page.

#### Scenario: Showing archived changes
- **GIVEN** the Changes view lists active changes, with the archived ones hidden
- **WHEN** the person presses "Archive"
- **THEN** the archived changes show below the active ones
- **AND** the button is filled

#### Scenario: Hiding archived changes
- **GIVEN** the archived changes show
- **WHEN** the person presses "Archive"
- **THEN** the list shows the active changes only
- **AND** the button is no longer filled

#### Scenario: The button's tooltip
- **GIVEN** the archived changes are hidden
- **WHEN** the person points at or focuses the Archive button
- **THEN** its tooltip reads "Show archived changes"

#### Scenario: No active change
- **GIVEN** a worktree with no active change and six archived ones
- **WHEN** the person presses "Archive"
- **THEN** the six archived changes take the place of the empty state

#### Scenario: Elsewhere in the panel
- **WHEN** the Specs view or a change's page shows
- **THEN** no Archive button shows

### Requirement: Remembered Archive choice
Archived changes SHALL stay hidden until the person first presses the Archive button. From then on the panel SHALL open with them shown or hidden as the person last left them, across panel reloads and Orca restarts. One choice SHALL cover both the sample changes and the worktree's changes.

#### Scenario: First show
- **GIVEN** the person has never pressed the Archive button
- **WHEN** the panel is shown
- **THEN** the list shows active changes only

#### Scenario: After a restart
- **GIVEN** the person left the archived changes showing
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the archived changes show

#### Scenario: Switching the data
- **GIVEN** the sample changes show, the archived ones included
- **WHEN** the person switches to the worktree's changes
- **THEN** the worktree's archived changes show below its active ones

### Requirement: Archived change rows
While archived changes show, the list SHALL show one row per archived change below the active changes, in the same form as an active change's row: a details button, the name as a link that opens the change's page, and the task count with its progress line. Before the name, the row SHALL show the archive date, muted, taken from the start of the change's folder name. The details button's accessible name SHALL use the whole folder name.

#### Scenario: An archived change's row
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`, with 15 of its 15 tasks checked
- **WHEN** the archived changes show
- **THEN** its row shows "2026-12-17" muted, then "show-actual-changes" as a link, then "15" and a full progress line

#### Scenario: The details button's name
- **GIVEN** the archived change in the folder `2026-12-17-show-actual-changes`, whose details are hidden
- **WHEN** the person points at or focuses its details button
- **THEN** the button's accessible name reads "Show details for 2026-12-17-show-actual-changes"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** the archived changes show
- **THEN** its row shows the name "old-experiment" with no date before it

#### Scenario: A long name
- **GIVEN** an archived change whose name is longer than the row has room for
- **WHEN** its row is shown
- **THEN** the name is cut off where its room ends
- **AND** the date and the task count keep their full width

#### Scenario: Showing its details
- **GIVEN** an archived change whose details are hidden
- **WHEN** the person presses its details button
- **THEN** its artifact strip, progress row and task groups show under its row, as an active change's do

#### Scenario: Opening its page
- **WHEN** the person presses an archived change's name
- **THEN** the change's page opens

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`, and both with their details hidden
- **WHEN** the person shows the archived change's details
- **THEN** both changes still have their rows
- **AND** the active change's details stay hidden

### Requirement: Archived changes start closed
An archived change's details SHALL stay hidden until the person shows them, even when it has unchecked tasks and no active change does.

#### Scenario: Unchecked tasks
- **GIVEN** an archived change with 2 of its 3 tasks checked, and no active change with an unchecked task
- **WHEN** the archived changes show
- **THEN** its row shows "2/3"
- **AND** its details stay hidden

### Requirement: No archived changes
While the Archive button is on and there is no archived change, the list SHALL show the line "No archived changes yet." below the active changes. With no active change either, the Changes view SHALL show its empty state instead of that line.

#### Scenario: Active changes only
- **GIVEN** a worktree with two active changes and no archived one
- **WHEN** the person presses "Archive"
- **THEN** the line "No archived changes yet." shows below the two changes

#### Scenario: No changes at all
- **GIVEN** a worktree with no active change and no archived one
- **WHEN** the person presses "Archive"
- **THEN** the Changes view shows its empty state
- **AND** the line "No archived changes yet." doesn't show

### Requirement: Limit on archived changes
The list SHALL show at most the 100 newest archived changes, or fewer when their task lists are too large to read at once. While some are left out, a muted line under the archived changes SHALL say how many older ones there are.

#### Scenario: More than 100
- **GIVEN** a worktree with 112 archived changes
- **WHEN** the archived changes show
- **THEN** the list shows the 100 newest
- **AND** a muted line under them reads "12 older archived changes aren't shown."

#### Scenario: One left out
- **GIVEN** a worktree with 101 archived changes
- **WHEN** the archived changes show
- **THEN** the line reads "1 older archived change isn't shown."

#### Scenario: None left out
- **GIVEN** a worktree with six archived changes
- **WHEN** the archived changes show
- **THEN** all six show, with no such line under them

#### Scenario: Very large task lists
- **GIVEN** 40 archived changes whose task lists are too large to read at once
- **WHEN** the archived changes show
- **THEN** the newest of them that fit in one read show
- **AND** the line under them counts the rest

### Requirement: Changes button
While the list shows an active change, the Changes view's title row SHALL end with the changes button. It steps the active changes' details through three states: only the first incomplete change's shown, then every active change's, then none, and round again. The first incomplete change is the first active one with an unchecked task. Without one, a press SHALL show every active change's details while any are hidden.

#### Scenario: Stepping through the changes
- **GIVEN** three active changes, the second of which has the first unchecked task, with only that change's details shown
- **WHEN** the person presses the changes button three times
- **THEN** the first press shows every active change's details
- **AND** the second press hides them all
- **AND** the third press shows only the second change's details

#### Scenario: Every task checked
- **GIVEN** two active changes with every task checked, whose details are hidden
- **WHEN** the person presses the changes button
- **THEN** both changes' details show

#### Scenario: Only archived changes
- **GIVEN** a worktree with no active change, whose archived changes show
- **WHEN** the person looks at the title row
- **THEN** it ends with the Archive button, and no changes button shows

### Requirement: Changes button and archived changes
The changes button SHALL never show an archived change's details. When a press shows every active change's details, the archived changes' SHALL stay as they are; any other press SHALL hide them. While archived changes show, the button's tooltip SHALL read "Expand all active" in place of "Expand all", and its accessible name "Expand all active changes" in place of "Expand all changes".

#### Scenario: Expanding with archived changes showing
- **GIVEN** two active changes and three archived ones show, with only the first incomplete change's details shown
- **WHEN** the person presses the changes button
- **THEN** both active changes' details show
- **AND** the archived changes' details stay hidden

#### Scenario: Collapsing with archived changes showing
- **GIVEN** every active change's details and one archived change's details show
- **WHEN** the person presses the changes button
- **THEN** no change's details show, active or archived

#### Scenario: Tooltip with archived changes showing
- **GIVEN** two active changes, with only the first incomplete one's details shown
- **AND** the archived changes show
- **WHEN** the person points at the changes button
- **THEN** its tooltip reads "Expand all active"
