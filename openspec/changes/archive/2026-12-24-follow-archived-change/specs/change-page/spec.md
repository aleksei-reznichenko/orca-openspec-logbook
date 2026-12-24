# Spec Delta

## ADDED Requirements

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

### Requirement: Following a change back from the archive
When the page of an archived change of a worktree shows and a reload no longer finds the change among the archived ones, but finds an active change with its folder's name, with or without the archive date, that change's page SHALL show in place of the archived one, without a press. While the archive still has the change, its archived page SHALL stay.

#### Scenario: An archive undone
- **GIVEN** the page for "add-data-worker" followed its change into the archive
- **WHEN** the folder is moved back among the active changes and the reloads that find it there finish
- **THEN** the title row reads "add-data-worker", then an "Active" badge
- **AND** the change's details show

#### Scenario: A new change of the same name
- **GIVEN** the page of the archived change in the folder `2026-12-01-tidy-up` shows
- **WHEN** an active change "tidy-up" is created and a reload finishes
- **THEN** the page still shows the archived change

### Requirement: Choices that follow a change
When a page follows its change into the archive or back, the choices the person made for the change SHALL go with it: its details shown or hidden, its groups, its tasks' details, its view and artifact, and its Spent view's phases and footer branches. What the person made no choice about SHALL follow the change as it now is.

#### Scenario: A group opened by hand
- **GIVEN** the person opened the first group of "add-data-worker" on its page, and every task is checked
- **WHEN** the change is archived and the page follows it
- **THEN** the first group is open and the others are collapsed

#### Scenario: The Spent view
- **GIVEN** the page for "add-data-worker" shows its Spent view, its time read
- **WHEN** the change is archived and the page follows it
- **THEN** the archived page shows its Spent view
- **AND** its time tree shows without a wait for another read

#### Scenario: No choices made
- **GIVEN** the person made no choice about "add-data-worker", whose tasks are all checked
- **WHEN** the change is archived and the page follows it
- **THEN** its Tasks view shows, every group collapsed

## MODIFIED Requirements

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
