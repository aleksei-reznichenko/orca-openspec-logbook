## RENAMED Requirements

- FROM: `### Requirement: Time view`
- TO: `### Requirement: Spent view`

- FROM: `### Requirement: Time measure`
- TO: `### Requirement: Spent measure`

- FROM: `### Requirement: Time amounts`
- TO: `### Requirement: Spent amounts`

- FROM: `### Requirement: Time items`
- TO: `### Requirement: Spent items`

- FROM: `### Requirement: Remembered time measure`
- TO: `### Requirement: Remembered Spent measure`

## ADDED Requirements

### Requirement: Spent entry
A change's "Spent" entry SHALL show the change's Spent view (see "Spent view") under its strip. It SHALL be enabled only for a change with a timing log, and disabled for one whose time is only a rough span, or that has no time at all.

#### Scenario: A change with a timing log
- **GIVEN** a change with 13 minutes of busy time from its timing log
- **WHEN** the person shows its details
- **THEN** its strip shows an enabled "Spent" entry after "Artifacts"
- **AND** no zap button shows

#### Scenario: Showing the time
- **GIVEN** a change with a timing log, whose details show its task groups
- **WHEN** the person presses "Spent"
- **THEN** its time tree shows under the strip, starting with its measure row, in place of the groups
- **AND** Spent is the current entry, and the names of Tasks and Artifacts are muted

#### Scenario: Back to Tasks from the time
- **GIVEN** a change whose details show its Spent view
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, and Tasks is the current entry

#### Scenario: A rough span only
- **GIVEN** a change without a timing log, created 3 days ago
- **WHEN** the person shows its details
- **THEN** its "Spent" entry is disabled

#### Scenario: No time at all
- **GIVEN** a change with neither a timing log nor a creation date
- **WHEN** the person shows its details
- **THEN** its "Spent" entry is disabled

### Requirement: Artifacts row
While a change shows its Artifacts view, a row of entries SHALL show right under its strip, drawn as the strip's entries are: one for each of the change's artifacts other than tasks, in their order, named after it. The entries of blocked and skipped artifacts SHALL be disabled. The current entry SHALL be the artifact last chosen in the row for that change while it is enabled, otherwise the first enabled one, and its view SHALL show under the row.

#### Scenario: The row on a spec-driven change
- **GIVEN** a change whose proposal, specs and design are done, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** a row shows "Proposal", "Specs" and "Design" in that order, under the strip
- **AND** Proposal is its current entry, and "Proposal will show here." shows under the row, muted

#### Scenario: Blocked and skipped artifacts in the row
- **GIVEN** a change that skips specs and whose design is blocked, showing its Artifacts row
- **WHEN** the person presses its "Specs" or "Design" entry
- **THEN** both entries are disabled, and "Proposal will show here." still shows, with Proposal current

#### Scenario: The last choice comes back
- **GIVEN** the person chose Design in a change's Artifacts row, then pressed "Tasks"
- **WHEN** the person presses "Artifacts" again
- **THEN** Design is the row's current entry and "Design will show here." shows under it

#### Scenario: A choice disabled since
- **GIVEN** the person chose Specs in a change's Artifacts row, and the change is then marked to skip specs
- **WHEN** the change is read again
- **THEN** its Artifacts row shows Proposal as the current entry, and "Proposal will show here." under it

#### Scenario: A narrow row
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** a change shows its Artifacts row
- **THEN** its three entries stay on one row
- **AND** "Proposal", the longest name, ends in an ellipsis before the others are shortened

## MODIFIED Requirements

### Requirement: Artifact strip
A change's details SHALL show three pressable entries on one row: "Tasks", "Artifacts" and "Spent". Each entry SHALL be as wide as its name needs, plus an equal share of the room left; when the names don't all fit, the longer ones SHALL be shortened first, with an ellipsis. The view's entry SHALL show as the current one, its name in full color and the others' muted. Tasks SHALL be disabled while its artifact is blocked or skipped, and Artifacts while every artifact under it is.

#### Scenario: Artifacts in progress
- **GIVEN** a change with a timing log, whose proposal, specs and design are done and whose tasks artifact is ready, and whose view nobody chose
- **WHEN** the person shows its details
- **THEN** its artifact strip shows "Tasks", "Artifacts" and "Spent" in that order, on one row
- **AND** the Tasks entry shows as the current one
- **AND** no entry is disabled

#### Scenario: Blocked and skipped artifacts
- **GIVEN** a change that skips specs and whose tasks artifact is blocked
- **WHEN** the person shows its details
- **THEN** the Tasks entry is disabled
- **AND** the Artifacts entry is not, as its proposal is done
- **AND** the Tasks entry still shows as the current one

#### Scenario: A narrow panel
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** the person shows a change's details
- **THEN** the three entries stay on one row
- **AND** "Artifacts", the longest name, ends in an ellipsis before the others are shortened

