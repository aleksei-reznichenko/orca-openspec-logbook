# change-page Specification

## Purpose
The page for one change, active or archived, in the OpenSpec panel. It gives the change's details the panel's full width and height, opened from the Changes view and closed back to it.

## Requirements

### Requirement: Opening a change's page
Pressing the open button in a change's row in the Changes view SHALL open that change's page, which takes the place of the tabs, the dashboard under them and the list. Every change, active or archived, SHALL have a page, whether or not it has tasks.

#### Scenario: Opening from the Changes view
- **GIVEN** the Changes view lists "add-data-worker"
- **WHEN** the person presses the open button in its row
- **THEN** the page for "add-data-worker" shows
- **AND** the tabs, the dashboard under them and the list no longer show

#### Scenario: A change without tasks
- **GIVEN** the Changes view lists "add-view-switcher", which has no tasks
- **WHEN** the person presses the open button in its row
- **THEN** the page for "add-view-switcher" shows

### Requirement: Change page header
While a change's page shows, the panel's header SHALL show the change's title row (see "Change page title row") in place of the one above the tabs. The header's buttons SHALL stay as they are, at the end of the title's line. Once the page closes, the header SHALL show the title row above the tabs again.

#### Scenario: Header on a change's page
- **GIVEN** the page for "add-data-worker" shows, opened from the changes of the worktree "main"
- **WHEN** the person looks at the header
- **THEN** it shows the title row of "add-data-worker", and not "main"
- **AND** the header's buttons, Refresh and About, are still at its end

#### Scenario: Leaving the page
- **GIVEN** the page for "add-data-worker" shows, opened from the changes of the worktree "main"
- **WHEN** the person presses the back button
- **THEN** the header reads "main", then a "Workspace" badge

### Requirement: Change page title row
A change's page SHALL show a title row at the start of the header: a back button, then the change's name, in larger text than the names in the list, then a badge naming the change's kind, "Active" or "Archived". The name SHALL start right after the back button, where an active change's name starts in its row in the Changes view, and SHALL be shortened with an ellipsis when it is too long, on one line with the badge, which stays in view right after it. The row SHALL show no task count.

#### Scenario: Title row contents
- **GIVEN** the page for "add-data-worker", which has artifacts and 2 of its 11 tasks checked
- **WHEN** the page shows
- **THEN** the header shows a back button, then "add-data-worker", then an "Active" badge, and under them the change's facts (see "Facts under a change's name")
- **AND** the row shows no "2/11" count

#### Scenario: An archived change's badge
- **GIVEN** the page of the archived change "2026-12-17-tidy-up"
- **WHEN** the page shows
- **THEN** the title row shows "tidy-up", then an "Archived" badge

#### Scenario: Name lined up with the list
- **GIVEN** the Changes view lists "add-data-worker"
- **WHEN** the person opens its page
- **THEN** the name in the title row starts as far from the panel's left edge as the name in its row did in the list

#### Scenario: A long name
- **GIVEN** a change whose name is longer than the title row has room for
- **WHEN** its page shows
- **THEN** the name is shortened with an ellipsis on a single line
- **AND** the badge shows in full right after it
- **AND** the header's buttons show in full at the end of the same line

#### Scenario: A change without artifacts
- **GIVEN** a change without artifacts, whose title row ends with the groups button (see "Expanding the change's groups")
- **WHEN** its page shows
- **THEN** the groups button comes right before the header's buttons, on the name's line

### Requirement: Change page back button
The title row's back button SHALL be a 24px "×" icon button whose tooltip reads "Back" and whose accessible name reads "Back to Changes".

#### Scenario: Back button name
- **WHEN** the person points at or focuses the back button
- **THEN** its tooltip reads "Back"
- **AND** its accessible name reads "Back to Changes"

### Requirement: Goal under a change's name
A change's page SHALL show the change's goal in the header, under its name and badge, muted and in smaller text than the name, and its facts right after the goal in the same paragraph, apart by " · ". The goal SHALL show in full, going on to further lines where it doesn't fit on one. A change without a goal SHALL show its facts right under its name.

#### Scenario: A change with a goal
- **GIVEN** the active change "add-data-worker", whose goal is "Read changes in the worker"
- **WHEN** its page shows
- **THEN** the header shows its name and an "Active" badge, under them "Read changes in the worker", muted, and on the same line " · " and its facts

