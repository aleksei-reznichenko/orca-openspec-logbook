# Spec Delta

## ADDED Requirements

### Requirement: Proposal view
A change's Proposal view SHALL show, under its Artifacts row, a row for each `##` section of the change's proposal, named as the file names it, in the file's order. An open section SHALL show its text under its row. The rows SHALL be drawn as the task groups are: a chevron, a guide while open, the divider that ends an open group, and what is under the row starting where its name starts. Text before the first section, other than the file's title, SHALL show above the rows.

#### Scenario: A spec-driven proposal
- **GIVEN** a change whose `proposal.md` has the title "# Proposal" and the sections "## Why", "## What Changes", "## Capabilities" and "## Impact"
- **WHEN** its Proposal view shows for the first time
- **THEN** rows for "Why", "What Changes", "Capabilities" and "Impact" show in that order, each open, with its text under it
- **AND** "Proposal", the file's title, shows nowhere under the Artifacts row

#### Scenario: A section the schema doesn't name
- **GIVEN** a proposal with a section "## Rollout" after its "## Impact"
- **WHEN** its Proposal view shows
- **THEN** a row "Rollout" shows after "Impact", with its text under it

#### Scenario: A proposal without sections
- **GIVEN** a `proposal.md` that holds two paragraphs and no `##` heading
- **WHEN** its Proposal view shows
- **THEN** both paragraphs show under the Artifacts row, and no section's row

#### Scenario: A heading inside a code block
- **GIVEN** a proposal whose "## Impact" section holds a code block with the line `## Not a section`
- **WHEN** its Proposal view shows
- **THEN** that line shows in the code block under "Impact", and no row is named after it

#### Scenario: A section with nothing in it
- **GIVEN** a proposal whose "## Impact" section holds only an HTML comment, as OpenSpec's template has it
- **WHEN** its Proposal view shows
- **THEN** the "Impact" row's chevron is disabled, and no text of the comment shows

#### Scenario: On the page
- **GIVEN** the page for a change with a proposal
- **WHEN** its Proposal view shows there
- **THEN** its sections' chevrons start at the page's left edge

### Requirement: Item count of a proposal's section
The row of a section whose text has a list SHALL end with the number of the list's items, muted, those nested in another left out. The "Capabilities" section's row SHALL end with the number of its capabilities instead. A section without either SHALL show no number.

#### Scenario: Changes counted
- **GIVEN** a proposal whose "What Changes" section lists six changes, one of them with three items under it, and whose "Why" section is one paragraph
- **WHEN** its Proposal view shows
- **THEN** the "What Changes" row ends with "6", muted
- **AND** the "Why" row ends with no number

#### Scenario: Capabilities counted
- **GIVEN** a proposal that names one new capability and two modified ones
- **WHEN** its Proposal view shows
- **THEN** the "Capabilities" row ends with "3"

### Requirement: A proposal's text
A proposal's paragraphs and bulleted lists, nested ones too, SHALL show whole, in the size of the panel's other rows, going on to further lines where they don't fit on one. Each item SHALL start with a muted bullet, and a nested one further in. Bold text SHALL show bold and inline code as code, without their Markdown marks. A heading inside a section SHALL show as a bold line of its own. HTML comments SHALL not show.

#### Scenario: Bold text and code
- **GIVEN** a proposal with the item "- **Reading.** The worker reads `proposal.md` on its own."
- **WHEN** its section shows
- **THEN** the item shows a muted bullet, "Reading." in bold, and "proposal.md" as code
- **AND** no `**` and no backtick shows

#### Scenario: Items under an item
- **GIVEN** a proposal whose last item is "- **Not covered:**", with two items indented under it
- **WHEN** its section shows
- **THEN** both show under "Not covered:", each with a bullet of its own that starts further in

#### Scenario: A second paragraph in an item
- **GIVEN** a list whose first item has two items indented under it, then a paragraph indented as they are
- **WHEN** its section shows
- **THEN** the paragraph shows after the two items, under the first item's text and without a bullet, and the list goes on with its second item

#### Scenario: Lines joined
- **GIVEN** a paragraph that `proposal.md` breaks over three lines
- **WHEN** its section shows
- **THEN** it shows as one paragraph, with a space where each line ended

#### Scenario: A narrow panel
- **GIVEN** a panel 280px wide and an item of 300 characters that names a file by a path longer than a line
- **WHEN** its section shows
- **THEN** all of the item shows, on several lines that start under its first word, and nothing is cut or reaches past the panel's edge

