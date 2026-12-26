# panel-data Specification

## Purpose
Where the panel's data comes from: the sample changes it opens on while its developer tools show, or the changes in the `openspec` folder of the worktree focused in Orca, the active ones and, while the Archived tab is selected, the archived ones. The plugin reads the worktree's changes and keeps them current while the panel is visible. The note under the workspace's name comes from Orca itself, from the Notes field in the workspace's details.

## Requirements

### Requirement: Data switch
Among the developer tools (see "Developer tools"), the header SHALL show an icon-only data switch right before the Refresh button. Pressing it SHALL switch the Changes view, under the About page, which stays, between the sample changes and the focused worktree's. The switch SHALL be filled while the worktree's changes are the ones that show. Its tooltip and accessible name SHALL say which changes a press shows.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show
- **WHEN** the person presses the data switch
- **THEN** the data switch is filled, and the About page stays
- **AND** once the person leaves that page, the Changes view shows the focused worktree's changes

#### Scenario: Switching back
- **GIVEN** the worktree's changes show
- **WHEN** the person presses the data switch
- **THEN** the data switch is no longer filled
- **AND** once the person leaves the About page, the Changes view lists the sample changes

#### Scenario: The switch's name
- **GIVEN** the sample changes show
- **WHEN** the person points at or focuses the data switch
- **THEN** its tooltip and accessible name read "Show this worktree's changes"
- **AND** once the person presses it, they read "Show sample changes"

#### Scenario: Next to Refresh
- **WHEN** the header shows the data switch
- **THEN** the data switch comes directly before the Refresh button, or before the busy indicator that takes the button's place during a reload

### Requirement: Developer tools
While the plugin runs under `pnpm run dev`, and only then, the panel SHALL have its developer tools: the data switch and the component gallery's switch, in the header of the About page and of no other. While that page is visible, the tools SHALL appear or go within a few seconds of that command starting or ending.

#### Scenario: Under `pnpm run dev`
- **GIVEN** `pnpm run dev` runs
- **WHEN** the About page shows (see `about-page`)
- **THEN** the header shows the component gallery's switch and the data switch, before the Refresh button

#### Scenario: Off the About page
- **GIVEN** `pnpm run dev` runs
- **WHEN** a tab, a change's page or the component gallery shows
- **THEN** the header shows neither switch

#### Scenario: Without `pnpm run dev`
- **GIVEN** the plugin was installed in Orca, or loaded without `pnpm run dev`
- **WHEN** the About page shows
- **THEN** the header shows neither the data switch nor the component gallery's switch

#### Scenario: The command ends while the panel shows
- **GIVEN** the About page shows the developer tools
- **WHEN** `pnpm run dev` ends
- **THEN** within a few seconds the header no longer shows them

### Requirement: Remembered data choice
While the plugin runs under `pnpm run dev`, the panel SHALL show the sample changes until the person first presses the data switch. From then on it SHALL open on whichever changes the person chose last, across panel reloads and Orca restarts. Without that command, the panel SHALL show the focused worktree's changes.

#### Scenario: First show
- **GIVEN** the person has never pressed the data switch
- **WHEN** the panel is shown
- **THEN** the Changes view lists the sample changes

#### Scenario: After a restart
- **GIVEN** the person switched to the worktree's changes
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Changes view shows the worktree's changes

#### Scenario: Back to the sample changes
- **GIVEN** the person switched to the worktree's changes and then back to the sample changes
- **WHEN** the panel reloads
- **THEN** the Changes view lists the sample changes

#### Scenario: No data switch
- **GIVEN** the sample changes show and `pnpm run dev` ends, or the plugin was installed in Orca
- **WHEN** the panel learns that its developer tools are gone
- **THEN** the Changes view shows the focused worktree's changes

### Requirement: Marking the sample changes
While the sample changes show and no change's page is open, the header's title row SHALL read "OpenSpec Logbook", the name of the sample project, in place of the focused worktree's name. It SHALL NOT read so while the worktree's changes show.

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show
- **WHEN** the person looks at the top of the panel
- **THEN** the header reads "OpenSpec Logbook", above the tabs

#### Scenario: A worktree focused
- **GIVEN** Orca focuses the worktree "show-actual-changes"
- **AND** the sample changes show
- **WHEN** the panel is shown
- **THEN** the title row reads "OpenSpec Logbook", not "show-actual-changes"

#### Scenario: The worktree's changes showing
- **GIVEN** the sample changes show, and Orca focuses the worktree "show-actual-changes"
- **WHEN** the person switches to the worktree's changes
- **THEN** "OpenSpec Logbook" no longer shows
- **AND** the title row reads "show-actual-changes"

### Requirement: Reading the worktree's changes
While the worktree's changes show, the Active tab SHALL list one change per folder in the focused worktree's `openspec/changes` folder, leaving out `archive`, each named after its folder. A change's task counts, groups and tasks SHALL come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema.

#### Scenario: Active changes only
- **GIVEN** the focused worktree's `openspec/changes` folder holds the folders `add-data-worker`, `update-readme` and `archive`
- **WHEN** the worktree's changes show
- **THEN** the Active tab lists "add-data-worker" and "update-readme"
- **AND** it lists nothing from `archive`

#### Scenario: Task counts
- **GIVEN** a change whose `tasks.md` holds the tasks `- [x] 1.1`, `- [X] 1.2`, `- [ ] 2.1` and `- [~] 2.2`
- **WHEN** its row is shown
- **THEN** its count reads "2/4", as `openspec list` counts them

#### Scenario: Groups from headings
- **GIVEN** a change whose `tasks.md` has the headings "## 1. Worker entry" and "## 2. Load changes", each followed by its tasks
- **WHEN** the person shows the change's details
- **THEN** its groups are "1. Worker entry" and "2. Load changes", each with the tasks under its heading

#### Scenario: Artifacts still to write
- **GIVEN** a change folder with `proposal.md` and `design.md`, but no spec files and no `tasks.md`
- **WHEN** the person shows the change's details and presses "Artifacts"
- **THEN** the Specs entry of its Artifacts row is enabled, as a ready artifact's is
- **AND** the Tasks entry is disabled, as a blocked artifact's is

#### Scenario: Specs skipped
- **GIVEN** a change whose `.openspec.yaml` sets `skip_specs: true`, with `proposal.md` and `design.md` and no spec files
- **WHEN** the person shows the change's details and presses "Artifacts"
- **THEN** the Specs entry of its Artifacts row is disabled, as a skipped artifact's is
- **AND** the Tasks entry is enabled, since a skipped artifact blocks nothing

#### Scenario: A change without a task list
- **GIVEN** a change folder that holds only `proposal.md`
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: Symbolic links
A symbolic link inside the `openspec` folder SHALL count as absent, wherever it points, even where `openspec list` and `openspec status` would follow it.

