# Spec Delta

## ADDED Requirements

### Requirement: Design view
A change's Design view SHALL show, under its Artifacts row, a row for each `##` section of the change's design, named as the file names it, in the file's order, drawn as a proposal's sections are (see "Proposal view"). Text before the first section, other than the file's title, SHALL show above the rows. A section's text SHALL show as a proposal's does (see "A proposal's text").

#### Scenario: A spec-driven design
- **GIVEN** a change whose `design.md` has the title "# Design" and the sections "## Context", "## Goals / Non-Goals", "## Decisions" and "## Risks / Trade-offs"
- **WHEN** its Design view shows for the first time
- **THEN** rows for the four sections show in that order, each open
- **AND** "Design", the file's title, shows nowhere under the Artifacts row

#### Scenario: A section the schema's template doesn't have
- **GIVEN** a design with a section "## Migration Plan" after its risks
- **WHEN** its Design view shows
- **THEN** a row "Migration Plan" shows last, with its text under it

#### Scenario: A design without sections
- **GIVEN** a `design.md` that holds two paragraphs and no `##` heading
- **WHEN** its Design view shows
- **THEN** both paragraphs show under the Artifacts row, and no section's row

### Requirement: Decisions in a design
In a design's "Decisions" section, each `###` heading SHALL show as a row under the section's, in the file's order, with what the file says up to the next one under it while the row is open. A decision's row SHALL be drawn as a section's is, one step further in. Text of the section before its first `###` heading SHALL show above the decisions' rows. In any other section, such a heading SHALL show as a bold line, as in a proposal.

#### Scenario: Two decisions
- **GIVEN** a design whose "Decisions" section has the headings "### The worker reads the file" and "### One request for both", each with two paragraphs
- **WHEN** the person opens the second one
- **THEN** both rows show under "Decisions", and the second one's paragraphs under its row
- **AND** the first one's paragraphs don't show

#### Scenario: Decisions without headings
- **GIVEN** a design whose "Decisions" section is one list of six items
- **WHEN** its Design view shows
- **THEN** the six items show under "Decisions" as a list does, and no decision's row

#### Scenario: A heading inside a decision
- **GIVEN** a decision with a `####` heading "Rejected" between two paragraphs
- **WHEN** the decision is open
- **THEN** "Rejected" shows as a bold line between them

#### Scenario: A heading in another section
- **GIVEN** a design whose "Context" section has a heading "### Today's code"
- **WHEN** its Design view shows
- **THEN** "Today's code" shows as a bold line in the section's text, without a chevron

### Requirement: A decision's title
A decision's row SHALL show its whole title, going on to further lines where it doesn't fit on one, without its Markdown marks. Its chevron SHALL stay level with the first line.

#### Scenario: A long title
- **GIVEN** a panel 280px wide and a decision titled "The dashboard is under the tabs on the lists, and above them on a change's page"
- **WHEN** its row shows
- **THEN** all of the title shows, on several lines that start under its first word

#### Scenario: Code in a title
- **GIVEN** a decision whose heading is "### `missingPage` says when the warning shows"
- **WHEN** its row shows
- **THEN** it reads "missingPage says when the warning shows"

### Requirement: Item count of a design's section
The row of a design's "Decisions" section SHALL end with the number of its decisions, muted, where it has any. Every other section's row SHALL end with the number of its lists' items, as a proposal's does (see "Item count of a proposal's section").

#### Scenario: Decisions counted
- **GIVEN** a design with seven decisions, two of which list alternatives, and four risks in one list
- **WHEN** its Design view shows
- **THEN** the "Decisions" row ends with "7" and the "Risks / Trade-offs" row with "4"

### Requirement: Opening and closing a design's rows
Each section's and each decision's row SHALL start with a button that opens it while it is collapsed and collapses it while it is open, named "Expand <title>" or "Collapse <title>". Every section SHALL be open and every decision collapsed until the person chooses otherwise. A row with nothing under it SHALL have its button disabled.

#### Scenario: Shown for the first time
- **GIVEN** a change whose Design view never showed
- **WHEN** the person shows it
- **THEN** every section with something in it is open, and every decision under "Decisions" is collapsed

#### Scenario: The design changes
- **GIVEN** the person opened one decision and collapsed "Context"
- **WHEN** an agent adds a decision to the end of "Decisions", and the design is read again
- **THEN** the new decision shows collapsed, the one the person opened is still open, and "Context" is still collapsed

#### Scenario: A heading without text
- **GIVEN** a decision whose heading the next heading follows at once
- **WHEN** its row shows
- **THEN** its chevron is disabled and points right