### Requirement: Signs in a proposal that look like Markdown's
A proposal's words SHALL show even where a line of it looks like something that Markdown hides. An HTML comment that starts inside a paragraph SHALL end in that paragraph, or else show as text; only one that starts a block MAY go on over blank lines. A line such as `[label]: text` SHALL be taken for a link's address, and left out, only where it is an address that a link of the proposal names.

#### Scenario: A label in brackets
- **GIVEN** a "Why" section with the paragraph "[BREAKING]: The old API goes away in this release."
- **WHEN** its section shows
- **THEN** the whole paragraph shows, "[BREAKING]:" too

#### Scenario: A comment's sign in a sentence
- **GIVEN** a paragraph that says "Each <!-- marker", and an arrow, "A --> B", in a later section
- **WHEN** the Proposal view shows
- **THEN** both show as they are written, and so do the sections between them

#### Scenario: A comment over several paragraphs
- **GIVEN** a line that starts with `<!--`, two paragraphs after it, and a line that ends with `-->`
- **WHEN** the section shows
- **THEN** nothing of the comment shows

### Requirement: Breaking changes in a proposal
A bold "BREAKING" in a proposal's text, alone or with more words in the same bold text, SHALL show in the danger color.

#### Scenario: A breaking change
- **GIVEN** a proposal with the item "- **BREAKING** (for the spec): the button is gone."
- **WHEN** its section shows
- **THEN** "BREAKING" shows bold and in the danger color, and the rest of the item as other text

### Requirement: Other Markdown in a proposal
A paragraph or list that holds anything besides text, bold text, inline code and bullets, such as a link, italics or a numbered item, and any other part of a proposal, such as a table, a code block or a quote, SHALL show whole in its place, as Orca draws Markdown, in Orca's larger text. The parts around it SHALL show as before.

#### Scenario: A table between paragraphs
- **GIVEN** a section with a paragraph, a table of two columns and another paragraph
- **WHEN** the section shows
- **THEN** the table shows as a table between the two paragraphs
- **AND** both paragraphs show in the size of the panel's other rows

#### Scenario: A link in a list
- **GIVEN** a list one of whose items holds `[the issue](https://example.com/issues/12)`
- **WHEN** its section shows
- **THEN** the whole list shows as Orca draws Markdown, with "the issue" as a link

#### Scenario: Signs that aren't Markdown
- **GIVEN** a paragraph that holds "2 * 3", "snake_case_name" and "archive/<name>" as plain text
- **WHEN** its section shows
- **THEN** it shows in the size of the panel's other rows, with those signs as they are written

### Requirement: Capabilities in a proposal
The "Capabilities" section SHALL show a row for each capability that the proposal lists under "New Capabilities" or "Modified Capabilities", in the file's order: a bullet as a list's items have, its name, shortened with an ellipsis where it doesn't fit, and at the row's end a badge, "New" or "Modified". What the proposal says of the capability, its nested items too, SHALL show whole under the name, as the proposal's other text does. The two headings SHALL not show over the rows.

#### Scenario: New and modified
- **GIVEN** a proposal that lists `sessions` under "New Capabilities" as "the footer that lists the sessions", and `change-list` under "Modified Capabilities" as "a new requirement for the goal"
- **WHEN** its "Capabilities" section shows
- **THEN** a row "sessions" with a bullet before it and the badge "New" shows, and "the footer that lists the sessions" under it, not muted
- **AND** then a row "change-list" with the badge "Modified", and "a new requirement for the goal" under it, not muted

#### Scenario: Requirements listed under a capability
- **GIVEN** a proposal that lists `panel-data` under "Modified Capabilities" with two items indented under it
- **WHEN** its "Capabilities" section shows
- **THEN** both items show under "panel-data", each with a bullet of its own that starts further in

#### Scenario: A long name
- **GIVEN** a capability whose name is wider than a 280px panel
- **WHEN** its row shows
- **THEN** the name ends in an ellipsis, and the badge keeps its full width

### Requirement: Capabilities written another way
An item under "New Capabilities" or "Modified Capabilities" SHALL show as a capability's row where it starts with a name, as code, in bold or without marks, then a colon, a dash, a bracket or nothing. Without code, the name has to be in lower-case words joined by hyphens or slashes, such as "user-auth". Whatever else is under one of the two headings SHALL show after the rows, as other text does, with that heading over it.

#### Scenario: Names without marks
- **GIVEN** a proposal that lists "user-auth: people sign in" under "New Capabilities", and "billing: invoices need a signed-in person" under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** a row "user-auth" with the badge "New" and a row "billing" with the badge "Modified" show