#### Scenario: A linked task list
- **GIVEN** a change folder whose `tasks.md` is a symbolic link to a task list elsewhere
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: Order of the worktree's changes
The worktree's active changes SHALL be listed newest first, by the last time a file in the change's folder changed, as `openspec list` sorts them.

#### Scenario: A change edited last
- **GIVEN** the worktree's changes "add-data-worker" and "update-readme" are listed in that order
- **WHEN** a file in the folder of "update-readme" changes and the changes are read again
- **THEN** "update-readme" comes first

### Requirement: Changes on other schemas
A change whose `.openspec.yaml` names a schema other than spec-driven SHALL be listed with its tasks and without artifacts, since the panel only knows the spec-driven schema's artifacts.

#### Scenario: A change on another schema
- **GIVEN** a change whose `.openspec.yaml` reads `schema: research-first`, with 1 of its 3 tasks checked
- **WHEN** the worktree's changes show
- **THEN** its row shows "1/3"
- **AND** its page shows no artifact strip

### Requirement: First read
When the person switches to the worktree's changes, or the panel opens on them, the panel SHALL read the active ones at once, whichever tab is selected. Until that read finishes, the Active tab SHALL show a busy indicator labeled "Reading changes" in place of its content.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show, with the Active tab selected
- **WHEN** the person presses the data switch
- **THEN** the panel reads the focused worktree's changes at once
- **AND** the Active tab shows a busy indicator labeled "Reading changes" until the read finishes
- **AND** no empty state shows while it reads

#### Scenario: Opening on the worktree's changes
- **GIVEN** the person chose the worktree's changes, with the Active tab selected
- **WHEN** the panel opens
- **THEN** the Active tab shows a busy indicator labeled "Reading changes" until the first read finishes

#### Scenario: Opening on another tab
- **GIVEN** the person chose the worktree's changes and left the Specs tab selected
- **WHEN** the panel opens, its first read finishes and the person presses "Active"
- **THEN** the worktree's active changes show at once, with no busy indicator

### Requirement: Keeping the worktree's changes current
While the worktree's changes show and the panel is visible, the panel SHALL read them again every 5 seconds, keeping the list in place and showing no busy indicator. It SHALL also read them within a second of the panel becoming visible. It SHALL not read them while the panel is hidden or while the sample changes show.

#### Scenario: A task checked while the panel shows
- **GIVEN** the worktree's changes show, with "add-data-worker" at "2/11"
- **WHEN** an agent checks one of its tasks in `tasks.md` and 5 seconds pass
- **THEN** its row reads "3/11"
- **AND** neither the Refresh button nor the list was replaced by a busy indicator meanwhile

#### Scenario: A hidden panel
- **GIVEN** the worktree's changes show and the panel is hidden
- **WHEN** 5 seconds pass
- **THEN** the panel reads nothing

#### Scenario: Shown again
- **GIVEN** the worktree's changes show and the panel is hidden
- **WHEN** the panel becomes visible
- **THEN** the panel reads the worktree's changes within a second

#### Scenario: Sample changes
- **GIVEN** the sample changes show
- **WHEN** 5 seconds pass
- **THEN** the panel reads nothing from the worktree

### Requirement: Time of the last sync
For the active changes and for the archived ones, the panel SHALL keep when it last synced them: the time of the last read of that list that worked, a read that found nothing new too, to the minute. A failed read SHALL leave it as it was. It SHALL read as "synced 14:32", local time, with the day before the time ("synced Dec 20, 14:32") when it isn't today, and SHALL move within 5 seconds of each new minute while the panel is visible and the worktree's changes show.

#### Scenario: A read that finds nothing new
- **GIVEN** the worktree's changes show, last synced at 14:32, and nothing in them changes
- **WHEN** the panel reads them again at 14:33:02
- **THEN** the facts under the title end with "synced 14:33"

#### Scenario: A failed read
- **GIVEN** the worktree's changes were last synced at 14:32
- **WHEN** the next read fails
- **THEN** the facts still end with "synced 14:32"

#### Scenario: Another day
- **GIVEN** the panel last synced the active changes on Dec 20 at 23:58, and was hidden since
- **WHEN** it shows again on Dec 21, before its first read lands
- **THEN** the facts end with "synced Dec 20, 23:58"

#### Scenario: Each list its own time
- **GIVEN** the active changes were last synced at 14:32 and the archive at 14:30
- **WHEN** the page of an archived change shows
- **THEN** its facts end with "synced 14:30"

### Requirement: Time the sample changes were loaded
The sample changes are never read, so they SHALL have no sync time. In its place the panel SHALL keep when they were last loaded: as the panel showed on them, as the person switched to them, and as the person pressed Refresh while they showed. It SHALL read as "loaded 14:32", as a sync time does, and SHALL not move as time passes otherwise.

#### Scenario: Refresh on the sample changes
- **GIVEN** the sample changes show, loaded at 12:00
- **WHEN** the person presses Refresh at 12:01
- **THEN** the facts under the title end with "loaded 12:01"
- **AND** the panel reads nothing from the worktree

#### Scenario: Time passing
- **GIVEN** the sample changes show, loaded at 12:00
- **WHEN** 90 seconds pass
- **THEN** the facts still end with "loaded 12:00"

#### Scenario: Switching back
- **GIVEN** the worktree's changes show, synced at 12:02
- **WHEN** the person switches to the sample changes at 12:03
- **THEN** the facts under the title end with "loaded 12:03"

### Requirement: Following the focused worktree
While the worktree's changes show, when Orca focuses another worktree the panel SHALL show the change's page left open in the newly focused worktree, or its Changes view when none was (see the `change-page` requirement "Remembered change page"), and read the newly focused worktree's changes at once, showing the busy indicator of the first read until that read finishes. A read that started before the focus moved SHALL not replace the newly focused worktree's changes.

#### Scenario: Another worktree focused
- **GIVEN** the Active tab lists the changes of the worktree "show-actual-changes"
- **WHEN** Orca focuses the worktree "main"
- **THEN** the Active tab shows a busy indicator labeled "Reading changes"
- **AND** once the read finishes, it lists the changes of "main" only

#### Scenario: A late read
- **GIVEN** a read of the changes of "show-actual-changes" is still running
- **WHEN** Orca focuses "main", and the read of "show-actual-changes" finishes after that
- **THEN** the Changes view doesn't show the changes of "show-actual-changes"

#### Scenario: An open page
- **GIVEN** the page of a change in "show-actual-changes" shows, and no page was left open in "main"
- **WHEN** Orca focuses "main"
- **THEN** the page no longer shows, and the Changes view of "main" shows

#### Scenario: Back to a worktree with a page left open
- **GIVEN** the page of a change in "show-actual-changes" showed when Orca focused "main"
- **WHEN** Orca focuses "show-actual-changes" again
- **THEN** the page of that change shows