### Requirement: Design button
While a change's Design view shows, its artifact strip SHALL end with a button, after a divider, that steps the design's rows through three states: every section open and every decision collapsed, then everything open, then everything collapsed, and round again. For a design without decisions it SHALL step between every section open and every section collapsed. While no row with something in it shows, the strip SHALL show no such button, its entries keeping their places.

#### Scenario: Stepping through the rows
- **GIVEN** a change's Design view shows for the first time
- **WHEN** the person presses the button three times
- **THEN** the first press opens every decision too
- **AND** the second press collapses every section
- **AND** the third press opens every section, with every decision collapsed

#### Scenario: Without decisions
- **GIVEN** a design whose "Decisions" section has no `###` heading, every section open
- **WHEN** the person presses the button twice
- **THEN** the first press collapses every section, and the second opens them all

#### Scenario: Nothing to open
- **GIVEN** a change whose design isn't read yet, has no sections, or shows whole as Orca draws Markdown
- **WHEN** its Design view shows
- **THEN** its strip shows no such button

### Requirement: Design button's next step
A press of the design button SHALL move on from the rows as they show, however they were last opened or collapsed: while any section is collapsed, it SHALL open every section and collapse every decision; while every section is open and a decision is collapsed, it SHALL open every decision; while everything is open, it SHALL collapse everything.

#### Scenario: One section collapsed
- **GIVEN** the person collapsed "Context" and opened two decisions
- **WHEN** the person presses the button
- **THEN** every section is open and every decision collapsed

#### Scenario: One decision left
- **GIVEN** every section is open, and all decisions but one
- **WHEN** the person presses the button
- **THEN** that decision opens too

### Requirement: Design button's tooltip and name
The design button's tooltip SHALL name what a press does next, "Expand sections", "Expand all" or "Collapse all", and its accessible name SHALL read "Expand the sections alone", "Expand all sections and decisions" or "Collapse all sections". For a design without decisions, opening the sections opens everything, so the button SHALL say "Expand all", named "Expand all sections".

#### Scenario: Tooltip and name
- **GIVEN** a design with decisions, every section open and every decision collapsed
- **WHEN** the person points at the button
- **THEN** its tooltip reads "Expand all"
- **AND** its accessible name reads "Expand all sections and decisions"

### Requirement: Remembered design choices
The rows of a design that the person opened or collapsed, by their chevrons or the design button, SHALL stay so across reads, when the panel is hidden and shown again and after Orca restarts. They SHALL be remembered for each change on its own, apart from its proposal's sections, separately for the sample changes and each worktree, and forgotten with the change's other choices.

#### Scenario: Hidden and shown again
- **GIVEN** the person opened a change's second decision
- **WHEN** the panel is hidden and shown again
- **THEN** that decision is still open, and the others are collapsed

#### Scenario: A section of the same name
- **GIVEN** a change whose proposal and design both have a section "Impact"
- **WHEN** the person collapses it in the Proposal view
- **THEN** it is still open in the Design view

#### Scenario: A change removed and added again
- **GIVEN** the person opened a decision of "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** every decision of its design is collapsed

### Requirement: Reading a change's design
A change's design SHALL be read only while its Design view shows: when it first shows, on Refresh, and again when a read finds that the change's last-modified time, or whether it has a design, changed. Until the first answer, the view SHALL show "Reading the design…", muted, under the Artifacts row.

#### Scenario: Showing the view
- **GIVEN** a change with a design, whose Design view never showed
- **WHEN** the person presses "Design" in its Artifacts row
- **THEN** "Reading the design…" shows under the row until the design replaces it

#### Scenario: An edit while it shows
- **GIVEN** a change's Design view shows, with one decision open
- **WHEN** an agent rewrites that decision's first paragraph
- **THEN** within a few seconds the new paragraph shows, without a press on Refresh, and "Reading the design…" doesn't show meanwhile

#### Scenario: The proposal alone
- **GIVEN** a change's Proposal view shows, and its Design view never did
- **WHEN** a file of the change changes
- **THEN** its proposal is read again, and its design isn't read

### Requirement: A design that can't be read
A read of a design that fails SHALL show "Couldn't read the design: <reason>", muted, in its place, or, while the design of an earlier answer shows, "Couldn't read the design again: <reason>", muted, over it. While the view shows, the design SHALL be read again after each further read of the changes until a read works, which takes the line away.

#### Scenario: A failed read
- **GIVEN** a change whose `design.md` the person's account may not read
- **WHEN** its Design view shows
- **THEN** it shows "Couldn't read the design:" and the reason, muted

