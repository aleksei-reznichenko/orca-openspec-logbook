# Design

## Context

See proposal.md for why. What shapes the approach, measured on 2026-12-26 on this repository's 40 archived designs with the panel's own parser:

- **The Proposal view** (archived change `show-proposal-view`) was built with parts for a Design view to take over: the parser of blocks in `src/shared/openspec/proposal.ts`, `prose()` in `src/shared/ui/prose.tsx`, and the reads in `src/entities/change/proposals.ts`. Each still names the proposal, and so do the two requests, `openspec.proposal` and `openspec.openProposal`.
- **Length.** A median design has about 9,000 characters, and 65% of its text is under "Decisions", in 7 `###` headings. At 320px that is about 4,100px of rows with everything open, and 1,800px with the decisions closed (both estimated from the lines). The 276 decisions' titles have 39 characters at the median and 79 at most, 47 of them with inline code.
- **What falls back to Orca's `Markdown` today,** in 14px text: 117 blocks, 57 of them for italics alone, mostly an `*Alternative:*` label, 15 numbered lists, 21 code blocks, 21 tables and 3 others.
- **Orca 1.4.323** has no italics: `Text` takes `regular`, `medium` and `semibold`. It has `Code` with `block`, and `CodeView` with `wrap`, `language` and `maxHeight`. `Table` takes plain strings and numbers as cells. The tables here have cells of up to 170 characters, many with inline code.
- **Orca's limit** of 5,000 nodes counts each string in a layout as a node too, and its limit of 512 KiB takes in every string and every component's props.
- **The panel's estimate.** `mostNodes` (800) decides which proposal is drawn whole. `proseNodes()` counts every span as bold and as code, so it gives a design about 1.6 times the nodes it draws. 32 of the 40 designs pass 800. With every design drawn in rows, the whole page takes 1,997 nodes and about 130 KB at most, in Orca's count. The page alone takes about 150, and the longest Sessions footer 2,061.
- `show-proposal-view` kept 800 because several changes could be open in one list. Since `simplify-change-list`, only a change's page shows its artifacts, one change at a time.

## Goals / Non-Goals

**Goals:**
- One set of parts for both files. What a design adds is its decisions and its button.
- No design of this repository's archive is drawn whole.
- The Proposal view stays as it is, but for italics, numbered lists and code blocks.

**Non-Goals:**
- Reading or drawing spec files. The parts take a file from a fixed list, and a change's several spec files need another shape.
- Special forms inside a design's other sections, such as a row for each risk with its mitigation. They read well as a list.
- Splitting `src/widgets/changes/` and `src/entities/change/` into subfolders, though both have more files than CLAUDE.md's rule 5 allows. It would move every file of both in a change about something else.

## Decisions

### Decisions are rows that start closed

The person agreed to this while exploring. The titles together say what was decided in about one panel's height, and the person opens those they doubt. The sections stay open at first, as a proposal's do, so Context, goals and risks are read without a press.

Only `###` headings in a section titled "Decisions" (in any case) become rows, as only "Capabilities" is special in a proposal. OpenSpec's template names that section but no form for what is in it, so a design without such headings shows its text as it is.

- *Alternative:* everything open, as in a proposal. It is one rule for both files, but seven decisions fill four panels' heights, and the titles are lost between them.
- *Alternative:* a row for every `###` heading of any section. All 276 of this repository are under "Decisions", and under "Goals / Non-Goals" a closed row would hide what should be read first.

### One module of blocks, and a parser for each file

`src/shared/openspec/markdown.ts` takes over what `proposal.ts` has for any file: comments, link addresses, spans, blocks and `splitAt()`. `proposal.ts` keeps `parseProposal()` and its capabilities, and a new `design.ts` has `parseDesign()`:

```ts
type Decision = { title: string; blocks: Block[] }
type DesignSection = { title: string; blocks: Block[]; decisions?: Decision[] } // blocks: what comes before the first decision
type Design = { intro: Block[]; sections: DesignSection[]; text: string; whole: boolean } // text and whole as in Proposal
```