#### Scenario: An archived change
- **GIVEN** an archived change with a goal
- **WHEN** its page shows
- **THEN** its goal shows under its name, with its facts after it, as an active change's does

#### Scenario: A goal longer than a line
- **GIVEN** a panel 280px wide and a change whose goal has 80 characters
- **WHEN** its page shows
- **THEN** the whole goal shows on several lines, each from where the name starts to the panel's right edge, under the header's buttons
- **AND** the back button, the name and the header's buttons stay on the first line

#### Scenario: A change without a goal
- **GIVEN** a change without a goal
- **WHEN** its page shows
- **THEN** its facts show right under its name, with no empty line between them

#### Scenario: Scrolling the page
- **GIVEN** the page of a change with a goal, longer than the panel is tall
- **WHEN** the person scrolls it
- **THEN** the goal stays in place with the header

#### Scenario: Once on the page
- **GIVEN** the page of a change with a goal
- **WHEN** the page shows
- **THEN** the goal shows in the header alone, and not again above the artifact strip

#### Scenario: A change no longer found
- **GIVEN** the page of a change with a goal shows
- **WHEN** a reload finds the change neither among the active ones nor in the archive
- **THEN** the title row keeps its name and badge, with no goal under them

### Requirement: Facts under a change's name
Under a change's name, badge and goal, its page SHALL show muted facts its dashboard doesn't, apart by " · ", starting with a capital unless after a goal: the day the change was created, for an archived change how many days it stayed open, from that day to the date its folder's name starts with, how many of its artifacts are done, then when its list, the active changes or the archive, was last synced, or the sample changes loaded (see `panel-data`). A fact without data SHALL be left out.

#### Scenario: An active change
- **GIVEN** the active change "add-scan", created on Dec 14, with 3 of its 4 artifacts done
- **AND** the active changes were last synced at 14:32
- **WHEN** its page shows
- **THEN** the line under its name reads "Created Dec 14 · 3/4 artifacts · synced 14:32"

#### Scenario: An archived change
- **GIVEN** the archived change "2026-12-17-tidy-up", created on Dec 14, with its 4 artifacts done
- **AND** the archive was last synced at 14:30
- **WHEN** its page shows
- **THEN** the line under its name reads "Created Dec 14 · archived after 3 days · 4/4 artifacts · synced 14:30"

#### Scenario: Archived on the day it was created
- **GIVEN** an archived change created on the date its folder's name starts with
- **WHEN** its page shows
- **THEN** its facts say "archived the same day"

#### Scenario: No creation date
- **GIVEN** an active change without a `created:` date and without artifacts, while the sample changes show, loaded at 11:53
- **WHEN** its page shows
- **THEN** the line under its name reads "Loaded 11:53"

#### Scenario: A change no longer found
- **GIVEN** a change's page shows
- **WHEN** a reload no longer finds the change
- **THEN** the title row keeps its name and badge, with no line of facts under them

### Requirement: Change dashboard
Between its title row and its artifact strip, a change's page SHALL show a dashboard: a row of cells, each a muted heading over a larger value, then the change's progress row, as in the list. An active change's cells are "Spent", "Tasks" and, while it has an unchecked task, "Next"; an archived one's are "Spent", "Archived" and "Tasks". Its cells SHALL be equally wide, and a text too long for its cell SHALL end in an ellipsis. Once a reload no longer finds the change, no dashboard SHALL show.

#### Scenario: A change under way
- **GIVEN** an active change with 2 of its 11 tasks checked, the first unchecked one being 2.1, and 1 hour 13 minutes of busy time costing $12.35, and rows show nothing at their end
- **WHEN** its page shows
- **THEN** its dashboard shows "1h 13m" and "$12" under "Spent", "2/11" and "+9" under "Tasks" and "2.1" under "Next"
- **AND** the progress row under them reads "1h 13m · $12" at the start and "2/11 · 18%" at the end