#### Scenario: Sample changes showing
- **GIVEN** the sample changes show, with a sample change's page open
- **WHEN** Orca focuses another worktree
- **THEN** the page stays open and the sample changes stay as they are

### Requirement: Answers for another worktree
While the worktree's changes show, a read answered for a worktree other than the one the panel follows, such as one Orca answers for a newly focused worktree before the panel learns of the focus, SHALL change nothing the panel shows or remembers: not the active or archived changes, a change's time, a warning, or the choices remembered for the changes that show.

#### Scenario: A read answered for the newly focused worktree
- **GIVEN** the person collapsed the current group of "add-data-worker" in the worktree "show-actual-changes", and a read of its changes is running
- **WHEN** Orca focuses the worktree "main", which has no change "add-data-worker", and the read is answered with the changes of "main" before the panel learns of the focus
- **THEN** the Active tab still lists the changes of "show-actual-changes"
- **AND** once the panel learns of the focus, it reads and lists the changes of "main"
- **AND** when Orca focuses "show-actual-changes" again, the current group of "add-data-worker" is still collapsed

#### Scenario: The archive answered for the newly focused worktree
- **GIVEN** the Archived tab lists the archived changes of "show-actual-changes", and a read of them is running
- **WHEN** Orca focuses "main" and the read is answered with the archived changes of "main" before the panel learns of the focus
- **THEN** the Archived tab still lists the archived changes of "show-actual-changes"

#### Scenario: No worktree focused any more
- **GIVEN** the Active tab lists the changes of "show-actual-changes", and a read of them is running
- **WHEN** Orca focuses no worktree and the read is answered before the panel learns of it
- **THEN** the Active tab still lists the changes of "show-actual-changes" until the panel learns that no worktree is focused

### Requirement: Read failures
When a read of the worktree's active changes fails, the Active tab SHALL show a warning titled "Couldn't read changes" that gives the reason, above the changes from the last read that worked, if any. The warning SHALL go once a read works again.

#### Scenario: A failed read
- **GIVEN** the Active tab shows the worktree's changes, listing "add-data-worker"
- **WHEN** a read of them fails
- **THEN** a warning titled "Couldn't read changes" shows above the list, with the reason
- **AND** "add-data-worker" still shows

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read changes" warning shows
- **WHEN** the next read works
- **THEN** the warning goes

### Requirement: Switching keeps each set's page
After a press on the data switch, leaving the About page SHALL show the other changes with the change's page left open for them, if any, and the Changes view otherwise. The page that showed before the switch SHALL show again when the person switches back.

#### Scenario: Switching from a page
- **GIVEN** the person opened the About page from the page of the sample change "add-data-worker", and no page was left open for the worktree's changes
- **WHEN** they press the data switch and leave the About page
- **THEN** the Changes view shows the worktree's changes, and not the page of "add-data-worker"
- **AND** switching back on the About page and leaving it shows the page of "add-data-worker" again

### Requirement: Reading the archived changes
While the worktree's changes show, the Archived tab SHALL list one archived change per folder in the focused worktree's `openspec/changes/archive` folder, leaving out folders whose names start with a dot, as `openspec list --archived` does. An archived change's task counts, groups, tasks and artifacts SHALL come from its files, as an active change's do.

#### Scenario: One per folder
- **GIVEN** the focused worktree's `openspec/changes/archive` folder holds the folders `2026-12-14-add-openspec-panel`, `2026-12-15-add-change-list` and `.drafts`, and the file `.gitkeep`
- **WHEN** the Archived tab is shown
- **THEN** it lists two archived changes, "add-openspec-panel" and "add-change-list"

#### Scenario: Counts and details
- **GIVEN** an archived change whose folder holds `proposal.md`, `design.md`, a spec file and a `tasks.md` with 15 of its 15 tasks checked
- **WHEN** the Archived tab shows, and the person then opens its page
- **THEN** its row shows "15"
- **AND** its page shows its artifacts, its groups and, under an open group, its tasks

#### Scenario: A linked archive
- **GIVEN** the focused worktree's `openspec/changes/archive` is a symbolic link to a folder elsewhere
- **WHEN** the Archived tab is shown
- **THEN** it lists no change from that folder

### Requirement: Order of archived changes
Archived changes SHALL be listed newest first by the date at the start of their folders' names, and, where the dates are the same, newest first by their archive times (see "An archived change's archive time"), those without one after them by name. Those without such a date SHALL come last, ordered the same way among themselves. Which changes are the 100 newest SHALL follow this order. The times of the files in them SHALL not matter, since a fresh checkout gives every file the same one.

#### Scenario: Newest first
- **GIVEN** the archived changes `2026-12-14-add-openspec-panel`, `2026-12-17-show-actual-changes` and `2026-12-15-add-change-list`
- **WHEN** the archived changes show
- **THEN** they show in the order "show-actual-changes", "add-change-list", "add-openspec-panel"

#### Scenario: The same date
- **GIVEN** the archived changes `2026-12-16-refine-changes-view` and `2026-12-16-add-progress-lines`, neither with a timing log
- **WHEN** the archived changes show
- **THEN** "add-progress-lines" comes before "refine-changes-view"

#### Scenario: Archived later the same day
- **GIVEN** the archived changes `2026-12-19-remember-panel-state`, archived at 06:42, and `2026-12-19-show-spent-times`, archived at 13:57
- **WHEN** the archived changes show
- **THEN** "show-spent-times" comes before "remember-panel-state"

#### Scenario: One of the day without a log
- **GIVEN** the archived changes `2026-12-19-add-notes`, with no timing log, and `2026-12-19-show-spent-times`, archived at 13:57
- **WHEN** the archived changes show
- **THEN** "show-spent-times" comes before "add-notes"

#### Scenario: No date
- **GIVEN** the archived changes `old-experiment` and `2026-12-14-add-openspec-panel`
- **WHEN** the archived changes show
- **THEN** "old-experiment" comes last

#### Scenario: A file edited later
- **GIVEN** the archived changes "show-actual-changes" and "add-change-list" are listed in that order
- **WHEN** a file in the folder of "add-change-list" changes and the archived changes are read again
- **THEN** their order stays the same

#### Scenario: A day across the limit
- **GIVEN** 101 archived changes, the two oldest `2026-12-01-a-early`, archived at 09:00, and `2026-12-01-b-late`, archived at 17:00 the same day
- **WHEN** the archived changes show
- **THEN** "b-late" is among the 100 that show and "a-early" is not

### Requirement: An archived change's archive time
Each of the worktree's archived changes whose `timing.jsonl` logs the start of its archive phase SHALL have an archive time: the latest such start in the log. A log with timed events but no archive phase SHALL give the time of its last event instead. A change without a log, or whose log holds no timed event, SHALL have none, and so SHALL every active change. A line of the log that isn't a timed event SHALL be passed over.

#### Scenario: Archived once
- **GIVEN** an archived change whose log holds the start of its archive phase at 13:57 and a later event at 13:58
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 13:57

