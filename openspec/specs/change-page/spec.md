# change-page Specification

## Purpose
The page for one active change in the OpenSpec panel. It gives the change's details the panel's full width and height, opened from the Changes view and closed back to it.

## Requirements

### Requirement: Opening a change's page
Pressing a change's name in the Changes view SHALL open that change's page, which takes the place of the views row and the Changes view's content. Every change's name SHALL open its page, whether or not the change has tasks.

#### Scenario: Opening from the Changes view
- **GIVEN** the Changes view lists "add-data-worker"
- **WHEN** the person presses the name "add-data-worker"
- **THEN** the page for "add-data-worker" shows
- **AND** the views row and the list no longer show

#### Scenario: A change without tasks
- **GIVEN** the Changes view lists "add-view-switcher", which has no tasks
- **WHEN** the person presses its name
- **THEN** the page for "add-view-switcher" shows

### Requirement: Change page header
While a change's page shows, the panel's header SHALL read "OpenSpec · Changes", with " · Changes" muted and "OpenSpec" as it always shows. The header's buttons SHALL stay as they are. Once the page closes, " · Changes" SHALL no longer show.

#### Scenario: Header on a change's page
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** the person looks at the header
- **THEN** it reads "OpenSpec · Changes"
- **AND** " · Changes" is muted
- **AND** the Refresh button is still at the end of the header

#### Scenario: Leaving the page
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** the person presses the back button
- **THEN** the header no longer reads " · Changes"

### Requirement: Change page title row
A change's page SHALL show a title row directly under the header: a back button, then the change's name, in larger text than the names in the list, then, at the row's end, the button for the change's task groups (see "Expanding the change's groups"). The name SHALL start right after the back button, where it starts in the change's row in the Changes view, and SHALL be shortened with an ellipsis when it is too long. The row SHALL show no task count.

#### Scenario: Title row contents
- **GIVEN** the page for "add-data-worker", which has 2 of its 11 tasks checked
- **WHEN** the page shows
- **THEN** the row under the header shows a back button, then "add-data-worker", then the button for its task groups at the row's end
- **AND** the row shows no "2/11" count

#### Scenario: Name lined up with the list
- **GIVEN** the Changes view lists "add-data-worker"
- **WHEN** the person opens its page
- **THEN** the name in the title row starts as far from the panel's left edge as the name in its row did in the list

#### Scenario: A long name
- **GIVEN** a change whose name is longer than the title row has room for
- **WHEN** its page shows
- **THEN** the name is shortened with an ellipsis on a single line

### Requirement: Change page back button
The title row's back button SHALL be a 24px "×" icon button whose tooltip reads "Back" and whose accessible name reads "Back to Changes".

#### Scenario: Back button name
- **WHEN** the person points at or focuses the back button
- **THEN** its tooltip reads "Back"
- **AND** its accessible name reads "Back to Changes"

### Requirement: Expanding the change's groups
While a change with task groups shows on its page, its title row SHALL end with the groups button, which steps the groups through three states: only the group holding the first unchecked task open, then every group open, then every group collapsed, and round again. A change without task groups, or one the last reload no longer found, SHALL show no groups button.

#### Scenario: Stepping through the groups
- **GIVEN** the page for a change with three groups, whose second group holds its first unchecked task, with only that group open
- **WHEN** the person presses the groups button three times
- **THEN** the first press opens every group
- **AND** the second press collapses every group
- **AND** the third press opens only the second group

#### Scenario: No groups
- **GIVEN** a change without task groups
- **WHEN** its page shows
- **THEN** the title row shows no groups button

### Requirement: Groups button's next step
A press of the groups button SHALL move on from the groups as they show, however they were last opened or collapsed: while the group holding the first unchecked task is collapsed, it SHALL open that group and collapse the others; while that group is open and another is collapsed, it SHALL open every group; while every group is open, it SHALL collapse every group. When every task is checked, a press SHALL open every group while any is collapsed.

#### Scenario: Following the groups' own buttons
- **GIVEN** the page for a change whose second group holds its first unchecked task
- **AND** the person collapsed the second group and opened the first with their own buttons
- **WHEN** the person presses the groups button
- **THEN** the second group opens
- **AND** the first group collapses