#### Scenario: An archived change
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` has 15 of its 15 tasks checked, no timing log and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its dashboard shows "~1d" under "Spent", "Dec 17" under "Archived" and "15" under "Tasks", and nothing more but its progress row
- **AND** the progress row reads "~1d" at the start, "Dec 17" in the middle and "15 · 100%" at the end

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every cell's text
- **WHEN** a change's page shows
- **THEN** every cell keeps as much of the row as the others
- **AND** each heading or value that doesn't fit its cell ends in an ellipsis

#### Scenario: A change no longer found
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes
- **THEN** its dashboard no longer shows

### Requirement: Change dashboard alignment
A change's dashboard SHALL have a vertical line before each of its cells, the first one included. Its first line SHALL be under the middle of the title row's back button and over the chevrons that start the groups' rows, the text of its first cell SHALL start under the change's name, and its progress row SHALL start at the page's left edge.

#### Scenario: Under the title row
- **GIVEN** the page of an active change with task groups
- **WHEN** it shows
- **THEN** a line comes before each of its dashboard's cells
- **AND** the first line is under the middle of the back button and over the groups' chevrons
- **AND** the first cell's heading and value start under the change's name, and the progress row under them at the left edge

### Requirement: Change dashboard's values
"Spent" SHALL show the change's time, written as in "Change time", or "–" without one, and its cost, as change-list's "Spent cell by what rows show" says. "Archived" SHALL show the change's archive date (see "Archive dates in words"), or "Unknown" without one. "Tasks" SHALL count the change's checked tasks of all of them, as change-list's "Dashboard counts" says, or show "0" without tasks. "Next" SHALL show the number of the change's first unchecked task.

#### Scenario: Every task checked
- **GIVEN** an active change with 16 of its 16 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "16" under "Tasks", with no "Next"

#### Scenario: A change without tasks
- **GIVEN** an active change without tasks
- **WHEN** its page shows
- **THEN** its dashboard shows "0" under "Tasks", with no "Next" and no progress row

#### Scenario: Archived with tasks left
- **GIVEN** an archived change with 2 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "2/3" under "Tasks" in the warning color and "+1" in the danger color, with no "Next"

#### Scenario: A folder without a date
- **GIVEN** an archived change in the folder `old-experiment`
- **WHEN** its page shows
- **THEN** its dashboard shows "Unknown" under "Archived"

#### Scenario: No time
- **GIVEN** an active change with no timing log and no creation date
- **WHEN** its page shows
- **THEN** its dashboard shows "–" under "Spent"

### Requirement: Tasks on a change's page
A change dashboard's "Tasks" SHALL show `<checked>/<total>` in the warning color, with "+" and the number of unchecked tasks at the cell's right end in the danger color, while any of the change's tasks is unchecked, even before one is checked, and only the total, in the default color, once every one is.

#### Scenario: An active change under way
- **GIVEN** an active change with 4 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "4/11" under "Tasks" in the warning color, and "+7" in the danger color

#### Scenario: An active change not started
- **GIVEN** an active change with 0 of its 11 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "0/11" under "Tasks" in the warning color, and "+11" in the danger color

#### Scenario: An archived change not started
- **GIVEN** an archived change with 0 of its 3 tasks checked
- **WHEN** its page shows
- **THEN** its dashboard shows "0/3" under "Tasks" in the warning color, and "+3" in the danger color

### Requirement: Times button in a change's Spent cell
While a change has a busy time, even with no task ticked in its log, an info button SHALL follow the "Spent" heading of its page's dashboard, and work as the one in a list's "Spent" cell does (see "Times button in a list's Spent cell"): both SHALL step the same choice of what rows show at their end, everywhere. While rows show times or costs, the page's group and task rows SHALL show them as the list's do (see "Times at the end of rows" and "Costs at the end of rows").

#### Scenario: Showing the times on a page
- **GIVEN** the page of an active change whose group "1. Work" has tasks with 3 minutes 5 seconds of busy time added up, with 2 of its 3 tasks checked, and rows show nothing at their end
- **WHEN** the person presses the button labeled "Show times" after "Spent"
- **THEN** the group's row ends with "3m · 2/3"
- **AND** the button's accessible name reads "Show costs"

#### Scenario: The same choice as the list's
- **GIVEN** the person showed the times on a change's page
- **WHEN** the person goes back to the Archived tab
- **THEN** its first cell reads "Busy", its button reads "Show costs", and the times show at the end of its rows

#### Scenario: No task times
- **GIVEN** a change with a busy time but no task ticked in its timing log, and rows show nothing at their end
- **WHEN** the person presses the button labeled "Show times" after "Spent" on its page
- **THEN** its first cell reads "Busy" over the change's busy time, and its Spent view shows busy times

#### Scenario: No log
- **GIVEN** a change with no timing log
- **WHEN** its page shows
- **THEN** no button follows "Spent"

### Requirement: Archive dates in words
A dashboard SHALL write an archive date as the short name of its month and its day, such as "Dec 17". The year SHALL follow when it isn't the current one, as in "Dec 17, 2025". A date in a folder's name that isn't a real one SHALL show as the name has it.

#### Scenario: Archived in another year
- **GIVEN** the year is 2027, and an archived change is in the folder `2026-12-17-show-actual-changes`
- **WHEN** its page shows
- **THEN** its dashboard shows "Dec 17, 2026" under "Archived"

#### Scenario: A date that isn't a real one
- **GIVEN** an archived change in the folder `2026-13-01-try-it`
- **WHEN** its page shows
- **THEN** its dashboard shows "2026-13-01" under "Archived"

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
A change's page SHALL keep the header, with the change's title row, and, under it, the change's dashboard and artifact strip at the top of the panel, while the content below them scrolls.

#### Scenario: Scrolling a long page
- **GIVEN** a change's page whose content is taller than the space the panel gives it
- **WHEN** the person scrolls the panel
- **THEN** the header with its title row, the dashboard and the artifact strip stay visible at the top of the panel
- **AND** only the content below the artifact strip moves

### Requirement: Going back
Pressing the back button SHALL close the change's page and show the Changes view, with the tab the page was opened from selected and its list as it was when the page opened, also where the page followed its change into the archive or back meanwhile. Changes whose details showed in the list SHALL still show them.

#### Scenario: Back to the Changes view
- **GIVEN** the person opened the page for "add-data-worker" from the Active tab, where "update-readme" showed its details
- **WHEN** the person presses the back button
- **THEN** the Active tab shows, selected
- **AND** "update-readme" still shows its details

#### Scenario: Back to the archived changes
- **GIVEN** the person opened an archived change's page from the Archived tab
- **WHEN** the person presses the back button
- **THEN** the Archived tab shows, selected

#### Scenario: Back from a page that followed its change
- **GIVEN** the person opened the page for "add-data-worker" from the Active tab in its "Done" state, and the page followed the change into the archive
- **WHEN** the person presses the back button
- **THEN** the Active tab shows, selected, still in its "Done" state
- **AND** its list has no row for "add-data-worker"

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
- **GIVEN** the page for a change with tasks and a proposal, whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row shows under the strip, starting at the page's left edge, then its proposal's sections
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

### Requirement: Choices that follow a change
When a page follows its change into the archive or back, the choices the person made for the change SHALL go with it: its details shown or hidden, its groups, its tasks' details, its view and artifact, its proposal's sections, and its Spent view's phases and footer branches. What the person made no choice about SHALL follow the change as it now is.

#### Scenario: A group opened by hand
- **GIVEN** the person opened the first group of "add-data-worker" on its page, and every task is checked
- **WHEN** the change is archived and the page follows it
- **THEN** the first group is open and the others are collapsed

#### Scenario: The Spent view
- **GIVEN** the page for "add-data-worker" shows its Spent view, its time read
- **WHEN** the change is archived and the page follows it
- **THEN** the archived page shows its Spent view
- **AND** its time tree shows without a wait for another read

#### Scenario: The Proposal view
- **GIVEN** the page for "add-data-worker" shows its Proposal view, its proposal read and its "Impact" collapsed
- **WHEN** the change is archived and the page follows it
- **THEN** the archived page shows its Proposal view, with "Impact" collapsed
- **AND** its proposal shows without a wait for another read

#### Scenario: No choices made
- **GIVEN** the person made no choice about "add-data-worker", whose tasks are all checked
- **WHEN** the change is archived and the page follows it
- **THEN** its Tasks view shows, every group collapsed

### Requirement: Following a change into the archive
When the page of an active change of a worktree shows and a reload no longer finds the change among the active ones, the panel SHALL look for it in the archive. Where the archive has it, its archived page SHALL show in place of the active one, without a press. An archived change SHALL count as the same change when its folder has the active one's name, alone or after an archive date. Of several, the first in the Archived tab's order SHALL show.

#### Scenario: Archived while its page shows
- **GIVEN** the year is 2026, and the page for "add-data-worker" shows
- **WHEN** the change is archived into the folder `2026-12-24-add-data-worker` and a reload finishes
- **THEN** the title row reads "add-data-worker", then an "Archived" badge
- **AND** the dashboard shows "Dec 24" under "Archived"
- **AND** the "No longer active" warning showed at no time

#### Scenario: Archived while the panel was hidden
- **GIVEN** the panel was hidden with the page for "add-data-worker" open, and the change was archived since
- **WHEN** the panel is shown again and its first reload finishes
- **THEN** the archived page of "add-data-worker" shows

#### Scenario: Archived while another worktree was focused
- **GIVEN** the page for "add-data-worker" was left open in the worktree "main", and the change was archived there while Orca had "show-actual-changes" focused
- **WHEN** Orca focuses "main" again and the reload finishes
- **THEN** the archived page of "add-data-worker" shows

#### Scenario: A name that starts with a date
- **GIVEN** the page of the active change in the folder `2026-12-17-tidy-up` shows
- **WHEN** the change is archived under the same folder name and a reload finishes
- **THEN** its archived page shows

#### Scenario: An older archived change of the same name
- **GIVEN** the panel last read the archive when it held `2026-12-01-tidy-up` alone, and the page of an active change "tidy-up" shows
- **WHEN** the active one is archived into the folder `2026-12-24-tidy-up` and a reload finishes
- **THEN** the page shows the change archived on Dec 24, and at no time the one archived on Dec 1

#### Scenario: Under the About page
- **GIVEN** the About page shows over the page for "add-data-worker"
- **WHEN** the change is archived and a reload finishes
- **THEN** the About page still shows
- **AND** leaving it shows the archived page of "add-data-worker"

### Requirement: Looking in the archive before the warning
Until the archive was looked in for an open page's change, the page SHALL keep its title row and show a busy indicator labeled "Reading changes" in place of its details, and not the "No longer active" warning. An archive that can't be read SHALL count as not having the change. While the warning shows, every reload SHALL look again, and the warning SHALL stay in place meanwhile.

#### Scenario: A slow archive
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes, and the archive hasn't been read yet
- **THEN** the page shows "add-data-worker" in its title row and a busy indicator labeled "Reading changes"
- **AND** no warning shows

#### Scenario: The archive can't be read
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes, and reading the archive fails
- **THEN** a warning titled "No longer active" takes the place of the details

#### Scenario: Found in the archive later
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** a reload finishes with `2026-12-24-add-data-worker` in the archive
- **THEN** the archived page of "add-data-worker" shows

#### Scenario: The warning stays in place
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** further reloads look for the change and don't find it
- **THEN** the warning keeps showing, with no busy indicator in its place meanwhile

### Requirement: A change no longer active
When the page of an active change shows and a reload finds the change neither among the active ones nor in the archive (see "Following a change into the archive"), the page SHALL stay open, keep its title row and show, in place of the details, a warning titled "No longer active" that reads "This change wasn't found in the last reload. It may have been archived or removed." When a later reload finds the change again, the page SHALL show its details again.

#### Scenario: The change was archived
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes, and the archive has it
- **THEN** its archived page shows, and no warning

#### Scenario: The change was removed
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** a reload finishes without "add-data-worker" among the active changes or in the archive
- **THEN** the page still shows "add-data-worker" in its title row
- **AND** a warning titled "No longer active" takes the place of the details

#### Scenario: The change comes back
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** a reload finishes with "add-data-worker" among the active changes
- **THEN** the warning goes and the change's details show again

#### Scenario: Going back from the warning
- **GIVEN** the page for "add-data-worker" shows the "No longer active" warning
- **WHEN** the person presses the back button
- **THEN** the Changes view shows, without a row for "add-data-worker" among the active changes

### Requirement: An archived change's page
An archived change's page SHALL show the change's name in its title row without the archive date that starts its folder's name, and that date in its dashboard (see "Change dashboard"). In everything but the dashboard's cells the page SHALL work as an active change's does.

#### Scenario: The archive date
- **GIVEN** the year is 2026, and an archived change is in the folder `2026-12-17-show-actual-changes`
- **WHEN** its page shows
- **THEN** the title row shows the back button, then "show-actual-changes"
- **AND** the dashboard shows "Dec 17" under "Archived"

#### Scenario: A long name
- **GIVEN** an archived change whose name is longer than the title row has room for
- **WHEN** its page shows
- **THEN** the name is shortened with an ellipsis

#### Scenario: Details on the page
- **GIVEN** an archived change with every task checked
- **WHEN** its page shows
- **THEN** the page shows its dashboard, its artifact strip and its task groups, every group collapsed

#### Scenario: An active change in a folder of the same name
- **GIVEN** an active change and an archived one, both in a folder named `2026-12-17-tidy-up`
- **WHEN** the person presses the open button in the archived change's row
- **THEN** the page that opens shows the archived change's tasks, not the active one's

### Requirement: Archive time on a change's page
Where an archived change has an archive time (see the `panel-data` spec), the middle of its page's progress row SHALL follow the archive date with a comma and that time's hours and minutes, on a 24-hour clock in local time. Where the time falls on another day, the folder's date, an arrow, then the time's own day and the time SHALL show. A folder without a date SHALL show the time's day and the time alone. The "Archived" cell SHALL still show the folder's date alone.

#### Scenario: The same day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-show-spent-times` archived at 13:57 local time on Dec 19, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row reads "1h 13m" at the start and "Dec 19, 13:57" in the middle
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Another day
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-19-tidy-up` archived at 00:03 local time on Dec 20, with 1 hour 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row shows "Dec 19 → Dec 20, 00:03" in the middle
- **AND** its dashboard shows "Dec 19" under "Archived"

#### Scenario: Across a year
- **GIVEN** the year is 2027, and an archived change in the folder `2026-12-31-tidy-up` archived at 00:03 local time on Jan 1, 2027, with its one task checked
- **WHEN** its page shows
- **THEN** its progress row shows "Dec 31, 2026 → Jan 1, 00:03" in the middle

#### Scenario: A folder without a date
- **GIVEN** the year is 2026, and an archived change in the folder `old-experiment` archived at 16:40 local time on Dec 12, with 13 minutes of busy time and its one task checked
- **WHEN** its page shows
- **THEN** its progress row reads "13m" at the start and "Dec 12, 16:40" in the middle
- **AND** its dashboard shows "Unknown" under "Archived"

#### Scenario: No archive time
- **GIVEN** the year is 2026, and an archived change in the folder `2026-12-17-show-actual-changes` with no timing log, its tasks checked and the creation date 2026-12-16
- **WHEN** its page shows
- **THEN** its progress row reads "~1d" at the start and "Dec 17" in the middle

#### Scenario: A change without tasks
- **GIVEN** an archived change without tasks, with an archive time
- **WHEN** its page shows
- **THEN** no progress row shows, and so no archive time
- **AND** its dashboard shows its folder's date under "Archived"

### Requirement: Following a change back from the archive
When the page of an archived change of a worktree shows and a reload no longer finds the change among the archived ones, but finds an active change with its folder's name, with or without the archive date, that change's page SHALL show in place of the archived one, without a press. While the archive still has the change, its archived page SHALL stay, also where the change may only be too old for the Archived tab's list.

#### Scenario: An archive undone
- **GIVEN** the page for "add-data-worker" followed its change into the archive
- **WHEN** the folder is moved back among the active changes and the reloads that find it there finish
- **THEN** the title row reads "add-data-worker", then an "Active" badge
- **AND** the change's details show

#### Scenario: A new change of the same name
- **GIVEN** the page of the archived change in the folder `2026-12-01-tidy-up` shows
- **WHEN** an active change "tidy-up" is created and a reload finishes
- **THEN** the page still shows the archived change

#### Scenario: A change too old for the list
- **GIVEN** the archive has more changes than the Archived tab lists, `2026-01-10-tidy-up` among those left out, and an active change "tidy-up" exists
- **WHEN** the person opens the page of `2026-01-10-tidy-up` from the Sessions footer
- **THEN** the page keeps "tidy-up" and its "Archived" badge in its title row
- **AND** a warning titled "No longer in the archive" takes the place of the details, and the active change's page doesn't show

### Requirement: A change no longer in the archive
When the page of an archived change shows and a reload finds the change neither among the archived ones nor among the active ones (see "Following a change back from the archive"), the page SHALL stay open, keep its title row and show, in place of the details, a warning titled "No longer in the archive" that reads "This change wasn't found in the last reload. It may have been moved or removed." When a later reload finds the change again, the page SHALL show its details again.

#### Scenario: The change was moved
- **GIVEN** the page of the archived change "show-actual-changes" shows
- **WHEN** a reload finishes without it among the archived changes or the active ones
- **THEN** the page still shows "show-actual-changes" in its title row
- **AND** a warning titled "No longer in the archive" takes the place of the details

#### Scenario: The change comes back
- **GIVEN** the page of the archived change "show-actual-changes" shows the "No longer in the archive" warning
- **WHEN** a reload finishes with it among the archived changes
- **THEN** the warning goes and the change's details show again

### Requirement: Guides on a change's page
While a group's tasks show on a change's page, a guide SHALL run under the group's chevron, as in the Changes view: a vertical line, 1px wide and in the color of the panel's dividers, under the middle of the chevron, from right under the group's row to the end of its last task. As nothing on the page opens the groups themselves, no line SHALL run beside the groups' own rows.

#### Scenario: An open group
- **GIVEN** the page of a change whose second group is open
- **WHEN** it shows
- **THEN** a line runs under the middle of the second group's chevron, from right under its row to the end of its last task
- **AND** the line is in the column of the dashboard's first line
- **AND** the group's tasks' marks start to the right of the line, where the group's title starts

#### Scenario: Beside the groups
- **GIVEN** the page of a change with three groups, only the second one open
- **WHEN** it shows
- **THEN** no line runs beside the three groups' rows
- **AND** the second group's line runs along its tasks alone

#### Scenario: Every group collapsed
- **GIVEN** the page of a change whose groups are all collapsed
- **WHEN** it shows
- **THEN** no line shows under any group's chevron

### Requirement: Remembered change page
A change's page SHALL be remembered separately for the sample changes and for each worktree: the panel SHALL show the page left open for the changes that show, and the Changes view for changes whose page was closed or never opened. The page SHALL show again when the panel is shown again, after Orca restarts, when Orca focuses that worktree again, and when the person switches back to those changes. Going back SHALL close it, and the panel SHALL then not reopen it.

#### Scenario: Shown again
- **GIVEN** the page for "add-data-worker" shows
- **WHEN** the panel is hidden and shown again
- **THEN** the page for "add-data-worker" shows
- **AND** pressing the back button shows the Changes view with the tab the page was opened from selected

#### Scenario: After a restart
- **GIVEN** the page of an archived change of the focused worktree shows
- **WHEN** Orca restarts with the same worktree focused, and the panel is shown
- **THEN** that archived change's page shows

#### Scenario: Another worktree focused at the restart
- **GIVEN** the page of a change of the worktree "main" shows
- **WHEN** Orca restarts with "show-actual-changes" focused, and the panel is shown
- **THEN** the Changes view shows the changes of "show-actual-changes"
- **AND** no change's page shows
- **AND** when Orca then focuses "main", the page of its change shows

#### Scenario: Closed before the panel was hidden
- **GIVEN** the person opened the page for "add-data-worker" and went back
- **WHEN** the panel is hidden and shown again
- **THEN** the Changes view shows

#### Scenario: Moving between worktrees
- **GIVEN** the page of a change of "main" shows, and no page was left open in "show-actual-changes"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the Changes view shows the changes of "show-actual-changes"
- **AND** when Orca focuses "main" again, the page of that change shows again

### Requirement: A reopened page waits for its first read
While the panel reopens a change's page of a worktree and the first read of that worktree's changes since the panel showed hasn't finished, the page SHALL show its title row and a busy indicator labeled "Reading changes" in place of its details, and not the "No longer active" or "No longer in the archive" warning. Once the read finishes, the page SHALL show the change's details or, if the read doesn't find it, what it shows after any other reload that doesn't.

#### Scenario: The first read finishes
- **GIVEN** the panel reopens the page for "add-data-worker" of the focused worktree
- **WHEN** the first read of the worktree's changes is still running
- **THEN** the page shows "add-data-worker" in its title row and a busy indicator labeled "Reading changes"
- **AND** once the read finishes with "add-data-worker" among the active changes, its dashboard and details show

#### Scenario: The change was archived
- **GIVEN** the panel reopens the page for "add-data-worker" of the focused worktree, which has since been archived
- **WHEN** the first read of the worktree's changes finishes
- **THEN** the busy indicator stays until the archive was looked in
- **AND** the archived page of "add-data-worker" then shows, with no warning before it

#### Scenario: The change is gone
- **GIVEN** the panel reopens the page for "add-data-worker" of the focused worktree, which has since been removed
- **WHEN** the first read of the worktree's changes and the look in its archive finish
- **THEN** the page shows the "No longer active" warning in place of the details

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