#### Scenario: Archived twice
- **GIVEN** an archived change whose log holds starts of its archive phase at 10:15 and at 13:57
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 13:57

#### Scenario: No archive phase
- **GIVEN** an archived change whose log holds turns but no archive phase, its last event at 16:40
- **WHEN** the Archived tab is shown
- **THEN** the change's archive time is 16:40

#### Scenario: No log
- **GIVEN** an archived change whose folder holds no `timing.jsonl`, or one with no timed event
- **WHEN** the Archived tab is shown
- **THEN** the change has no archive time

#### Scenario: An active change
- **GIVEN** an active change whose log holds the start of an archive phase
- **WHEN** the Active tab is shown
- **THEN** the change has no archive time

### Requirement: Keeping the Archived tab current
While the worktree's changes show, and the Archived tab is selected or an archived change's page shows, the panel SHALL read the archived ones again whenever it reads the active ones again: every 5 seconds and within a second of becoming visible, keeping the rows in place, and on Refresh. When Orca focuses another worktree, it SHALL read that worktree's at once. Otherwise it SHALL read the archive only to look for an open page's change (see "Reading the archive for an open page's change").

#### Scenario: A change archived while the panel shows
- **GIVEN** the Archived tab lists the worktree's archived changes, and "tidy-up" is among its active ones
- **WHEN** "tidy-up" is archived into the folder `2026-12-18-tidy-up`, the newest date there, and 5 seconds pass
- **THEN** "tidy-up" shows first among the archived changes
- **AND** the Active tab no longer lists it

#### Scenario: Refresh
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** the person presses Refresh
- **THEN** the panel reads the active and the archived changes again
- **AND** the busy indicator stays in the Refresh button's place until both reads finish

#### Scenario: Another tab selected
- **GIVEN** the worktree's changes show, with the Active or the Specs tab selected and no change's page open
- **WHEN** 5 seconds pass
- **THEN** the panel reads the active changes only

#### Scenario: An archived change's page over the Active tab
- **GIVEN** the Active tab is selected, and the page opened from it followed its change into the archive
- **WHEN** a task of that change is checked in its `tasks.md` and 5 seconds pass
- **THEN** the page counts that task as checked
- **AND** once the person goes back, the panel reads the active changes only

#### Scenario: Another worktree focused
- **GIVEN** the archived changes of the worktree "show-actual-changes" show
- **WHEN** Orca focuses the worktree "main"
- **THEN** the archived changes of "show-actual-changes" no longer show
- **AND** once the read of its archive finishes, the archived changes of "main" show