#### Scenario: Working again
- **GIVEN** "Couldn't read the design again:" shows over a design
- **WHEN** the design can be read again
- **THEN** within a few seconds the edited design shows, and the line goes, without a press on Refresh

### Requirement: A change without a design
The Design view of a change that has no `design.md` SHALL show "No design yet.", muted, under the Artifacts row.

#### Scenario: Not written yet
- **GIVEN** a change with a proposal and no `design.md`
- **WHEN** the person presses "Design" in its Artifacts row
- **THEN** Design is the row's current entry, and "No design yet." shows under it

#### Scenario: Written while it shows
- **GIVEN** a change's Design view shows "No design yet."
- **WHEN** an agent writes the change's `design.md`
- **THEN** within a few seconds the design shows in its place

### Requirement: Opening a design's file
While a change's Design view shows a design, or a line that says why it can't, its Artifacts row SHALL end with a button, after a divider, that opens the change's `design.md` in an editor tab of Orca. Its tooltip SHALL read "Open file" and its accessible name "Open design.md". Without a design, the row SHALL show no such button, its entries keeping their places. Among the sample changes, which have no files, the button SHALL be disabled.

#### Scenario: Opening the file
- **GIVEN** the Design view of the active change "add-data-worker" shows
- **WHEN** the person presses "Open design.md"
- **THEN** Orca shows `openspec/changes/add-data-worker/design.md` of the focused worktree in an editor tab
- **AND** the panel stays as it is

#### Scenario: Another worktree focused meanwhile
- **GIVEN** two worktrees that both have a change "add-data-worker", the first one's Design view showing
- **WHEN** the person presses "Open design.md", and Orca focuses the second worktree before the file opens
- **THEN** the second worktree's file isn't opened, and its Design view shows nothing about the press

#### Scenario: From Proposal to Design
- **GIVEN** a change's Proposal view shows, its Artifacts row ending with "Open proposal.md"
- **WHEN** the person presses "Design" in the row, and the design is read
- **THEN** the row ends with "Open design.md", and its entries keep their places

### Requirement: A design's file that can't be opened
When Orca can't open a change's `design.md`, "Couldn't open the design: <reason>" SHALL show, muted, right under the change's Artifacts row, over its sections, until the person presses the button again or leaves the view.

#### Scenario: The file is gone
- **GIVEN** a change's Design view shows, and its `design.md` was removed since it was read
- **WHEN** the person presses "Open design.md"
- **THEN** "Couldn't open the design:" and the reason show under the Artifacts row, and no editor tab opens

#### Scenario: Leaving the view
- **GIVEN** "Couldn't open the design:" shows for a change
- **WHEN** the person presses "Proposal" in the row
- **THEN** its Proposal view shows without such a line

### Requirement: A design of many parts
A design with more parts than the panel can set aside for one SHALL show whole as Orca draws Markdown, without rows for its sections and decisions, as a proposal does (see "A proposal of many parts"). A design as long as the longest of this project's own SHALL keep its rows. A design of any length SHALL not keep the panel from updating.

#### Scenario: A long design
- **GIVEN** a design of 26,000 characters with eleven decisions, two tables and three code blocks
- **WHEN** the person opens all of its rows
- **THEN** every section's and decision's row shows, with its text under it

#### Scenario: Thousands of items
- **GIVEN** a design whose "Decisions" section lists 2,000 items
- **WHEN** its Design view shows
- **THEN** all of its text shows as Orca draws Markdown, and no section's row
- **AND** the panel goes on updating

### Requirement: Italics in a proposal or a design
Text in italics SHALL show in a medium weight, between the weight of the text around it and that of bold text, without its Markdown marks, and SHALL not change the size of its paragraph or list.

#### Scenario: A label in italics
- **GIVEN** a decision with the paragraph "*Alternative:* one request for everything."
- **WHEN** the decision is open
- **THEN** "Alternative:" shows in a medium weight and the rest as other text, in the size of the panel's other rows, and no `*` shows

#### Scenario: Bold text inside italics
- **GIVEN** a paragraph with "*keep **both** files*"
- **WHEN** its section shows
- **THEN** "both" shows bold, and "keep" and "files" in a medium weight

### Requirement: Numbered lists in a proposal or a design
A numbered list SHALL show as a bulleted one does, in the size of the panel's other rows, with each item's number, muted, in place of the bullet. The numbers SHALL count up from the list's first one. The items' texts SHALL start at one edge, also where the numbers have more than one digit.

