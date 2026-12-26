# Spec Delta

## ADDED Requirements

### Requirement: Tasks that don't fit
Orca draws a panel only up to a certain size. Where the tasks of a change's open groups don't all fit in it, its Tasks view SHALL show those that fit, each group's from its first, and leave out the others. Under each open group with tasks left out, a muted line SHALL count them, as "13 tasks aren't shown.", and go on "Collapse other groups to make room." while another group is open. How many fit depends on what else the panel shows, such as sessions and times, and on how long the texts are.

#### Scenario: Every group opened
- **GIVEN** a change with 50 groups of 10 unchecked tasks each, with only the first group open
- **WHEN** the person presses "Expand all groups"
- **THEN** every group is open, and the tasks of the first ones show under them
- **AND** a muted line under the last group reads "10 tasks aren't shown. Collapse other groups to make room."

#### Scenario: Making room
- **GIVEN** every group of that change is open, and the last one's tasks are left out
- **WHEN** the person collapses every group and opens the last one
- **THEN** its 10 tasks show, and no line counts any left out

#### Scenario: One group too long by itself
- **GIVEN** a change whose only group holds 1,000 tasks, of which 400 fit
- **WHEN** its page shows
- **THEN** the group's first 400 tasks show, then a muted line reads "600 tasks aren't shown."

#### Scenario: One task left out
- **GIVEN** a change with one open group, whose tasks all fit but the last
- **WHEN** its page shows
- **THEN** the line under the others reads "1 task isn't shown."

#### Scenario: More at a row's end
- **GIVEN** a change's open groups, whose tasks all fit while rows show nothing at their end
- **WHEN** the person has rows show times, and the tasks no longer all fit
- **THEN** the times show, and a line counts the tasks left out

#### Scenario: Sessions collapsed
- **GIVEN** a change whose only group holds 400 tasks, which don't all fit over the sessions shown under them
- **WHEN** the person collapses the sessions
- **THEN** all 400 tasks show, and no line counts any left out

### Requirement: Which tasks show first
Where the tasks of a change's open groups don't all fit, those of the group holding the first unchecked task SHALL show before any other group's, then those of the other open groups from the top.

#### Scenario: Work in a late group
- **GIVEN** a change with 50 groups of 10 tasks each, all open, whose first unchecked task is in the 49th
- **WHEN** its page shows
- **THEN** the 10 tasks of the 49th group show, as do those of the first groups
- **AND** the 48th and the 50th group each show a line that counts their 10 tasks

#### Scenario: Every task checked
- **GIVEN** that change with every task checked and every group open
- **WHEN** its page shows
- **THEN** the tasks of the first groups show, and those of the last ones are left out

### Requirement: A task list of any length
A task list of any length, in any script, SHALL not keep the panel from updating, or its change's page from opening, whatever the person opened in it before.

#### Scenario: Shown again
- **GIVEN** the page of a change with 500 tasks shows, with every group open
- **WHEN** the panel is hidden and shown again
- **THEN** that page shows, with every group open
- **AND** a task that an agent checks after that shows as checked

#### Scenario: A long list in Chinese
- **GIVEN** a change whose only group holds 1,000 tasks, each with a first line of 300 Chinese characters
- **WHEN** its page shows
- **THEN** the group's first tasks show, then a muted line that counts the others
- **AND** the panel goes on updating

### Requirement: Groups that don't fit
Every group's row SHALL show, also where all of its tasks are left out. Only where a change has so many groups that their rows don't fit beside the first tasks of the group holding the first unchecked task SHALL the last of them be left out too, but never that group. A muted line under the others SHALL count them, as "40 groups aren't shown.", and go on "Collapse other groups to make room." while a group is open.

#### Scenario: More groups than fit
- **GIVEN** a change with 1,000 groups, whose first unchecked task is in the 900th
- **WHEN** its page shows
- **THEN** the rows of the first groups show, then the 900th with its tasks, then a muted line that counts the others
- **AND** the panel goes on updating

#### Scenario: Opening more groups than fit
- **GIVEN** a change with 200 groups, whose rows all show
- **WHEN** the person presses "Expand all groups", and the rows no longer all fit
- **THEN** the last groups are left out, and a muted line under the others counts them and ends with "Collapse other groups to make room."
- **AND** every group's row shows again once the person collapses them

### Requirement: Long texts in a task list
A group's title, and a task's first line while its details are hidden, SHALL be cut after 300 characters, and a task's full text after 10,000 characters or 200 lines. A text that is cut SHALL end in an ellipsis.

#### Scenario: A long first line
- **GIVEN** a task whose first line has 2,000 characters, and whose row shows at most the first 300 of them and an ellipsis
- **WHEN** the person shows its details
- **THEN** the row shows the whole line

#### Scenario: A line longer than Orca takes
- **GIVEN** a task whose text is one line of 20,000 characters
- **WHEN** the person shows its details
- **THEN** the row shows the line's first 10,000 characters and an ellipsis
- **AND** the panel goes on updating

#### Scenario: More lines than a page takes
- **GIVEN** a task whose text has 3,000 lines
- **WHEN** the person shows its details
- **THEN** the row shows the first 200 lines and an ellipsis, with the button that hides them

### Requirement: Spent items that don't fit
Where the items of a Spent view's open phases don't all fit in the panel, the view SHALL show those that fit, the latest phase's before any other's, then those of the others from the top, each phase's from its first. Under each open phase with items left out, a muted line SHALL count them, as "185 items aren't shown.", and go on "Collapse other phases to make room." while another phase is open.

#### Scenario: A long apply phase
- **GIVEN** a change whose latest phase, apply, holds 400 items, of which 200 fit, and whose other phases are collapsed
- **WHEN** its Spent view shows
- **THEN** the first 200 items show under "Apply", then a muted line reads "200 items aren't shown."

#### Scenario: The latest phase
- **GIVEN** a change whose apply phase holds 400 items and whose latest phase, verify, holds 3, both open
- **WHEN** its Spent view shows
- **THEN** the 3 items of "Verify" show
- **AND** the line under the items of "Apply" ends with "Collapse other phases to make room."

### Requirement: A Spent view of any length
A change's time of any length SHALL not keep the panel from updating. Every phase's row and the footer SHALL show, however many items are left out, and the rows of the footer's open branches SHALL take their room before any item.

#### Scenario: The footer under a long phase
- **GIVEN** a change whose apply phase holds more items than fit
- **WHEN** its Spent view shows
- **THEN** the footer follows the line that counts the items left out

#### Scenario: Opening a branch of the footer
- **GIVEN** that Spent view, with "Models" collapsed
- **WHEN** the person opens "Models"
- **THEN** all of its rows show
- **AND** the panel goes on updating

### Requirement: Phases that don't fit
Only where a log names so many phases or models that their rows don't all fit SHALL a Spent view leave out the last of them, but never the latest phase. A muted line under the others SHALL count them, as "40 phases aren't shown.", and go on "Collapse other phases to make room." while a phase is open, or as "40 rows aren't shown." in the footer.

#### Scenario: More phases than fit
- **GIVEN** a change whose log, edited by hand, names 1,000 phases
- **WHEN** its Spent view shows
- **THEN** the rows of the first phases show, then the latest with its items, then a muted line that counts the others, then the footer
- **AND** the panel goes on updating
