# Spec Delta

## ADDED Requirements

### Requirement: Note under the workspace's name
While the tabs show over the worktree's changes, the header SHALL show the focused workspace's note (see `panel-data`) under its name and badge, in full color and in smaller text than the name, and the facts, muted, right after it in the same paragraph, apart by " · ". The note SHALL go on to further lines where it doesn't fit on one. A workspace without a note SHALL show its facts right under its name, and nothing in the note's place.

#### Scenario: A workspace with a note
- **GIVEN** Orca focuses the workspace "OSLB-6", whose note is "Payment retries"
- **WHEN** the Active tab shows
- **THEN** the header shows "OSLB-6" and a "Workspace" badge, under them "Payment retries", in full color, and on the same line " · " and the facts, muted

#### Scenario: Each tab
- **GIVEN** the focused workspace has a note
- **WHEN** the person selects Active, Archived and Specs in turn
- **THEN** the note shows under the workspace's name over each of them

#### Scenario: A note longer than a line
- **GIVEN** a panel 280px wide and a workspace whose note has 80 characters
- **WHEN** the Active tab shows
- **THEN** the whole note shows on several lines
- **AND** the name, its badge and the header's buttons stay on the first line

#### Scenario: A workspace without a note
- **GIVEN** the Notes field of the focused workspace is empty
- **WHEN** the Active tab shows
- **THEN** its facts show right under its name, starting with a capital, with no empty line between them

#### Scenario: Nowhere to read changes from
- **GIVEN** the focused workspace has a note and no `openspec` folder
- **WHEN** the Active tab shows
- **THEN** the note shows under the workspace's name, over the tab's empty state

#### Scenario: A change's page
- **GIVEN** the focused workspace has a note
- **WHEN** the person opens a change's page
- **THEN** the note doesn't show there, and the change's goal and facts show as for any workspace

#### Scenario: The sample changes
- **GIVEN** the focused workspace has a note
- **WHEN** the sample changes show
- **THEN** the title row reads "OpenSpec Logbook" with its facts under it, and the note doesn't show

#### Scenario: Scrolling the list
- **GIVEN** the focused workspace has a note, and the list is longer than the panel is tall
- **WHEN** the person scrolls the list
- **THEN** the note stays in place with the header

## MODIFIED Requirements

### Requirement: Facts under the title row
Under the title row's name and badge, after a note if any, the panel SHALL show muted facts, apart by " · ": the focused worktree's branch where the title shows another name, how many changes are active once read, how many are archived once the archive is read, then when the changes were last synced, or the sample changes loaded (see `panel-data`). A fact the panel doesn't know yet SHALL be left out; with none, none SHALL show.

#### Scenario: A worktree whose archive hasn't been read
- **GIVEN** Orca focuses the worktree "open-change-view", on the branch "aleksei/open-change-view", with 2 active changes
- **AND** the panel read them at 14:32 and hasn't read the archive yet
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "Branch aleksei/open-change-view · 2 active · synced 14:32"

#### Scenario: The archive read
- **GIVEN** that worktree has 25 archived changes
- **WHEN** the person opens the Archived tab and the archive is read
- **THEN** the line reads "Branch aleksei/open-change-view · 2 active · 25 archived · synced 14:32", where 14:32 is when the active changes were last synced

#### Scenario: A worktree named after its branch
- **GIVEN** the focused worktree has no name of its own, so the title shows its branch "main"
- **WHEN** its changes show
- **THEN** the line under the title doesn't name the branch again

#### Scenario: The sample changes
- **GIVEN** the sample changes show, 5 active and 4 archived, loaded at 11:53
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "5 active · 4 archived · loaded 11:53", with no branch

#### Scenario: After a note
- **GIVEN** the focused worktree "OSLB-6", on the branch "aleksei/OSLB-6", has the note "Payment retries" and 2 active changes, last synced at 14:32
- **WHEN** the Active tab shows
- **THEN** the text under the title reads, with no capital after the note, "Payment retries · branch aleksei/OSLB-6 · 2 active · synced 14:32"

### Requirement: Width of the lines under a title
What the header shows under a title, the workspace's note and the facts under the title row above the tabs, and a change's goal and facts (see `change-page`), SHALL start where the title's text starts and go on, under the header's buttons too, as far as the middle of the last one, half its width before the panel's right edge. It SHALL wrap where it doesn't fit.

#### Scenario: Facts of a worktree
- **GIVEN** a panel 280px wide and a worktree whose facts don't fit on one line
- **WHEN** the Active tab shows
- **THEN** the facts take two lines from the panel's left edge, both of which can run under the header's buttons, up to the middle of the last one
- **AND** the title, its badge and the header's buttons stay on the first line

#### Scenario: A change's page
- **GIVEN** the page of a change with a goal
- **WHEN** the page shows
- **THEN** the goal and the facts start under the change's name, not under the back button, and go on to under the middle of the header's last button

#### Scenario: A workspace's note
- **GIVEN** a panel 280px wide and a workspace whose note has 80 characters
- **WHEN** the Active tab shows
- **THEN** the note and the facts take several lines from the panel's left edge, each up to the middle of the header's last button at most

### Requirement: Requested access
The plugin SHALL ask Orca for four capabilities: reading the person's projects and workspaces, their agents' status and the list of their past sessions, and changing workspaces, which it SHALL use only to show a session (see `sessions`). It SHALL run its own code in a separate process to read the focused worktree's `openspec` folder and note, and for the About page (see `about-page`). That code SHALL change no file itself, and SHALL read no file outside that folder but the plugin's own.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval says that the plugin runs its own code in a separate process
- **AND** the only capabilities it lists are reading the person's projects and workspaces, reading their agents' status, reading the list of their past sessions, and changing workspaces

#### Scenario: Reading the worktree
- **GIVEN** the worktree's changes show
- **WHEN** the panel reads them
- **THEN** no file in the worktree changes
- **AND** no file outside the worktree's `openspec` folder is read

#### Scenario: Checking versions
- **GIVEN** the person has pressed no install or update button
- **WHEN** the plugin checks which versions are installed and which release is the latest
- **THEN** the plugin and the timing hook stay as they are
- **AND** no file in the worktree changes

#### Scenario: Reading the note
- **GIVEN** the focused workspace has a note (see `panel-data`)
- **WHEN** the panel reads it
- **THEN** the note stays as it is in Orca, and no file in the worktree changes
- **AND** the approval that Orca asks for lists no capability for it
