# Design

## Context

See proposal.md for why. What shapes the approach:

- `changeDetails()` (`src/widgets/changes/details.tsx`) draws the Artifacts view as `artifactsRow()` and one `mutedLine()` keyed `<id>-view-<change>`. `countThatFit()` (`list.tsx`) counts it as such.
- A change's time is read the way a proposal has to be: by key, only while it shows, noted by the views as they draw (`noteSpentView()`, `refreshTimes()`). The worker's `readTiming()` takes a name only when it is a folder that `listFolders()` found, so a key such as `../specs` reads nothing.
- Orca 1.4.322 draws its `Markdown` component in 14px text, with bullets on 23px lines, and has no prop for its size. `Text` accepts only text, `Text`, `Link`, `Code`, `Badge` and `RelativeTime` as children, so `Markdown` can't take the size from around it. The panel's rows are `xs`: 12px on 16px lines. `Code` is 12px everywhere.
- Orca refuses a layout over 5,000 nodes or about 512 KiB, and one with a text over 16,384 characters. `Markdown` takes up to 65,536 characters as one node.
- The 38 archived proposals hold paragraphs, bullets nested one level at most, bold text and inline code, in one of them a second paragraph in an item, and nothing else. Drawn as rows they take about 320 nodes each at the median and 520 at most (an estimate from their lines and marks). Of the 37 designs, 12 have tables, 12 code blocks and 12 numbered lists.
- `editor.open` takes a workspace's id and a path within the workspace, from the worker only.

## Goals / Non-Goals

**Goals:**
- The view reads as part of the panel: the same rows, guides and text size as Tasks and Spent.
- Nothing in a proposal is lost, whatever it holds. What isn't understood is drawn by Orca, never dropped.
- Parts that a Design view can take over: the parser of blocks, the text drawn from them, and the reads.

**Non-Goals:**
- A general Markdown parser. Numbered lists, links and italics go to Orca's component until a view needs them often.
- A button that opens or collapses every section: there are four, and all start open.

## Decisions

### Our own rows, with Orca's `Markdown` for the rest

The view draws the few things proposals are made of in `xs` text, and hands any other block to `Markdown`.

- Alternative: the whole file as one `Markdown`. It is the least code and a single node, but its bullets come out about 1.7 times as tall as `xs` ones, it can't fold, and it can't show a capability as a row.
- Alternative: sections as rows, with `Markdown` inside each. It folds, but has the same large text.

### `parseProposal()` in `src/shared/openspec/proposal.ts`

A pure function from the file's text to what the view draws. It imports nothing from outside its folder, as the rule there is:

```ts
type Span = { text: string; bold?: true; code?: true }
type ListItem = { spans: Span[]; under: Block[] } // under: its nested lists and further paragraphs
type Block =
  | { kind: 'text' | 'heading'; spans: Span[] }
  | { kind: 'list'; items: ListItem[] }
  | { kind: 'markdown'; content: string; items?: number } // items: how many, where it is a list
type Capability = { name: string; change: 'new' | 'modified'; about: Block[] }
type ProposalSection = { title: string; blocks: Block[]; capabilities?: Capability[] }
type Proposal = { intro: Block[]; sections: ProposalSection[]; text: string; whole: boolean } // text: all of it, without title and comments; whole: to be drawn from that
```

It works in three steps, each of which knows of code fences, so nothing inside one is taken for a heading, a comment or a bullet:

1. **Sections.** HTML comments go, as Markdown reads them: one that starts a block ends anywhere after it, and one inside a paragraph ends in it or is text, so a stray `<!--` in a sentence can't take away what is up to the next arrow. The first `#` heading is the file's title and goes. Each `##` starts a section; what comes before the first is `intro`.
2. **Blocks.** Blank lines part blocks, but a list goes on over a blank line to its next item. A run of lines is a `text`, a `heading` (`###` and deeper), a `list` of `-`, `*` or `+` items with their continuation lines joined, or `markdown`.
3. **Spans.** A `text`, a `heading` or a list whose text holds a sign of anything else becomes `markdown` as a whole, with its lines as they are in the file: a link or an image, an autolink, struck text, a line break inside a paragraph, real italics (by the flanking rule, so `2 * 3` and `snake_case` are text), a double backtick, a backslash escape, an HTML entity, a tag from a short list of those Markdown may draw (so `<change>` or `<time>` in a sentence is text, as it is in five archived proposals), or a checkbox. So does a list with an item that has anything but text and lists under it, such as a code block.