#### Scenario: Every planning artifact blocked
- **GIVEN** a change on another schema, whose artifacts other than tasks are all blocked
- **WHEN** the person shows its details
- **THEN** its Artifacts entry is disabled

#### Scenario: Tasks as the only artifact
- **GIVEN** a change with a timing log, whose only artifact is tasks
- **WHEN** the person shows its details
- **THEN** its strip shows "Tasks" and "Spent", and no Artifacts entry

### Requirement: Change views
Pressing an enabled entry of a change's artifact strip SHALL show that entry's view under the strip, in place of the one that showed, and mark the entry as the current one. Tasks SHALL show the change's task groups and tasks, or "No tasks yet."; Artifacts SHALL show its row (see "Artifacts row") and the current artifact's view; Spent SHALL show the change's time tree (see "Spent view"). Proposal, Specs and Design SHALL each show one muted line, such as "Design will show here."

#### Scenario: Choosing Design
- **GIVEN** a change whose details show its task groups
- **WHEN** the person presses "Artifacts", then "Design" in its Artifacts row
- **THEN** the groups disappear and "Design will show here." shows under the row, muted
- **AND** Artifacts is the strip's current entry and Design the row's, and the Tasks entry's name is muted

#### Scenario: Choosing Proposal
- **GIVEN** a change whose details show its task groups, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row and "Proposal will show here." show under the strip, muted, in place of the groups

#### Scenario: Back to Tasks
- **GIVEN** a change whose details show its Design view, with its second group open
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, with the second group still open
- **AND** its Artifacts row no longer shows

#### Scenario: One change's view
- **GIVEN** two changes show their details, both on Tasks
- **WHEN** the person presses "Artifacts" in the first change's strip, then "Specs" in its row
- **THEN** the first change shows "Specs will show here."
- **AND** the second change still shows its task groups, and no Artifacts row

#### Scenario: A disabled entry
- **GIVEN** a change without a timing log, showing its task groups
- **WHEN** the person presses its disabled "Spent" entry
- **THEN** its task groups still show, and Tasks stays the current entry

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
- **WHEN** the person presses "Artifacts" in its artifact strip
- **THEN** its strip shows no groups button
- **AND** its entries keep their places

### Requirement: Remembered view
The view the person chose for a change, and the artifact chosen in its Artifacts row, SHALL show again when its details show again, when the panel is hidden and shown again, and after Orca restarts. They SHALL be kept separately for the sample changes and each worktree, and forgotten with the change's other choices. A change with no chosen view, or whose chosen entry is now disabled, SHALL show Tasks. A view saved as Proposal, Specs or Design SHALL show as Artifacts with that artifact chosen.

#### Scenario: Hidden and shown again
- **GIVEN** the person chose Design in a change's Artifacts row
- **WHEN** the panel is hidden and shown again
- **THEN** that change's details show its Artifacts row, Design current, and "Design will show here."

#### Scenario: Details hidden and shown
- **GIVEN** the person chose Specs in a change's Artifacts row, then hid its details
- **WHEN** the person shows its details again
- **THEN** they show "Specs will show here."

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person chose Design for it in "main"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** "add-data-worker" shows Tasks there
- **AND** when Orca focuses "main" again, it shows Design

#### Scenario: An entry disabled since
- **GIVEN** the person showed a change's Spent view, and its timing log is then removed
- **WHEN** the change is read again
- **THEN** its details show Tasks, and Tasks is the current entry

#### Scenario: A change removed and added again
- **GIVEN** the person chose Design for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** it shows Tasks

#### Scenario: A view saved before the Artifacts entry
- **GIVEN** the panel saved Design as a change's view, from a strip that showed Design as an entry of its own
- **WHEN** the panel shows that change's details
- **THEN** Artifacts is the current entry, and its row shows Design current and "Design will show here."

### Requirement: Reading a change's time
A change's time breakdown SHALL be read only while its Spent view shows: when it first shows, and again when a read finds the change's busy time changed. Until the first answer, the view SHALL show "Reading the time…", muted, under its strip. A read that fails SHALL show "Couldn't read the time: <reason>", muted, in its place, or keep the rows of an earlier answer.

#### Scenario: Showing the view
- **GIVEN** a change with a timing log, whose Spent view never showed
- **WHEN** the person presses its "Spent" entry
- **THEN** "Reading the time…" shows under its strip until its time tree replaces it

#### Scenario: Work goes on
- **GIVEN** a change's Spent view shows, and an agent finishes a turn on the change
- **WHEN** the next read of the changes finds its busy time grown
- **THEN** its time tree is read again and shows the new amounts

#### Scenario: Nothing new
- **GIVEN** a change's Spent view shows, and nothing is written to its log
- **WHEN** further reads of the changes finish
- **THEN** its time breakdown isn't read again