### Requirement: Reading the archive for an open page's change
When a reload doesn't find the change of an active change's open page among the active ones, the panel SHALL then read the archive once, whichever tab is selected, to look for the change (see change-page's "Following a change into the archive"). No reload SHALL start while the panel is hidden or while the sample changes show.

#### Scenario: The change is missing
- **GIVEN** the page of the active change "tidy-up" shows, opened from the Active tab
- **WHEN** a reload finishes without "tidy-up" among the active changes
- **THEN** the panel reads the archive once

#### Scenario: The change is there
- **GIVEN** the page of the active change "tidy-up" shows, opened from the Active tab
- **WHEN** a reload finishes with "tidy-up" among the active changes
- **THEN** the panel reads nothing from the archive

#### Scenario: A hidden panel
- **GIVEN** the page of an active change shows, and the panel is hidden
- **WHEN** the change is archived and 5 seconds pass
- **THEN** the panel reads neither the active changes nor the archive

### Requirement: First read of the archive
When the person selects the Archived tab while the worktree's changes show, or the panel opens on that tab with them, the panel SHALL read the archived changes at once. Until the first read for the focused worktree finishes, a busy indicator labeled "Reading archived changes" SHALL show in place of the tab's content. The archived changes SHALL show without waiting for the read of the active ones.

#### Scenario: Selecting the Archived tab
- **GIVEN** the Active tab shows the worktree's active changes or its empty state, and the archive has not been read yet
- **WHEN** the person presses "Archived"
- **THEN** a busy indicator labeled "Reading archived changes" shows in their place until the read finishes
- **AND** no empty state shows while it reads

#### Scenario: Opening on the Archived tab
- **GIVEN** the person chose the worktree's changes and left the Archived tab selected
- **WHEN** the panel opens, and the read of the archived changes finishes before the read of the active ones
- **THEN** the archived changes show

#### Scenario: Selecting it again
- **GIVEN** the person showed the worktree's archived changes and then selected another tab
- **WHEN** the person presses "Archived"
- **THEN** the archived changes from the last read show at once
- **AND** the panel reads them again

#### Scenario: Nowhere to read from
- **GIVEN** the Active tab's empty state says why there is nothing to read, such as "This worktree has no openspec folder."
- **WHEN** the person presses "Archived"
- **THEN** the Archived tab shows the same empty state
- **AND** no busy indicator shows

### Requirement: Archive read failures
When a read of the archived changes fails, the Archived tab SHALL show a warning titled "Couldn't read archived changes" that gives the reason, above the archived changes from the last read that worked, if any. The warning SHALL go once a read works again. A failed read of the active or of the archived changes SHALL leave the other tab as it is.

#### Scenario: A failed read
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** a read of them fails
- **THEN** a warning titled "Couldn't read archived changes" shows above the list, with the reason
- **AND** the archived changes still show, below the warning
- **AND** the Active tab shows no warning

#### Scenario: A failed first read
- **GIVEN** the Archived tab shows the busy indicator "Reading archived changes"
- **WHEN** that read fails
- **THEN** the warning takes the busy indicator's place

#### Scenario: A read that works again
- **GIVEN** the "Couldn't read archived changes" warning shows
- **WHEN** the next read of the archived changes works
- **THEN** the warning goes

#### Scenario: Active changes that can't be read
- **GIVEN** the Archived tab lists the worktree's archived changes
- **WHEN** a read of the active changes fails
- **THEN** the archived changes still show, with no warning
- **AND** the "Couldn't read changes" warning shows on the Active tab

### Requirement: Archived sample changes
While the sample changes show, the Archived tab SHALL list archived sample changes, in the same form as a worktree's archived changes. Nothing SHALL be read from the worktree for them.

#### Scenario: Showing them
- **GIVEN** the sample changes show, with the Active tab selected
- **WHEN** the person presses "Archived"
- **THEN** archived sample changes show in place of the active ones, each with its archive date
- **AND** the panel reads nothing from the worktree

#### Scenario: Switching to the worktree's changes
- **GIVEN** the archived sample changes show
- **WHEN** the person switches to the worktree's changes
- **THEN** no archived sample change shows

### Requirement: A change's busy time
Each of the worktree's changes, active and archived, whose folder holds a `timing.jsonl` with at least one prompt, the line that starts a turn, SHALL have a busy time: the sum of the working time of its log's lines, as `pnpm run timing` reports it. A line that records its working time, in milliseconds as `ms`, SHALL count that time. Sessions that work at the same time SHALL each count. A line of the log that isn't a timed event SHALL be passed over.

#### Scenario: Two turns
- **GIVEN** a change whose `timing.jsonl` holds a turn whose lines record 12 and 8 minutes, then a turn whose one line records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 25 minutes

#### Scenario: A line's own time, not the clock's
- **GIVEN** a change whose log holds a prompt at 10:00, a task ticked at 10:20 whose line records 12 minutes and a stop at 10:30 whose line records 3 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 15 minutes

#### Scenario: Time on a prompt's line
- **GIVEN** a change whose log holds a turn whose lines record 10 minutes, then a prompt whose line records 2 minutes, the end of a turn that the person interrupted
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 12 minutes

#### Scenario: Overlapping sessions
- **GIVEN** a change whose log holds one session's lines from 10:00 to 10:30, recording 30 minutes, and another's from 10:20 to 10:40, recording 20 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 50 minutes

#### Scenario: A turn under way
- **GIVEN** a change whose log ends with a prompt at 10:00 and a later line of its session that records 9 minutes, with no end of the turn yet
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 9 minutes

#### Scenario: A log without turns
- **GIVEN** a change whose `timing.jsonl` holds an unreadable line and events but no prompt
- **WHEN** the worktree's changes are read
- **THEN** the change has no busy time

#### Scenario: An archived change
- **GIVEN** an archived change whose folder holds a `timing.jsonl` whose lines' working time adds up to 1 hour 13 minutes
- **WHEN** the Archived tab is shown
- **THEN** the change's busy time is 1 hour 13 minutes

### Requirement: A task's busy time
Each task of a change with a busy time SHALL have a busy time of its own once its log records the task ticked done: the working time of the log's lines after the item before it, or after the start of its phase, up to and including the tick's line, as `pnpm run timing` splits it. An item is a task ticked done or, outside the apply and verify phases, an artifact written. A task ticked more than once SHALL add its times up; a task never ticked SHALL have none.

#### Scenario: Tasks ticked in turn
- **GIVEN** a change whose log starts the apply phase, then ticks task 1.1 done on a line that records 4 minutes and task 1.2 done on a line that records 7 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 4 minutes and task 1.2's is 7 minutes
- **AND** task 1.3, never ticked, has no busy time

#### Scenario: Time between turns
- **GIVEN** a change whose log ticks task 1.3 done, ends that turn on a line that records 5 minutes, and in the next turn ticks task 2.1 done on a line that records 4 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 2.1's busy time is 9 minutes: the 5 minutes left of the first turn and 4 of the second

#### Scenario: Ticked in the same edit
- **GIVEN** a change whose log ticks tasks 1.2 and 1.3 done in one edit, on two lines at the same moment of which the first records 6 minutes and the second 0
- **WHEN** the worktree's changes are read
- **THEN** task 1.2's busy time is 6 minutes and task 1.3's is 0

#### Scenario: No log
- **GIVEN** a change with checked tasks and no `timing.jsonl`
- **WHEN** the worktree's changes are read
- **THEN** none of its tasks has a busy time

#### Scenario: A tick's own time, not the clock's
- **GIVEN** a change whose log starts the apply phase at 10:01 and ticks task 1.1 done at 10:05, on a line that records 1 minute
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 1 minute

#### Scenario: Ticks by the clock
- **GIVEN** a change whose log's lines record no working time: one turn from 10:00 to 10:13, in which the apply phase starts at 10:01, task 1.1 is ticked done at 10:05 and task 1.2 at 10:12
- **WHEN** the worktree's changes are read
- **THEN** task 1.1's busy time is 4 minutes and task 1.2's is 7 minutes

#### Scenario: Another session's lines
- **GIVEN** a change whose log ticks task 1.1 done, then holds a line of a second session that records 3 minutes, then ticks task 1.2 done on a line that records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** task 1.2's busy time is 8 minutes

### Requirement: A line that records no working time
A line of a change's `timing.jsonl` that records no working time SHALL count the time since its session's previous line. Of such lines, a prompt and a line before its session's first prompt SHALL count none.

#### Scenario: Two turns by the clock
- **GIVEN** a change whose log's lines record no working time: a prompt at 10:00 and its session's last event at 10:20, then a prompt at 11:00 and that session's last event at 11:05
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 25 minutes

#### Scenario: A turn under way by the clock
- **GIVEN** a change whose log ends with a prompt at 10:00 and a later event of its session at 10:12, neither recording a working time
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 12 minutes

#### Scenario: Lines of both kinds
- **GIVEN** a change whose log holds a prompt at 10:00, an event at 10:10 that records no working time and a stop at 10:30 that records 5 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 15 minutes

#### Scenario: Overlapping sessions by the clock
- **GIVEN** a change whose log's lines record no working time: one session's turn from 10:00 to 10:30 and another's from 10:20 to 10:40
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 50 minutes

#### Scenario: Events before a session's first prompt
- **GIVEN** a change whose log holds two events of a session, at 10:00 and 10:10, that record no working time, then that session's prompt at 10:20 and an event at 10:25
- **WHEN** the worktree's changes are read
- **THEN** the change's busy time is 5 minutes

### Requirement: A change's rough span
A change without a busy time SHALL have a rough span, in whole calendar days, from the `created:` date in its `.openspec.yaml` to its end: for an archived change, the date its folder's name starts with; for an active change with every task checked, or an archived one whose name has no date, the day a file in its folder last changed; for any other change, today. A span that would end before it starts SHALL count as 0 days. A change without a `created:` date SHALL have no time.

#### Scenario: An open change
- **GIVEN** today is 2026-12-19, and an active change with tasks left, no timing log and `created: 2026-12-16`
- **WHEN** the worktree's changes are read
- **THEN** its rough span is 3 days

#### Scenario: An archived change
- **GIVEN** an archived change in the folder `2026-12-17-show-actual-changes`, with no timing log and `created: 2026-12-16`
- **WHEN** the Archived tab is shown
- **THEN** its rough span is 1 day

#### Scenario: A finished change not yet archived
- **GIVEN** an active change with every task checked, no timing log, `created: 2026-12-14`, and a file in its folder last changed on 2026-12-18
- **WHEN** the worktree's changes are read
- **THEN** its rough span is 4 days

#### Scenario: No creation date
- **GIVEN** a change with no timing log whose `.openspec.yaml` has no `created:` line, or that has no `.openspec.yaml`
- **WHEN** the worktree's changes are read
- **THEN** the change has no time

#### Scenario: A log takes precedence
- **GIVEN** a change with `created: 2026-12-10` and a `timing.jsonl` whose turns add up to 13 minutes
- **WHEN** the worktree's changes are read
- **THEN** the change's time is its busy time of 13 minutes, not a span

### Requirement: A change's time breakdown
A change's time breakdown SHALL split its busy time by phase, as `pnpm run timing` does: phases in the order they first start, a phase line's own working time counting to the phase before it, and lines before the first phase in a phase of their own. Each phase SHALL hold its items (see "A task's busy time") in order, then the time after its last item, when it holds items and that time is a second or more.

#### Scenario: Two phases
- **GIVEN** a change whose log starts explore, writes `proposal.md` on a line that records 3 minutes, starts apply, ticks task 1.1 on a line that records 4 minutes and ends the turn on a line that records 1 minute
- **WHEN** its time breakdown is read
- **THEN** it holds explore with 3 minutes, whose one item is `proposal.md`, created, with 3 minutes
- **AND** apply with 5 minutes, whose items are task 1.1 with 4 minutes and 1 minute after it

#### Scenario: A phase started twice
- **GIVEN** a change whose log starts apply, then verify, then apply again
- **WHEN** its time breakdown is read
- **THEN** it holds apply, then verify, and apply's busy time counts both of its spans

#### Scenario: Lines before any phase
- **GIVEN** a change whose log holds a turn that records 2 minutes before its first phase starts
- **WHEN** its time breakdown is read
- **THEN** its first phase is one with no name, with 2 minutes

#### Scenario: Ticked in the same edit
- **GIVEN** a change whose log ticks tasks 1.2 and 1.3 done in one edit
- **WHEN** its time breakdown is read
- **THEN** task 1.3's item is marked as ticked with task 1.2

### Requirement: A change's wall time
A change with a busy time SHALL have a wall time: the time from its log's first timed line to its last.

#### Scenario: One turn
- **GIVEN** a change whose log's first line is at 12:24 and its last at 13:23
- **WHEN** its time breakdown is read
- **THEN** its wall time is 59 minutes

### Requirement: A change's cost
A change's cost, and each phase's and item's, SHALL be the price of the tokens its lines record, by the rates per million tokens for each model and kind of token that `pnpm run timing` uses. A part SHALL have a cost only when every request its lines record can be priced: on a model the rates list, not in fast mode. A line that records no amounts SHALL add no tokens.

#### Scenario: Priced tokens
- **GIVEN** a change whose one line records 1,000,000 output tokens on a model priced at $20 per million output tokens, and nothing else
- **WHEN** its time breakdown is read
- **THEN** its cost, and its phase's, is $20

#### Scenario: A model without rates
- **GIVEN** a change whose verify phase records a request on a model the rates don't list, and whose explore phase records requests on a listed one
- **WHEN** its time breakdown is read
- **THEN** explore has a cost, and verify and the change have none

#### Scenario: Fast mode
- **GIVEN** a change whose one task item records a request in fast mode
- **WHEN** its time breakdown is read
- **THEN** that item has no cost

### Requirement: Reading one change's time
The panel SHALL read a change's time breakdown on its own, from the timing log in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one without a log, SHALL read as no breakdown. The sample changes SHALL give their own breakdowns without reading the worktree.

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a timing log
- **WHEN** its time breakdown is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/timing.jsonl`

#### Scenario: A name outside the changes
- **GIVEN** a request for the time of a change named `../specs`
- **WHEN** it is read
- **THEN** it reads as no breakdown, and no file outside the changes' folders is read

#### Scenario: Sample changes
- **GIVEN** the sample changes show, and the sample change "show-change-time" has a busy time
- **WHEN** its Spent view shows
- **THEN** its time tree shows, and the worktree isn't read

### Requirement: Costs read with the changes
Each of the worktree's changes, active and archived, SHALL be read with its cost: the price of every request its `timing.jsonl` records, as "A change's cost" prices them, and none when the log records no request or one that can't be priced. Each task ticked done SHALL be read with its own cost: the price of the requests its item's lines record, split as its busy time is (see "A task's busy time"), and none when they record none or one can't be priced.

#### Scenario: A change and its tasks
- **GIVEN** a change whose log ticks task 1.1 done on a line that records requests priced at $0.40 and task 1.2 on a line that records requests priced at $1.10, all on a listed model
- **WHEN** the worktree's changes are read
- **THEN** the change's cost is $1.50, task 1.1's $0.40 and task 1.2's $1.10
- **AND** task 1.3, never ticked, has no cost

#### Scenario: A request that can't be priced
- **GIVEN** a change whose log records a request in fast mode on the line that ticks task 2.1, and priced requests elsewhere
- **WHEN** the worktree's changes are read
- **THEN** neither the change nor task 2.1 has a cost
- **AND** the other ticked tasks have theirs

#### Scenario: A log without amounts
- **GIVEN** a change whose log's lines record no requests
- **WHEN** the worktree's changes are read
- **THEN** it has a busy time and no cost

#### Scenario: An archived change
- **GIVEN** an archived change whose log records priced requests adding up to $12.35
- **WHEN** the Archived tab is shown
- **THEN** the change's cost is $12.35

#### Scenario: Sample changes
- **GIVEN** the sample changes show
- **WHEN** their rows show costs
- **THEN** the sample changes with times show costs too, without reading the worktree

### Requirement: A phase's wall time
Each phase of a change's time breakdown SHALL have a wall time: the time from the line that starts it to the line that starts the next phase, or to the log's last line. A phase that starts more than once SHALL add those times up, and lines before the first phase SHALL count to a phase of their own, so the phases' wall times add up to the change's.

#### Scenario: Two phases
- **GIVEN** a change whose log's first line starts explore at 10:00, then starts apply at 10:43 and ends at 11:20
- **WHEN** its time breakdown is read
- **THEN** explore's wall time is 43 minutes and apply's 37 minutes

#### Scenario: A phase started twice
- **GIVEN** a change whose log starts apply at 10:00, verify at 10:06 and apply again at 10:09, and ends at 10:15
- **WHEN** its time breakdown is read
- **THEN** apply's wall time is 12 minutes and verify's 3 minutes

### Requirement: A change's goal
A change's goal SHALL be the text of `goal:` in its `.openspec.yaml`, for active and archived changes alike, read in every form in which `openspec new change --goal` writes it: plain, quoted, or over several lines. Lines and runs of spaces in it SHALL read as one space. A change whose `goal:` is missing or blank SHALL have no goal, and the panel SHALL show no other text for it.

#### Scenario: A plain goal
- **GIVEN** a change whose `.openspec.yaml` reads `goal: Read changes in the worker # short`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is "Read changes in the worker"

#### Scenario: A quoted goal
- **GIVEN** a change whose `.openspec.yaml` reads `goal: "Fix issue #12: keep the \"open\" page"`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is `Fix issue #12: keep the "open" page`, without the quotes around it

#### Scenario: A long goal over several lines
- **GIVEN** a change made with `openspec new change --goal` and a sentence of 160 characters, which the CLI wrote on three lines, the last two indented
- **WHEN** the worktree's changes show
- **THEN** the change's goal is that whole sentence, with one space where each line ended

#### Scenario: A long link in a goal
- **GIVEN** a change made with a goal that holds a ` #` and a link longer than a line, which the CLI wrote in double quotes and folded within the link, with a `\` at the line's end
- **WHEN** the worktree's changes show
- **THEN** the link in the goal is whole, without the `\` and without a space where the line ended

#### Scenario: A goal with line breaks
- **GIVEN** a change made with a goal of two lines, which the CLI wrote as a block after `goal: |-`
- **WHEN** the worktree's changes show
- **THEN** the change's goal is both lines with a space between them, and no `|-`

#### Scenario: No goal
- **GIVEN** a change whose `.openspec.yaml` has no `goal:`, another whose `goal:` is `" "`, and a third without an `.openspec.yaml`, each with a `proposal.md`
- **WHEN** the worktree's changes show
- **THEN** none of the three has a goal, and no text from their proposals shows in its place

#### Scenario: A goal written while the panel shows
- **GIVEN** the panel shows a change without a goal
- **WHEN** an agent adds `goal:` to the change's `.openspec.yaml`
- **THEN** within a few seconds the panel shows the goal, without a press on Refresh

#### Scenario: Sample changes
- **WHEN** the sample changes show, active or archived
- **THEN** some of the tab's changes have a goal and some have none, so both looks show

### Requirement: Length of a goal
The panel SHALL show a goal of up to 300 characters whole, and a longer one cut to 300, the last of them an ellipsis, wherever it shows. A goal of any length SHALL not keep the panel from updating.

#### Scenario: A brief as the goal
- **GIVEN** a change made with `openspec new change --goal` and a text of 20,000 characters
- **WHEN** the change's details show in the list, or its page opens
- **THEN** the goal shows its first 299 characters or, where a space comes last, one fewer, and "…"
- **AND** the panel goes on updating

### Requirement: Reading one change's proposal
The panel SHALL read a change's proposal on its own, from the `proposal.md` in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one whose `proposal.md` is missing or a symbolic link, SHALL read as having no proposal. An answer for a worktree other than the one the panel follows SHALL change nothing that shows (see "Answers for another worktree").

#### Scenario: An active change
- **GIVEN** the active change "add-data-worker" with a `proposal.md`
- **WHEN** its proposal is read
- **THEN** it comes from `openspec/changes/add-data-worker/proposal.md`

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a `proposal.md`
- **WHEN** its proposal is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/proposal.md`

#### Scenario: A name outside the changes
- **GIVEN** a request for the proposal of a change named `../specs`, and another for one named `archive`
- **WHEN** each is read or opened
- **THEN** it reads as having no proposal, and no file outside the changes' folders is read or opened

#### Scenario: A linked proposal
- **GIVEN** a change whose `proposal.md` is a symbolic link to a file elsewhere
- **WHEN** its proposal is read
- **THEN** it reads as having no proposal

#### Scenario: Another worktree focused
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", whose Proposal view shows in "main"
- **WHEN** Orca focuses "show-actual-changes", where the person left the same view open
- **THEN** the proposal of "main" no longer shows, and that of "show-actual-changes" does once it is read

### Requirement: Length of a proposal
The panel SHALL show a proposal of up to 65,536 characters. For a longer one it SHALL show "The proposal is too long to show here.", muted, in its place, and the button that opens its file (see change-page's "Opening a proposal's file"). A proposal of any length SHALL not keep the panel from updating.

#### Scenario: A brief pasted into the proposal
- **GIVEN** a change whose `proposal.md` holds 200,000 characters
- **WHEN** its Proposal view shows
- **THEN** "The proposal is too long to show here." shows under the Artifacts row, whose button opens the file
- **AND** the panel goes on updating

#### Scenario: Many links to one long address
- **GIVEN** a proposal of 20,000 characters whose 900 links name one address of 200 characters
- **WHEN** its Proposal view shows
- **THEN** all of its text shows, as Orca draws Markdown

### Requirement: Sample changes' proposals
Every sample change whose proposal is done, active or archived, SHALL have a proposal of its own, which shows without reading the worktree.

#### Scenario: A sample change's proposal
- **GIVEN** the sample changes show
- **WHEN** the person shows the Proposal view of "add-data-worker"
- **THEN** its proposal shows at once, with its sections and its capabilities
- **AND** the panel reads nothing from the worktree

#### Scenario: Both looks
- **WHEN** the person looks through the sample changes' proposals
- **THEN** one of them names a new and a modified capability and a breaking change, and one holds a table, so each way a proposal's parts draw shows

### Requirement: Reading one change's design
The panel SHALL read a change's design on its own, from the `design.md` in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one whose `design.md` is missing or a symbolic link, SHALL read as having no design. An answer for a worktree other than the one the panel follows SHALL change nothing that shows (see "Answers for another worktree").

#### Scenario: An active change
- **GIVEN** the active change "add-data-worker" with a `design.md`
- **WHEN** its design is read
- **THEN** it comes from `openspec/changes/add-data-worker/design.md`

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a `design.md`
- **WHEN** its design is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/design.md`

#### Scenario: A name outside the changes
- **GIVEN** a request for the design of a change named `../specs`, and another for one named `archive`
- **WHEN** each is read or opened
- **THEN** it reads as having no design, and no file outside the changes' folders is read or opened

#### Scenario: A linked design
- **GIVEN** a change whose `design.md` is a symbolic link to a file elsewhere
- **WHEN** its design is read
- **THEN** it reads as having no design

#### Scenario: Another worktree focused
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", whose Design view shows in "main"
- **WHEN** Orca focuses "show-actual-changes", where the person left the same view open
- **THEN** the design of "main" no longer shows, and that of "show-actual-changes" does once it is read

### Requirement: Files of a change that the panel can ask for
Of a change's files, the panel SHALL be able to have only its `proposal.md` and its `design.md` read as text or opened in an editor. A request for any other file SHALL be refused, and nothing read or opened.

#### Scenario: Another file of the change
- **GIVEN** the change "add-data-worker" with a `tasks.md`
- **WHEN** a request asks for its `tasks` or its `../../config.yaml` in place of its proposal or design
- **THEN** the request fails, and no file is read or opened

### Requirement: Length of a design
The panel SHALL show a design of up to 65,536 characters. For a longer one it SHALL show "The design is too long to show here.", muted, in its place, and the button that opens its file (see change-page's "Opening a design's file"). A design of any length SHALL not keep the panel from updating.

#### Scenario: A log pasted into the design
- **GIVEN** a change whose `design.md` holds 200,000 characters
- **WHEN** its Design view shows
- **THEN** "The design is too long to show here." shows under the Artifacts row, whose button opens the file
- **AND** the panel goes on updating

### Requirement: Sample changes' designs
Every sample change whose design is done, active or archived, SHALL have a design of its own, which shows without reading the worktree.

#### Scenario: A sample change's design
- **GIVEN** the sample changes show
- **WHEN** the person shows the Design view of a sample change whose design is done
- **THEN** its design shows at once, with its sections and its decisions
- **AND** the panel reads nothing from the worktree

#### Scenario: A sample change without a design
- **GIVEN** the sample changes show, one whose design isn't written yet
- **WHEN** the person shows its Design view
- **THEN** "No design yet." shows

#### Scenario: Every look
- **WHEN** the person looks through the sample changes' designs
- **THEN** they hold a decision whose title takes two lines, alternatives in italics, a numbered list, a code block and a table, so each way a design's parts draw shows

### Requirement: A workspace's note
A workspace's note SHALL be the first paragraph of its Notes field in Orca: the text up to the first blank line, without blank lines before it. It SHALL show as it is written, with any signs of Markdown. Its line breaks and runs of spaces SHALL read as one space. A field that is empty or holds only blank lines SHALL give no note.

#### Scenario: One line
- **GIVEN** the Notes field reads "Payment retries"
- **WHEN** the panel shows the workspace
- **THEN** its note is "Payment retries"

#### Scenario: Several paragraphs
- **GIVEN** the Notes field holds a paragraph of two lines, "Retry failed payments" and "with a growing delay", a blank line, and "Use the mock bank."
- **WHEN** the panel shows the workspace
- **THEN** its note is "Retry failed payments with a growing delay"

#### Scenario: Markdown as it is written
- **GIVEN** the Notes field reads "Retry **failed** payments, see [the issue](https://example.com/12)"
- **WHEN** the panel shows the workspace
- **THEN** its note is that text, with its asterisks, brackets and address

#### Scenario: A heading first
- **GIVEN** the Notes field holds "# Payment bug", a blank line, and "Retry failed payments."
- **WHEN** the panel shows the workspace
- **THEN** its note is "# Payment bug"

#### Scenario: A list first
- **GIVEN** the Notes field holds the lines "- [ ] Retry failed payments" and "- [ ] Log each retry"
- **WHEN** the panel shows the workspace
- **THEN** its note is "- [ ] Retry failed payments - [ ] Log each retry"

#### Scenario: Nothing to show
- **GIVEN** the Notes field is empty, or holds only blank lines
- **WHEN** the panel shows the workspace
- **THEN** the workspace has no note

### Requirement: Length of a note
The panel SHALL show a note of up to 300 characters whole, and a longer one cut to 300, the last of them an ellipsis. A Notes field of any length SHALL not keep the panel from updating.

#### Scenario: A long first paragraph
- **GIVEN** the first paragraph of the Notes field has 20,000 characters
- **WHEN** the panel shows the workspace
- **THEN** its note is the first 299 characters or, where a space comes last, one fewer, and "…"
- **AND** the panel goes on updating

### Requirement: Keeping a note current
While the worktree's changes show and the tabs with them, the panel SHALL read the focused workspace's note when it opens, within a second of becoming visible or of a change's page closing, on Refresh, and every 5 seconds after that, showing no busy indicator for it but Refresh's own, which SHALL wait for it for 2 seconds at most. It SHALL not read it while the panel is hidden, while the sample changes show, or while no tabs show.

#### Scenario: A note edited while the panel shows
- **GIVEN** the Active tab shows a workspace with the note "Payment retries"
- **WHEN** the person changes the Notes field to "Payment retries, done" and 5 seconds pass
- **THEN** the header shows "Payment retries, done"
- **AND** neither the Refresh button nor the list was replaced by a busy indicator meanwhile

#### Scenario: A note cleared
- **GIVEN** the Active tab shows a workspace with a note
- **WHEN** the person empties the Notes field and 5 seconds pass
- **THEN** the note is gone, and the facts show right under the workspace's name

#### Scenario: Refresh
- **GIVEN** the person changed the Notes field a second ago, and Orca gives the note at once
- **WHEN** they press Refresh
- **THEN** the header shows the new note once the reload finishes

#### Scenario: Refresh while Orca is slow
- **GIVEN** Orca takes 5 seconds to give the note, and the changes are read at once
- **WHEN** the person presses Refresh
- **THEN** the Refresh button is back 2 seconds later
- **AND** the new note shows once Orca has given it

#### Scenario: A hidden panel
- **GIVEN** the panel is hidden
- **WHEN** 5 seconds pass
- **THEN** the panel doesn't read the note

#### Scenario: Shown soon after it opened hidden
- **GIVEN** the panel opened hidden
- **WHEN** it shows for the first time, however soon
- **THEN** the note shows within a second or as soon as Orca gives it

#### Scenario: Back from a change's page
- **GIVEN** a change's page shows, and the Notes field changed since it opened
- **WHEN** the person goes back to the tabs
- **THEN** the note last read shows at once, and the new one within a second or as soon as Orca gives it

### Requirement: Another workspace's note
The panel SHALL show only the note of the workspace whose name it shows. When Orca focuses another workspace, the note of the one before SHALL go with its name, and an answer that comes late, or for a workspace other than the one the panel follows, SHALL change nothing it shows.

#### Scenario: Another workspace focused
- **GIVEN** the header shows "OSLB-6" with the note "Payment retries"
- **WHEN** Orca focuses the workspace "main", which has no note
- **THEN** the header shows "main" with its facts, and "Payment retries" at no time under it

#### Scenario: A late answer
- **GIVEN** a read of the note of "OSLB-6" is running
- **WHEN** Orca focuses "main" and the read finishes after that
- **THEN** the note of "OSLB-6" doesn't show under "main"

#### Scenario: Another branch in the same workspace
- **GIVEN** the header shows "OSLB-6" with the note "Payment retries"
- **WHEN** the person switches that workspace to another branch, or renames it
- **THEN** "Payment retries" stays under its name, also where the next read of it fails

### Requirement: A note that can't be read
When a read of a workspace's note fails, the panel SHALL keep the note it last read of that workspace, or show none where it has read none. It SHALL show no warning, and nothing else that it shows SHALL wait for the note or change. It SHALL ask for no note of a workspace on another machine.

#### Scenario: No way to read it
- **GIVEN** Orca's own command can't be found, or knows no notes
- **WHEN** the Active tab shows
- **THEN** the workspace's name, its facts and its changes show as for a workspace without a note, with no warning

#### Scenario: One failed read
- **GIVEN** the header shows the note "Payment retries"
- **WHEN** the next read of it fails
- **THEN** "Payment retries" still shows

#### Scenario: A slow read
- **GIVEN** Orca takes several seconds to give the note
- **WHEN** the panel opens
- **THEN** the changes show as soon as they are read, and the note comes under the name once it is there

#### Scenario: A workspace on another machine
- **GIVEN** Orca focuses a workspace on another machine, such as one reached over SSH
- **WHEN** the Active tab shows
- **THEN** its name shows without a note