A whole list falls back, not one of its items, so a list never mixes two text sizes. Its items are still counted for the section's row. A link that names an address given elsewhere in the file (`[text][name]`) gets that address in place first, so each block can be drawn on its own. A line counts as an address only where it has the form of one and a link names it, as `[BREAKING]: …` is a label. Many links to a long address could make the text longer than one `Markdown` takes, though the file is short: then `whole` is set, and the text is drawn whole as it is written, where `Markdown` finds the addresses by itself.

In "Capabilities", an item of the form `` `name`: text `` under "New Capabilities" or "Modified Capabilities" is a capability, and so is one whose name is in bold or without marks, if it is written as names are (`user-auth`). A colon or a dash may follow the name. Its text and what is under it become `about`. A paragraph that is "None" alone goes. Anything else under the two headings stays in `blocks`, after the capabilities, with its heading, as nothing else would say whether it is new or modified. The items there are parsed one by one, so a link in what is said of one capability makes that `about` a `markdown` block and leaves every capability its row.

The panel parses, once, as an answer lands, and keeps the result. The worker sends the text alone.

- Alternative: parse in the worker. An answer over 10,000 objects is refused, and a long list of short items has more than that, so the worker would have to weigh its answer. A text is one value.

### Two requests: `openspec.proposal` and `openspec.openProposal`

Both take `{ key }`, as `openspec.timing` does. `readTiming()`'s look for the folder moves into a function of `scan.ts` that both share: `changeFolder(changesDir, key)`, the folder's path or nothing.

- `openspec.proposal` answers `{ kind: 'proposal'; text }`, `{ kind: 'too-long' }` over 65,536 characters, `{ kind: 'no-proposal' }` for a missing file, a link or an unknown key, or the same nowhere-to-read answers as the others. It carries the `workspaceId`, as they do. The file is read with `readOptional()`, which follows no link.
- `openspec.openProposal` finds the folder in the same way, checks that `proposal.md` is a regular file, and calls `editor.open` with the workspace's id and `openspec/changes/<key>/proposal.md`. The request also names the workspace that the panel shows, and is refused once Orca has focused another: the panel can drop a late answer, but not a file opened in an editor. It rejects with a message a person can read when there is no such file, or with Orca's. The panel names a change and never a path, so no request can open another file.

- Alternative: the proposal's text on every `Change`. 100 archived changes would add about 330 KB to an answer that may hold 1 MiB, and a list's version would change with each edit of a proposal nobody looks at.

### Reads in `src/entities/change/proposals.ts`

`data.ts` has 540 lines, so the proposals get a file of their own, with the same shape as the times: `noteProposalView(change)` as a view draws, `refreshProposals()` on each heartbeat and at the end of `readShown()`, `staleProposals()` for Refresh, `proposalOf(key)` for the view, and forgetting and moving a proposal for `forgetWorktree()` and `followChange()`. `isForAnotherWorktree()` and `reasonOf()` move from `data.ts` to a new `worktree.ts` beside it, as `data.ts` imports `proposals.ts` and lint refuses a cycle.

A proposal is read again when its change's `lastModified`, or the status of its proposal artifact, differs from what it was last read at. The status is there for a `proposal.md` that is removed while another file of the change is newer, which leaves `lastModified` as it was. That time moves with every file of the change, the timing log too, so an agent at work causes a read of one small file every few seconds. It causes no draw: the atom holds only what shows, the parsed proposal or why there is none, and is set only when the text differs. Whether a read runs, and the time it was made for, are in a plain map, as the lists' reads are.

A read that failed is made again on the beat after each reload (`retryProposals()`), as its change may not change again. `moveProposal()` forgets both keys' reads: the text it brings along isn't what an earlier read under the new key found.

- Alternative: the file's own modified time, sent with each change. One more `lstat` result to carry through the reader, its memory and the protocol, to save reads that cost next to nothing.

### The view: `proposalView()` in `src/widgets/changes/proposal-view.tsx`