#### Scenario: A failed read
- **GIVEN** a change's Spent view, whose log the person's account may not read
- **WHEN** its time is read
- **THEN** the view shows "Couldn't read the time:" and the reason, muted

#### Scenario: A hidden view
- **GIVEN** a change's Spent view showed, then the person chose Tasks
- **WHEN** its busy time grows
- **THEN** its time breakdown isn't read

### Requirement: Spent view
A change's Spent view SHALL show, under its artifact strip, a measure row (see "Spent measure"), then a row for each phase of the change's time breakdown (see panel-data's "A change's time breakdown"), in its order. An open phase SHALL list its items under its row. The rows SHALL be drawn as the task groups and tasks are: a phase like a group, with a chevron and a guide while open, and an item like a task, its mark where its phase's name starts.

#### Scenario: Phases in order
- **GIVEN** a change whose log started explore, then apply, then verify
- **WHEN** the person shows its Spent view
- **THEN** the measure row shows first, then rows for "Explore", "Apply" and "Verify", in that order

#### Scenario: An open phase
- **GIVEN** a change whose apply phase holds tasks 1.1 and 1.2, and whose apply phase is open
- **WHEN** its Spent view shows
- **THEN** rows for tasks 1.1 and 1.2 show under the "Apply" row
- **AND** a guide runs under the phase's chevron to the end of task 1.2's row
- **AND** each task's mark starts where "Apply" starts

#### Scenario: Lines before the first phase
- **GIVEN** a change whose log holds lines before its first phase started
- **WHEN** its Spent view shows
- **THEN** a phase row "Before a phase" shows first

### Requirement: Spent measure
The measure row SHALL show two entries, as the artifact strip draws its entries: "Busy" with the change's busy time, and "Cost" with its cost, then the change's wall time, muted, as "59m wall", at the row's right end. Pressing an enabled entry SHALL make it the current one and every amount and bar of every Spent view (see "Spent amounts") show that measure. Busy SHALL be the measure until the person chooses Cost.

#### Scenario: The measure row
- **GIVEN** a change with 32 minutes of busy time, a cost of $17.27 and 59 minutes between its log's first and last lines
- **WHEN** the person shows its Spent view
- **THEN** the measure row shows "Busy 32m" as the current entry, then "Cost ~$17.27", then "59m wall", muted

#### Scenario: Choosing Cost
- **GIVEN** a Spent view showing busy times
- **WHEN** the person presses "Cost ~$17.27"
- **THEN** Cost becomes the current entry and every row shows its cost

#### Scenario: Two changes' Time views
- **GIVEN** two changes show their Spent views, both on Busy
- **WHEN** the person presses Cost in the first one's measure row
- **THEN** both show their costs

### Requirement: Spent amounts
Each phase and item row SHALL end with its amount in the current measure, muted: a busy time as "Change time" writes one, or a cost as "~$" and two decimals. After it SHALL come a line in the task counts' column, filled to the row's share of the change's total in that measure; a share above 0 SHALL fill some of it and one under the whole SHALL not fill it all. Its accessible name SHALL read "<share>% of the busy time" or "<share>% of the cost".

#### Scenario: Busy times
- **GIVEN** a change with 32 minutes of busy time, whose apply phase took 24 minutes and whose task 1.1 took 1 minute 54 seconds
- **WHEN** its Spent view shows busy times, with apply open
- **THEN** the "Apply" row ends with "24m" and a line filled to 75%
- **AND** task 1.1's row ends with "1m 54s" and a line filled to 6%

#### Scenario: Costs
- **GIVEN** a change costing $17.27, whose apply phase cost $13.36
- **WHEN** its Spent view shows costs
- **THEN** the "Apply" row ends with "~$13.36" and a line filled to 77%, named "77% of the cost"

#### Scenario: A tiny share
- **GIVEN** a change of 2 hours whose archive phase took 4 seconds
- **WHEN** its Spent view shows busy times
- **THEN** the "Archive" row's line is filled, if only a little

#### Scenario: Lines in one column
- **GIVEN** a change's Spent view, with a phase open
- **WHEN** it shows
- **THEN** every row's line ends at the right edge, in the column where the task groups' count lines end

### Requirement: Spent items
An item that ticks a task SHALL show the done mark, the task's number, muted, and its text's first line as a task row does. An item that writes an artifact SHALL show a muted mark of its own, its file and, muted, "created" or "edited". A phase with time left after its last item SHALL end with "After the last of these", muted, without a mark. A task ticked in the same edit as the one before it SHALL show "with <number>", muted, in place of its amount and line.

#### Scenario: A task item
- **GIVEN** an apply phase whose item ticks task 2.1, "Add the Spent view's rows", done
- **WHEN** the phase is open
- **THEN** its row shows a filled dot in the success color, "2.1", muted, and "Add the Spent view's rows"

#### Scenario: An artifact item
- **GIVEN** an explore phase whose first item created `proposal.md`
- **WHEN** the phase is open
- **THEN** its first row shows the artifact mark, "proposal.md" and "created", muted

#### Scenario: Time after the last item
- **GIVEN** an apply phase with 1 minute 11 seconds of busy time after its last task was ticked
- **WHEN** the phase is open
- **THEN** its last row reads "After the last of these", muted, and ends with "1m 11s"

#### Scenario: Ticked in the same edit
- **GIVEN** an apply phase whose tasks 1.2 and 1.3 were ticked in one edit
- **WHEN** the phase is open
- **THEN** task 1.2's row ends with its amount and line
- **AND** task 1.3's row ends with "with 1.2", muted, and no line

### Requirement: Remembered Spent measure
The measure SHALL be remembered when the panel is hidden and shown again, and after Orca restarts, separately for the sample changes and for each worktree. A change's page and the list SHALL share it.

#### Scenario: Hidden and shown again
- **GIVEN** the person chose Cost
- **WHEN** the panel is hidden and shown again
- **THEN** every Spent view shows costs

#### Scenario: Two worktrees
- **GIVEN** the person chose Cost in worktree "main"
- **WHEN** Orca focuses worktree "show-actual-changes", where the person never chose a measure
- **THEN** its Spent views show busy times
- **AND** when Orca focuses "main" again, they show costs

### Requirement: Narrow measure row
When the measure row can't hold its entries and the wall time, the wall time SHALL be shortened first, with an ellipsis, so the entries keep their amounts.

#### Scenario: A narrow row
- **GIVEN** a change with 1 hour 4 minutes of wall time, its Spent view showing in a narrow panel
- **WHEN** the measure row can't hold both entries and "1h 04m wall"
- **THEN** the wall time is shortened with an ellipsis, and the entries keep "Busy 36m" and "Cost ~$16.83" whole

### Requirement: Opening and closing phases
Each phase row SHALL start with a button that opens a collapsed phase and collapses an open one, named "Expand <phase>" or "Collapse <phase>". When a change's Spent view first shows, its latest phase SHALL be open and the others collapsed. A phase the person opened or collapsed SHALL stay so across reads, when the panel is hidden and shown again and after Orca restarts; the others SHALL follow the latest phase.

#### Scenario: The latest phase
- **GIVEN** a change in its apply phase, after explore
- **WHEN** the person shows its Spent view for the first time
- **THEN** "Apply" is open and "Explore" collapsed

#### Scenario: A new phase starts
- **GIVEN** a change whose Spent view shows apply open, a phase the person never pressed
- **WHEN** a read finds the verify phase started
- **THEN** "Verify" is open and "Apply" collapsed

#### Scenario: A phase the person opened
- **GIVEN** the person opened a change's explore phase
- **WHEN** the panel is hidden and shown again
- **THEN** "Explore" is still open

### Requirement: Remembered phase choices
The phases the person opened or collapsed SHALL be kept separately for the sample changes and each worktree, shared by a change's row and its page, and forgotten with the change's other choices when a read no longer finds it (see "Forgetting the choices about changes gone").

#### Scenario: On the page
- **GIVEN** the person collapsed the apply phase of "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Spent view
- **THEN** "Apply" is collapsed there too

#### Scenario: A change removed and added again
- **GIVEN** the person opened the explore phase of "add-data-worker", which is not its latest
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its latest phase is open and "Explore" collapsed

### Requirement: Unpriced time
A row whose requests can't all be priced SHALL show no amount and no line while Cost shows. The measure row's Cost entry SHALL show the change's cost only when all its requests can be priced, else "Cost" alone; and it SHALL be disabled when none can be. While it is disabled, the change's Spent view SHALL show Busy, whatever was chosen, without forgetting the choice.

#### Scenario: A fast-mode request
- **GIVEN** a change whose verify phase holds a request in fast mode, and whose other phases can be priced
- **WHEN** its Spent view shows costs
- **THEN** the "Verify" row ends with nothing, and the other phases' rows with their costs
- **AND** the Cost entry reads "Cost"

#### Scenario: Nothing priced
- **GIVEN** costs were chosen, and a change whose every request was made on a model the rates don't list
- **WHEN** its Spent view shows
- **THEN** its Cost entry is disabled and its rows show busy times
- **AND** another change's Spent view still shows costs

## REMOVED Requirements

### Requirement: Time button
**Reason**: The strip's "Spent" entry shows the Spent view now (see "Spent entry"), so the zap button at the strip's end goes.
**Migration**: Press "Spent" where the zap button was pressed. It is enabled and disabled exactly as the zap button was; Tasks leaves the Spent view, as a second press of the zap button did.