#### Scenario: Two capabilities in one item
- **GIVEN** a proposal that lists "`sessions` and `change-list`: a new mark" under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** the item shows as a list's item does, under the heading "Modified Capabilities"

### Requirement: Kinds of capability a proposal has none of
A "New Capabilities" or "Modified Capabilities" heading with "None" alone under it, or nothing, SHALL show nothing while the other lists a capability. A reason after "None." SHALL show as the proposal's other text does, without the heading. With no capability and no other text, the section SHALL show "None.", muted.

#### Scenario: No new capability
- **GIVEN** a proposal with "None." under "New Capabilities" and one capability under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** only the row of that capability shows

#### Scenario: A reason
- **GIVEN** a proposal with "None." under "New Capabilities", and "None. No requirement changes, so the change sets `skip_specs`." under "Modified Capabilities"
- **WHEN** its "Capabilities" section shows
- **THEN** "None. No requirement changes, so the change sets skip_specs." shows, with "skip_specs" as code, and nothing else

#### Scenario: None at all
- **GIVEN** a proposal with "None." under both headings
- **WHEN** its "Capabilities" section shows
- **THEN** it shows "None.", once, muted, and its row ends with no number

### Requirement: Opening and closing a proposal's sections
Each section's row SHALL start with a button that collapses an open section and opens a collapsed one, named "Collapse <section>" or "Expand <section>". Every section SHALL be open until the person collapses it. A section the person collapsed or opened SHALL stay so across reads, when the panel is hidden and shown again and after Orca restarts.

#### Scenario: Shown for the first time
- **GIVEN** a change whose Proposal view never showed
- **WHEN** the person shows it
- **THEN** every section with text is open, "Impact" too

#### Scenario: A section the person collapsed
- **GIVEN** the person collapsed "Impact" in a change's Proposal view
- **WHEN** the panel is hidden and shown again
- **THEN** "Impact" is still collapsed, and the other sections are open

#### Scenario: The proposal changes
- **GIVEN** the person collapsed "Why" in a change's Proposal view
- **WHEN** an agent adds an item to the proposal's "What Changes" section, and the proposal is read again
- **THEN** the new item shows, and "Why" is still collapsed

### Requirement: Sections button
While a change's Proposal view shows, in the list or on its page, its artifact strip SHALL end with a button, after a divider, that opens every section with something in it while any of them is collapsed, and collapses them all once every one is open. It SHALL be named "Expand all sections" or "Collapse all sections", with the tooltip "Expand all" or "Collapse all". While no such section's row shows, the strip SHALL show no such button.

#### Scenario: Collapsing every section
- **GIVEN** a change's Proposal view shows for the first time, every section open
- **WHEN** the person presses "Collapse all sections"
- **THEN** every section is collapsed
- **AND** the button is named "Expand all sections"

#### Scenario: One section collapsed
- **GIVEN** the person collapsed "Why" alone
- **WHEN** the person presses "Expand all sections"
- **THEN** every section with something in it is open

#### Scenario: Remembered as the chevrons' choices
- **GIVEN** the person collapsed every section of "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Proposal view
- **THEN** every section is collapsed there too

#### Scenario: Nothing to collapse
- **GIVEN** a change whose proposal isn't read yet, has no sections, or shows whole as Orca draws Markdown
- **WHEN** its Proposal view shows
- **THEN** its strip shows no sections button, and its entries keep their places

#### Scenario: Another artifact
- **GIVEN** a change's Proposal view shows
- **WHEN** the person presses "Design" in its Artifacts row
- **THEN** its strip shows no sections button

### Requirement: Remembered section choices
The sections of a proposal that the person collapsed or opened SHALL be remembered for each change on its own, as the phases of its Spent view are (see "Remembered phase choices"): separately for the sample changes and each worktree, shared by the change's row and its page, and forgotten with the change's other choices.

#### Scenario: On the page
- **GIVEN** the person collapsed "Impact" for "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Proposal view
- **THEN** "Impact" is collapsed there too

#### Scenario: Another change
- **GIVEN** the person collapsed "Impact" for "add-data-worker"
- **WHEN** the person shows the Proposal view of "update-readme"
- **THEN** its "Impact" is open

#### Scenario: A change removed and added again
- **GIVEN** the person collapsed "Impact" for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its "Impact" is open