#### Scenario: Steps
- **GIVEN** a section with a list numbered 1 to 3, whose second item has two bulleted items under it
- **WHEN** the section shows
- **THEN** the items show after "1.", "2." and "3.", and the two bulleted ones further in, under the second

#### Scenario: Ten items
- **GIVEN** a list numbered 1 to 10
- **WHEN** its section shows
- **THEN** the texts of all ten items start at the same distance from the left edge

#### Scenario: A list that goes on
- **GIVEN** a list whose first item is numbered 4
- **WHEN** its section shows
- **THEN** its items show after "4.", "5." and so on

### Requirement: Code blocks in a proposal or a design
A code block SHALL show as one block of code in the size of the panel's other rows, its lines and their indents as the file has them, without the lines that open and close it. It SHALL be colored by the language that its opening line names, where Orca knows it. Where a line is wider than the panel, the block SHALL scroll sideways to the line's end, and SHALL not widen the panel. A block taller than Orca lets one be SHALL scroll inside itself.

#### Scenario: Types in a decision
- **GIVEN** a decision with a code block of six lines, two of them indented
- **WHEN** the decision is open
- **THEN** the six lines show as code, the two still indented, and no line of backticks

#### Scenario: A block that names its language
- **GIVEN** a code block opened with "```ts" and one opened without a language
- **WHEN** their section shows
- **THEN** the first one's code has the colors of TypeScript, and the second one's has a single color

#### Scenario: A wide line
- **GIVEN** a panel 280px wide and a code block with a line of 100 characters
- **WHEN** its section shows
- **THEN** the person can scroll the block sideways to the line's end, and the text around it still wraps at the panel's edge

#### Scenario: A code block under an item
- **GIVEN** a list whose second item has a code block indented under it
- **WHEN** its section shows
- **THEN** the list shows in the size of the panel's other rows, with the block under the second item's text

## MODIFIED Requirements

### Requirement: Choices that follow a change
When a page follows its change into the archive or back, the choices the person made for the change SHALL go with it: its details shown or hidden, its groups, its tasks' details, its view and artifact, its proposal's sections, its design's sections and decisions, and its Spent view's phases and footer branches. What the person made no choice about SHALL follow the change as it now is.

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

#### Scenario: The Design view
- **GIVEN** the page for "add-data-worker" shows its Design view, its design read and one of its decisions open
- **WHEN** the change is archived and the page follows it
- **THEN** the archived page shows its Design view, with that decision open
- **AND** its design shows without a wait for another read

#### Scenario: No choices made
- **GIVEN** the person made no choice about "add-data-worker", whose tasks are all checked
- **WHEN** the change is archived and the page follows it
- **THEN** its Tasks view shows, every group collapsed

### Requirement: Change views
Pressing an enabled entry of a change's artifact strip SHALL show that entry's view under the strip, in place of the one that showed, and mark the entry as the current one. Tasks SHALL show the change's task groups and tasks, or "No tasks yet."; Artifacts SHALL show its row (see "Artifacts row") and the current artifact's view; Spent SHALL show the change's time tree (see "Spent view"). Specs SHALL show one muted line, "Specs will show here."

#### Scenario: Choosing Design
- **GIVEN** a change with a design, whose page shows its task groups
- **WHEN** the person presses "Artifacts", then "Design" in its Artifacts row
- **THEN** the groups disappear and its design (see "Design view") shows under the row
- **AND** Artifacts is the strip's current entry and Design the row's, and the Tasks entry's name is muted

#### Scenario: Choosing Proposal
- **GIVEN** a change with a proposal, whose page shows its task groups, and whose artifact nobody chose
- **WHEN** the person presses "Artifacts"
- **THEN** its Artifacts row and its proposal (see "Proposal view") show under the strip, in place of the groups

#### Scenario: Back to Tasks
- **GIVEN** a change whose page shows its Design view, with its second group open
- **WHEN** the person presses "Tasks"
- **THEN** its task groups show again, with the second group still open
- **AND** its Artifacts row no longer shows

#### Scenario: One change's view
- **GIVEN** two changes whose views nobody chose
- **WHEN** the person opens the first one's page and presses "Artifacts" in its strip, then "Specs" in its row
- **THEN** "Specs will show here." shows
- **AND** the second change's page still shows its task groups, and no Artifacts row

#### Scenario: A disabled entry
- **GIVEN** a change without a timing log, showing its task groups
- **WHEN** the person presses its disabled "Spent" entry
- **THEN** its task groups still show, and Tasks stays the current entry