- **Sections** are `treeNode()` branches keyed `<id>-section-<change>:<n>`, from the groups' inset, with the count as muted `trailing` text, and the divider and `closed` rule of the groups.
- **The space over the view** is 8px on every view, under the last row of tabs: `changeDetails()` adds a box under the strip in the list, whose padding gives the other 4px, or under the Artifacts row. On a page the layout's gap keeps the strip 8px over its view already.
- **The weight of a branch's text** is `medium` in `treeNode()`, so for every row with a chevron, not the sections' alone: changes, groups, phases and the Sessions footer's too. A leaf's stays regular, and so does a group's muted number.
- **Capabilities** are a row box: a bullet, where a list's items have theirs, the name in `medium` weight, truncated, then a `Badge` that keeps its width, neutral for "Modified" and `accent` for "New". `about` comes under the name, in normal text: it is what a person reviews, and the bullet, the name's weight and the badge set the name apart.
- **Text** is drawn by `prose()` in a new `src/shared/ui/prose.tsx`, from blocks as plain values: `Text` in `xs` with `Text` and `Code` inside for the spans, a bullet's box before an item, one more step in for a nested one, and `Markdown` for the rest. Orca has no weight above `semibold`, so that is bold. A bold text with the word "BREAKING" in it gets the `danger` tone rather than a `Badge`, which is taller than a 16px line.
- **The sections button**, `sectionsToggle()`, ends the artifact strip while the Proposal view shows, in the place of the groups button and the phases button, and works as the latter does: open all, then collapse all. As every section starts open, it starts as "Collapse all". `countThatFit()` already counts a button there on every view.
- **The file's button** goes in `artifactsRow()`'s `end`, which `tabStrip()` already draws with its divider, or as an empty place that keeps the entries where they are. Its icon is `open-external`, as on every button of the panel that opens something. In the list the same icon is right above it, at the strip's end, for the change's page; their tooltips, "Open" and "Open file", tell them apart.
- **The failure line** after a press comes from an atom that holds the change's key and the reason. A new press clears it, and so does the first heartbeat that finds the change's view no longer drawn.

### Section choices in `ChangeMemory`

`sections?: Record<string, boolean>`, by a section's title and its place among those of the same title (`<title>\n<index>`), as groups are named. `compact()`, `forgetGone()` and `movePage()` then treat it as they do the phases. No entry means open. The memory's `version` stays 1, as an older panel ignores the field.

### One budget for the size of a proposal

`proposalNodes()`, beside `prose()`'s own count, gives what a parsed proposal takes with every section open. Two rules use it:

- A proposal over 800 is drawn as one `Markdown` of the whole text, without rows. The archive's largest counts 597, its text included (see below).
- `countThatFit()` subtracts that count for a change on its Proposal view, and 800 for one not read yet, as it does for an unread Spent view, so answers that land after a press can't take the layout past the limit.

A text, a `Markdown` or a paragraph alike, counts as one node more for each 100 characters: at 5,000 nodes and 512 KiB, a node may take 105 bytes on average, and the panel's layouts take about 75. So the one count stands for both of Orca's limits, and the longest text that shows, 65,536 characters, counts as 656. A paragraph over 16,000 characters is drawn as several texts side by side, as Orca refuses a longer one.

### Sample proposals

`src/entities/change/sample-proposals.ts` holds a text for each of the nine sample changes, all of which have their proposal done, parsed by the same function. `add-data-worker`'s names a new and a modified capability and a breaking change. One of the archived ones holds a table.

## Risks / Trade-offs

- [Bullets, badges and `Code` in a 16px line were guesses until the view was drawn] → Settled by pictures at 220px and 280px in both themes: none of them makes a line taller or breaks a guide, long paths wrap inside their code, and the entries of the Artifacts row stay in place from Proposal to Design. The bullet itself came out tiny, 3px wide in 12px text. A proposal's is a gray image 7px wide now, one for each theme, as the pulsing dot of a session is: • is 5px at most, and the next character, ●, is 9px, as a session's dot. The Spent view and the Sessions footer have the • of 5px, in semibold 16px text, as a larger gray dot there would look like an idle session's. Orca pads `Code` at both ends, so a comma or a colon after it stands a little off.
- [Another project's proposals hold more links and numbered lists, so more of them shows in the larger text] → Nothing is lost, and each block kind can move from `markdown` to our own drawing later without a change to the view.
- [Our parser takes something for text that Markdown reads otherwise] → It hands over on any sign it doesn't know. The tests run every `proposal.md` in this repository through it, and check that no word goes missing and that none of them needs `Markdown`, which a trial of these signs over the 38 archived ones found to hold.
- [A button's place at the end of the Artifacts row takes 24px from its entries, so "Proposal" is shortened sooner] → Seen in the pictures: at 280px every name shows whole, and at 220px "Proposal" ends in an ellipsis on the page and all three do in the list, as the strip's do above them. The spec already lets that name end in an ellipsis first.
- [A person opens many long proposals one by one in the list, and the layout passes Orca's limit] → As with many open task groups today: Orca keeps the last layout. `countThatFit()` guards the one press that opens many.
- [The worker runs on Orca's runtime, not the tests' Node] → Both requests are tried live with `orca plugin dev request`.

## Migration Plan

Nothing to migrate: the new memory field is optional, and an older panel ignores it. The new requests come with the plugin's own worker, so panel and worker are always of one version.