### Requirement: Reading a change's proposal
A change's proposal SHALL be read only while its Proposal view shows: when it first shows, on Refresh, and again when a read finds that the change's last-modified time, or whether it has a proposal, changed. Until the first answer, the view SHALL show "Reading the proposal…", muted, under the Artifacts row.

#### Scenario: Showing the view
- **GIVEN** a change with a proposal, whose Proposal view never showed
- **WHEN** the person presses "Artifacts", with Proposal the row's current entry
- **THEN** "Reading the proposal…" shows under the row until the proposal replaces it

#### Scenario: An edit while it shows
- **GIVEN** a change's Proposal view shows
- **WHEN** an agent rewrites the first paragraph of the change's `proposal.md`
- **THEN** within a few seconds the new paragraph shows, without a press on Refresh, and "Reading the proposal…" doesn't show meanwhile

#### Scenario: Nothing new
- **GIVEN** a change's Proposal view shows, and no file of the change changes
- **WHEN** further reads of the changes finish
- **THEN** its proposal isn't read again

#### Scenario: A hidden view
- **GIVEN** a change's Proposal view showed, then the person chose Design
- **WHEN** the change's `proposal.md` changes
- **THEN** its proposal isn't read

### Requirement: A proposal that can't be read
A read of a proposal that fails SHALL show "Couldn't read the proposal: <reason>", muted, in its place, or, while the proposal of an earlier answer shows, "Couldn't read the proposal again: <reason>", muted, over it. While the view shows, the proposal SHALL be read again after each further read of the changes until a read works, which takes the line away.

#### Scenario: A failed read
- **GIVEN** a change whose `proposal.md` the person's account may not read
- **WHEN** its Proposal view shows
- **THEN** it shows "Couldn't read the proposal:" and the reason, muted

#### Scenario: An edit whose read fails
- **GIVEN** a change's Proposal view shows
- **WHEN** an agent edits the proposal, and the read for that edit fails
- **THEN** the proposal of the earlier answer still shows, under "Couldn't read the proposal again:" and the reason

#### Scenario: Working again
- **GIVEN** "Couldn't read the proposal again:" shows over a proposal
- **WHEN** the proposal can be read again
- **THEN** within a few seconds the edited proposal shows, and the line goes, without a press on Refresh

### Requirement: A change without a proposal
The Proposal view of a change that has no `proposal.md` yet SHALL show "No proposal yet.", muted, under the Artifacts row.

#### Scenario: Not written yet
- **GIVEN** a change folder that holds only `.openspec.yaml`
- **WHEN** the person presses "Artifacts" in its strip
- **THEN** Proposal is the current entry of its Artifacts row, and "No proposal yet." shows under it

#### Scenario: Written while it shows
- **GIVEN** a change's Proposal view shows "No proposal yet."
- **WHEN** an agent writes the change's `proposal.md`
- **THEN** within a few seconds the proposal shows in its place

#### Scenario: Removed while it shows
- **GIVEN** a change's Proposal view shows its proposal, and another file of the change is newer than its `proposal.md`
- **WHEN** the `proposal.md` is removed
- **THEN** within a few seconds "No proposal yet." shows in its place

### Requirement: Opening a proposal's file
While a change's Proposal view shows a proposal, or a line that says why it can't, its Artifacts row SHALL end with a button, after a divider, that opens the change's `proposal.md` in an editor tab of Orca. Its tooltip SHALL read "Open file" and its accessible name "Open proposal.md". For another artifact, or without a proposal, the row SHALL show no such button, its entries keeping their places. Among the sample changes, which have no files, the button SHALL be disabled.

#### Scenario: Opening the file
- **GIVEN** the Proposal view of the active change "add-data-worker" shows
- **WHEN** the person presses "Open proposal.md"
- **THEN** Orca shows `openspec/changes/add-data-worker/proposal.md` of the focused worktree in an editor tab
- **AND** the panel stays as it is

#### Scenario: An archived change
- **GIVEN** the Proposal view of the archived change in the folder `2026-12-20-add-change-views` shows
- **WHEN** the person presses "Open proposal.md"
- **THEN** Orca shows `openspec/changes/archive/2026-12-20-add-change-views/proposal.md`

#### Scenario: Another worktree focused meanwhile
- **GIVEN** two worktrees that both have a change "add-data-worker", the first one's Proposal view showing
- **WHEN** the person presses "Open proposal.md", and Orca focuses the second worktree before the file opens
- **THEN** the second worktree's file isn't opened, and its Proposal view shows nothing about the press