### Requirement: Remembered view
The view the person chose for a change, and the artifact chosen in its Artifacts row, SHALL show again when its page opens again, when the panel is hidden and shown again, and after Orca restarts. They SHALL be kept separately for the sample changes and each worktree, and forgotten with the change's other choices. A change with no chosen view, or whose chosen entry is now disabled, SHALL show Tasks. A view saved as Proposal, Specs or Design SHALL show as Artifacts with that artifact chosen.

#### Scenario: Hidden and shown again
- **GIVEN** the person chose Design in the Artifacts row of a change with a design
- **WHEN** the panel is hidden and shown again
- **THEN** that change's page shows its Artifacts row, Design current, and its design once it is read

#### Scenario: Page closed and opened
- **GIVEN** the person chose Specs in a change's Artifacts row, then went back
- **WHEN** the person opens its page again
- **THEN** it shows "Specs will show here."

#### Scenario: Two worktrees
- **GIVEN** worktrees "main" and "show-actual-changes" both have a change "add-data-worker", and the person chose Design for it in "main"
- **WHEN** Orca focuses "show-actual-changes"
- **THEN** the page of "add-data-worker" shows Tasks there
- **AND** when Orca focuses "main" again, it shows Design

#### Scenario: An entry disabled since
- **GIVEN** the person showed a change's Spent view, and its timing log is then removed
- **WHEN** the change is read again
- **THEN** its page shows Tasks, and Tasks is the current entry

#### Scenario: A change removed and added again
- **GIVEN** the person chose Design for "add-data-worker"
- **WHEN** a read finishes without "add-data-worker", and a later read finds it again
- **THEN** its page shows Tasks

#### Scenario: A view saved before the Artifacts entry
- **GIVEN** the panel saved Design as a change's view, from a strip that showed Design as an entry of its own
- **WHEN** that change's page shows
- **THEN** Artifacts is the current entry, and its row shows Design current, with the Design view under it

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
- **THEN** Design is the row's current entry, and the Design view shows under it

#### Scenario: A choice disabled since
- **GIVEN** the person chose Specs in a change's Artifacts row, and the change is then marked to skip specs
- **WHEN** the change is read again
- **THEN** its Artifacts row shows Proposal as the current entry, and its Proposal view under it

#### Scenario: A narrow row
- **GIVEN** a panel too narrow for every entry's full name
- **WHEN** a change shows its Artifacts row
- **THEN** its three entries stay on one row
- **AND** "Proposal", the longest name, ends in an ellipsis before the others are shortened

### Requirement: Other Markdown in a proposal
A paragraph or list that holds anything besides text, bold text, italics, inline code, bullets, numbers and code blocks, such as a link or a checkbox, and any other part of a proposal, such as a table or a quote, SHALL show whole in its place, as Orca draws Markdown, in Orca's larger text. The parts around it SHALL show as before.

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

### Requirement: Sections button
While a change's Proposal view shows, its artifact strip SHALL end with a button, after a divider, that opens every section with something in it while any of them is collapsed, and collapses them all once every one is open. It SHALL be named "Expand all sections" or "Collapse all sections", with the tooltip "Expand all" or "Collapse all". While no such section's row shows, the strip SHALL show no such button.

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
- **GIVEN** the person collapsed every section of "add-data-worker" with the button
- **WHEN** the person goes back and opens its page again
- **THEN** every section is still collapsed

#### Scenario: Nothing to collapse
- **GIVEN** a change whose proposal isn't read yet, has no sections, or shows whole as Orca draws Markdown
- **WHEN** its Proposal view shows
- **THEN** its strip shows no sections button, and its entries keep their places

#### Scenario: Another artifact
- **GIVEN** a change's Proposal view shows
- **WHEN** the person presses "Specs" in its Artifacts row
- **THEN** its strip shows no sections button

### Requirement: Opening a proposal's file
While a change's Proposal view shows a proposal, or a line that says why it can't, its Artifacts row SHALL end with a button, after a divider, that opens the change's `proposal.md` in an editor tab of Orca. Its tooltip SHALL read "Open file" and its accessible name "Open proposal.md". For Specs, or without a proposal, the row SHALL show no such button, its entries keeping their places. Among the sample changes, which have no files, the button SHALL be disabled.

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
- **WHEN** the person presses "Specs" in the row
- **THEN** the button and its divider go, and the row's entries keep their places

#### Scenario: A sample change
- **GIVEN** the sample changes show, one with its Proposal view
- **WHEN** the person points at its "Open proposal.md" button
- **THEN** the button is disabled