#### Scenario: Every task checked
- **GIVEN** the page for a change with every task checked and every group collapsed
- **WHEN** the person presses the groups button twice
- **THEN** the first press opens every group
- **AND** the second press collapses every group

### Requirement: Groups button's tooltip and name
The groups button's tooltip SHALL name what a press does next, "Expand first incomplete", "Expand all" or "Collapse all", and its accessible name SHALL read "Expand the first incomplete group", "Expand all groups" or "Collapse all groups". With a single group, opening the first incomplete group opens every group, so the button SHALL say "Expand all".

#### Scenario: Tooltip and name
- **GIVEN** the page for a change with three groups, with only the group holding its first unchecked task open
- **WHEN** the person points at or focuses the groups button
- **THEN** its tooltip reads "Expand all"
- **AND** its accessible name reads "Expand all groups"

### Requirement: Fixed title row and artifacts
A change's page SHALL keep its title row and, under it, the change's artifact strip at the top of the panel, under the header, while the content below them scrolls.

#### Scenario: Scrolling a long page
- **GIVEN** a change's page whose content is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header, the title row and the artifact strip stay visible at the top of the panel
- **AND** only the content below the artifact strip moves

### Requirement: Going back
Pressing the back button SHALL close the change's page and show the Changes view, with the views row and the list as they were when the page opened. Changes whose details showed in the list SHALL still show them.

#### Scenario: Back to the Changes view
- **GIVEN** the person opened the page for "add-data-worker" from the Changes view, where "update-readme" showed its details
- **WHEN** the person presses the back button
- **THEN** the Changes view shows, with Changes selected in the views row
- **AND** "update-readme" still shows its details

### Requirement: Change page content
Below the title row, a change's page SHALL show the change's details as the Changes view shows them under the change's row: its artifact strip, which stays in place (see "Fixed title row and artifacts"), then its progress row, its task groups and their tasks. The details SHALL start at the page's left edge, without the indent they have under a change's name in the list, and SHALL not end with the divider that ends them in the list.

#### Scenario: Details on the page
- **GIVEN** a change with tasks, whose second group holds its first unchecked task
- **WHEN** its page shows
- **THEN** the page shows its artifact strip, then its progress row, then its task groups
- **AND** the second group is open and the others are collapsed

#### Scenario: Details from the left edge
- **GIVEN** the page for a change with tasks
- **WHEN** the page shows
- **THEN** its artifact strip, its progress row and its groups' buttons start at the page's left edge

#### Scenario: A change without tasks
- **GIVEN** a change without tasks
- **WHEN** its page shows
- **THEN** the page shows its artifact strip followed by "No tasks yet."

### Requirement: Choices shared with the Changes view
A change's page SHALL share the Changes view's choices: a group opened or collapsed, with its own button or with the groups button, or a task's details shown or hidden, on one SHALL show the same way on the other.

#### Scenario: Choices carry over
- **GIVEN** the person collapsed a group on a change's page
- **WHEN** the person goes back and shows the change's details in the Changes view
- **THEN** that group is collapsed there too

#### Scenario: Choices from the groups button
- **GIVEN** the person collapsed every group of "add-data-worker" with the groups button on its page
- **WHEN** the person goes back and the change's details show in the Changes view
- **THEN** every group is collapsed there too

### Requirement: A change no longer active
When a reload no longer finds the change whose page shows among the active changes, the page SHALL stay open, keep its title row and show, in place of the details, a warning titled "No longer active" that reads "This change wasn't found in the last reload. It may have been archived or removed." When a later reload finds the change again, the page SHALL show its details again.

#### Scenario: The change was archived
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes
- **THEN** the page still shows "add-data-worker" in its title row
- **AND** a warning titled "No longer active" takes the place of the details

#### Scenario: The change comes back
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** a reload finishes with "add-data-worker" among the active changes
- **THEN** the warning goes and the change's details show again

#### Scenario: Going back from the warning
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** the person presses the back button
- **THEN** the Changes view shows, without a row for "add-data-worker"