#### Scenario: Another artifact
- **GIVEN** a change's Proposal view shows, its Artifacts row ending with the button
- **WHEN** the person presses "Design" in the row
- **THEN** the button and its divider go, and the row's entries keep their places

#### Scenario: A sample change
- **GIVEN** the sample changes show, one with its Proposal view
- **WHEN** the person points at its "Open proposal.md" button
- **THEN** the button is disabled

### Requirement: A proposal's file that can't be opened
When Orca can't open a change's `proposal.md`, "Couldn't open the proposal: <reason>" SHALL show, muted, right under the change's Artifacts row, over its sections, until the person presses the button again or leaves the view.

#### Scenario: The file is gone
- **GIVEN** a change's Proposal view shows, and its `proposal.md` was removed since it was read
- **WHEN** the person presses "Open proposal.md"
- **THEN** "Couldn't open the proposal:" and the reason show under the Artifacts row, and no editor tab opens

#### Scenario: Pressed again
- **GIVEN** "Couldn't open the proposal:" shows for a change
- **WHEN** the person presses the button again and Orca opens the file
- **THEN** the line goes

### Requirement: A proposal of many parts
Orca draws a panel only up to a certain size. A proposal with more parts than the panel can set aside for one SHALL show whole as Orca draws Markdown, without its sections' rows. A proposal of any length SHALL not keep the panel from updating.

#### Scenario: Hundreds of items
- **GIVEN** a proposal whose "What Changes" section lists 2,000 items
- **WHEN** its Proposal view shows
- **THEN** all of its text shows as Orca draws Markdown, and no section's row
- **AND** the panel goes on updating

#### Scenario: Many changes on Proposal
- **GIVEN** 100 archived changes, every one of them on its Proposal view, their details hidden
- **WHEN** the person presses the changes button that shows their details
- **THEN** the details of the first changes that fit show, as "Expanding only what fits" says, and the panel goes on updating as their proposals are read

## MODIFIED Requirements

### Requirement: Change views
Pressing an enabled entry of a change's artifact strip SHALL show that entry's view under the strip, in place of the one that showed, and mark the entry as the current one. Tasks SHALL show the change's task groups and tasks, or "No tasks yet."; Artifacts SHALL show its row (see "Artifacts row") and the current artifact's view; Spent SHALL show the change's time tree (see "Spent view"). Specs and Design SHALL each show one muted line, such as "Design will show here."

#### Scenario: Choosing Design
- **GIVEN** a change whose details show its task groups
- **WHEN** the person presses "Artifacts", then "Design" in its Artifacts row
- **THEN** the groups disappear and "Design will show here." shows under the row, muted
- **AND** Artifacts is the strip's current entry and Design the row's, and the Tasks entry's name is muted

#### Scenario: Choosing Proposal
- **GIVEN** a change with a proposal, whose details show its task groups, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row and its proposal (see "Proposal view") show under the strip, in place of the groups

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

### Requirement: Artifacts row
While a change shows its Artifacts view, a row of entries SHALL show right under its strip, drawn as the strip's entries are: one for each of the change's artifacts other than tasks, in their order, named after it. The entries of blocked and skipped artifacts SHALL be disabled. The current entry SHALL be the artifact last chosen in the row for that change while it is enabled, otherwise the first enabled one, and its view SHALL show under the row.

#### Scenario: The row on a spec-driven change
- **GIVEN** a change whose proposal, specs and design are done, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** a row shows "Proposal", "Specs" and "Design" in that order, under the strip
- **AND** Proposal is its current entry, and the change's proposal shows under the row

#### Scenario: Blocked and skipped artifacts in the row
- **GIVEN** a change that skips specs and whose design is blocked, showing its Artifacts row
- **WHEN** the person presses its "Specs" or "Design" entry
- **THEN** both entries are disabled, and the Proposal view still shows, with Proposal current

#### Scenario: The last choice comes back
- **GIVEN** the person chose Design in a change's Artifacts row, then pressed "Tasks"
- **WHEN** the person presses "Artifacts" again
- **THEN** Design is the row's current entry and "Design will show here." shows under it

#### Scenario: A choice disabled since
- **GIVEN** the person chose Specs in a change's Artifacts row, and the change is then marked to skip specs
- **WHEN** the change is read again
- **THEN** its Artifacts row shows Proposal as the current entry, and its Proposal view under it

#### Scenario: A narrow row
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** a change shows its Artifacts row
- **THEN** its three entries stay on one row
- **AND** "Proposal", the longest name, ends in an ellipsis before the others are shortened