A decision's title is plain text, as a section's is: the row is a `treeNode()`, whose label is a string, and a task's text drops its marks too. Three additions to spans and blocks, for both files:

- **Italics:** `Span` gets `em?: true`. The parser already finds the pairs of single marks, and hands their paragraph over. Now it marks what is between them. Marks that overlap, and three signs at once, still go to `Markdown`.
- **Numbers:** a `list` gets `start?: number`, set for a numbered one.
- **Code:** a new block, `{ kind: 'code'; content: string; language?: string }`, for a fenced one, its content without the fences and the item's indent. A list may hold one under an item, where until now it made the whole list a `markdown` block. A block without a closing fence goes to the end of its section, as Markdown has it.

- *Alternative:* one `parseDocument()` with a flag for the file. Capabilities and decisions share no code, so the flag would choose between two functions.

### Two requests for either file

`openspec.document` and `openspec.openDocument` replace the proposal's two. Both take `{ key, document }`, where `document` is `'proposal'` or `'design'`. A constant in `src/shared/openspec/protocol.ts` pairs each with its file name and the word for it in the panel's texts:

```ts
const documentFiles = { proposal: 'proposal.md', design: 'design.md' } as const
```

The worker refuses any other value with `invalid_params`, looked up with `Object.hasOwn()`, so no text of the panel becomes part of a path. The rest stays as it is: `changeFolder()` finds the folder, links aren't followed, the answer has at most 65,536 characters and names its workspace, and opening is refused once Orca has focused another worktree. The answers are `document`, `too-long` and `no-document`.

Panel and worker come in one version, so nothing calls the old names.

- *Alternative:* `openspec.design` and `openspec.openDesign` beside the proposal's. Two more handlers that differ in one word, and a third pair once another file shows.
- *Alternative:* both texts in one answer. The design would be read for each Proposal view, and either file's edit would send both.

### The reads follow the change and the file

`proposals.ts` becomes `documents.ts`, with the same functions for either file: `noteDocumentView(change, document)`, `refreshDocuments()`, `staleDocuments()`, `retryDocuments()`, `documentOf(key, document)`, `openDocument(key, document)`, `forgetDocuments()` and `moveDocuments(from, to)`, which moves both. State is kept by `<document>\n<key>`. A file is read again when the change's last-modified time or the status of that file's own artifact differs from its last read. The rules of `show-proposal-view` stay: an answer that finds the same text sets no atom, only the newest answer lands, and a failed read is made again after the next reload.

The samples' designs go in `sample-designs.ts`, one for each of the seven sample changes whose design is done.

### What the two views share is one file

- **`document-view.tsx`** draws what is the same: the muted lines in a file's place and over it, a file drawn whole, the sections as branches, and the button that opens the file (`openDocumentButton()`). A view gives it the parsed file, how each section's rows are drawn, and its item count.
- **`proposal-view.tsx`** keeps the capabilities and `sectionsToggle()`.
- **`design-view.tsx`** has the decisions and `designToggle()`.

A decision is a `treeNode()` branch inside its section's, keyed `<id>-decision-<change>:<n>:<i>`, with `wrap`, so a long title shows whole with the chevron level with its first line. The design's sections have keys of their own, `<id>-design-section-…`, so Orca takes no row of one view for one of the other. The last open decision draws no divider of its own, as its section's follows, the way the last phase of a Spent view does. A title over 200 characters is cut in the names of buttons, as a section's is, and over 1,000 in its row.

### The button steps as the groups button does

`designToggle()` works out its next step from the rows as they show: any section closed → the sections alone; all of them open and a decision closed → everything; everything open → nothing. This is `groupsToggle()`'s order, with the outline of titles in the place of the current group, and the state the view starts in is one of the three. A press records a choice for every section and decision that has something in it, in one write.

- *Alternative:* two states, all and nothing, as the proposal's. The outline, which the view starts with, could then be had back only by closing each decision by hand.

### Choices in `ChangeMemory.design`

`design?: Record<string, boolean>` holds the sections by `<title>\n<index>`, as `sections` does for a proposal, and the decisions by their section's id, then `\n<title>\n<index>`. A title holds no line break, so the two forms can't be taken for each other. No entry means open for a section and closed for a decision. `compact()` takes the field in, and `forgetGone()` and `movePage()` then treat it as the rest. The memory's `version` stays 1, as an older panel ignores the field.

`sections` stays the proposal's, so nobody loses what they collapsed.

### Text in the panel's size

`prose()` draws the three additions:

- **Italics** as `Text` in `medium`. In a bold text they stay bold.
- **A number** in the bullet's place, muted, with a dot, in a box as wide as the list's last number needs: `markWidth` for one digit, and 8px more for each further one. What is under the item starts where its text does.
- **A code block** as Orca's `CodeView`, without `wrap` and with the block's language. Its text is 12px, as `Code` is everywhere, and Orca colors it where it knows the language: 10 of the archive's 21 blocks are TypeScript or JSON, and the others name no language or `text`. The archive's code lines have 62 characters at the median and 100 at the 90th percentile, and about 45 fit at 320px: a longer one scrolls sideways, to its end. `maxHeight` is `lg`, the most there is, so a block of more than about 24 lines scrolls inside itself; one of the 21 has more. A language's name that Orca doesn't take, such as `{.python}`, is left out.

- *Alternative:* `<Code block>`. It shows a block of any height whole, with less space between its lines, but takes text alone, so it has no colors.
- *Alternative:* `CodeView` with `wrap`. It needs no scrolling, but at 280px it makes eleven lines of four, and the lines are no longer the file's.

Muted text was the other choice for italics, as most of them label an alternative that was turned down. But emphasis that shows weaker than the text around it is wrong for every other use.

### One count, closer to what is drawn, and a limit for a page

`proseNodes()` counts what `prose()` draws: a row's four nodes, one for each string, one more for each code, one for each bold or italic run, three for a bullet or a number, and one for each 100 characters of a row's text, which keeps to the byte limit. By that count the archive's largest design takes 2,130 with its decisions as rows, where today's count gives 3,165.

`mostNodes` goes from 800 to 2,500, for both files: with the page's 150 and the longest footer's 2,061 that makes about 4,700 of 5,000. It is counted with everything open, whatever is, so no press can change a file from rows to one text.

- *Alternative:* leave the count and set 2,800. The archive's largest design would still be drawn whole.
- *Alternative:* count what the footer takes at the time. A chat that starts would then turn a design's rows into one text while it is being read.

## Risks / Trade-offs

- [A code block's long lines are cut at the panel's edge until the person scrolls it, and nothing in a picture shows that it scrolls] → Accepted: the person chose it over wrapped lines. The lines stay as the file has them.
- [Moving the parser and renaming the requests touches code that works] → Both moves come first, each on its own, with the Proposal view's tests passing but for the names.
- [More is parsed by our own code, so more could be read otherwise than Markdown reads it] → As before, any sign it doesn't know sends the block to `Markdown`. A test runs every `design.md` of this repository through the parser and checks that no word goes missing, and which blocks still go to `Markdown`.
- [A closed decision hides a mistake from a person who only scans the titles] → Accepted: the row of "Decisions" says how many there are, and one press opens them all.
- [An agent that rewords a decision's title closes it, as the choice goes by the title] → Accepted, as for groups and sections. The choice for the old title stays until the change is forgotten, a few bytes each.
- [2,000 nodes are drawn again each second while a session's dot pulses] → Orca gets the same tree but for one image. The file is parsed once, as its answer lands. Checked live with the archive's largest design, all of it open.

## Migration Plan

Nothing to migrate: the new memory field is optional, and the requests are between two parts of one version.
