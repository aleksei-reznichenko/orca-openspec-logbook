# Tasks

## 1. Pictures first

- [x] 1.1 In a copy of the plugin outside the repository, draw a long decision title in a `treeNode()` with `wrap` inside a section's branch, an italic label as `medium` text beside regular and bold, a numbered list of 10 items with number boxes, and the same code block, with a line of 100 characters, as `<Code block>`, as `CodeView` with `wrap` and as `Markdown`. Ask the person to hide Orca's window, then take shots at 220px and 280px in light and dark. Verify that each picture is looked at with the person, and that design.md's "Text in the panel's size" and the spec's "Code blocks in a proposal or a design" say what was chosen; if code blocks stay in `Markdown`, change the spec, the proposal and tasks 3.3 and 3.4 before going on

## 2. Shared parts, with nothing new to see

- [x] 2.1 Move what `src/shared/openspec/proposal.ts` has for any file (comments, addresses, spans, blocks, `splitAt()`) to a new `markdown.ts` beside it, with its tests. Verify that `pnpm test` passes with no test's expectation changed
- [x] 2.2 Replace `openspec.proposal` and `openspec.openProposal` with `openspec.document` and `openspec.openDocument` for `proposal` and `design`, in `protocol.ts`, `scan.ts` (`readDocument()`, `findDocument()`) and `worker.ts`, as design.md describes. Verify with `scan.test.ts` and `worker.test.ts` on panel-data's "Reading one change's design", "Files of a change that the panel can ask for" and "Length of a design", that `tasks`, `constructor` and `../../config.yaml` never reach the disk or `editor.open`, and live with `orca plugin dev request` for both files of an active and an archived change
- [x] 2.3 Turn `src/entities/change/proposals.ts` into `documents.ts`, its state kept by file and change, and `proposalRequests()` in `src/testing/` into `documentRequests()`, which `changeRequests()` leaves out. Verify that the Proposal view's heartbeat tests pass but for the names, and with a test that a Proposal view that shows never has the design read
- [x] 2.4 Take the lines in a file's place, the file drawn whole, the sections as branches and the button that opens the file out of `proposal-view.tsx` into `document-view.tsx`. Verify that `proposal-view.test.tsx` passes with its keys and texts unchanged
- [x] 2.5 Update CLAUDE.md where it names the proposal's requests, reads, view and helpers ("Commands" to "Reading"). Verify with a search that no name taken away in this group is left in `src/`, `CLAUDE.md` or `README.md`

## 3. Italics, numbers and code

- [x] 3.1 Parse italics (`em`) in `markdown.ts`, with marks that overlap and three signs at once still handed over. Verify with tests on "Italics in a proposal or a design", on `2 * 3` and `snake_case_name` as text, and on bold inside italics and italics inside bold
- [x] 3.2 Parse numbered lists (`start`), also nested in a bulleted one and the other way round. Verify with tests on "Numbered lists in a proposal or a design", on `1)` as a sign, and on a sentence that goes on with a year
- [x] 3.3 Parse fenced code blocks (`code`), also under a list's item, without fences and the item's indent. Verify with tests on "Code blocks in a proposal or a design", on a block of `~~~`, on one that is never closed, and on one that holds a line of three backticks inside four
- [x] 3.4 Draw the three in `prose()`. Verify with `prose.test.tsx` that italics are `medium`, that a list of ten has one width of number box, and that a code block keeps its lines, its indents and its language
- [x] 3.5 Have `proseNodes()` count what is drawn, each string a node, and raise `mostNodes` to 2,500, as design.md describes. Verify with tests that the count is never under the nodes drawn, in Orca's count, for every `proposal.md` and `design.md` of this repository, and that a proposal of 2,000 items is still drawn whole, with the longest Sessions footer under it and the layout within Orca's limits
- [x] 3.6 Add an italic label, a numbered list and a code block to the sample proposals. Verify with `pnpm run check`, and with shots of the Proposal view that its other text is as before
- [x] 3.7 Update CLAUDE.md ("Orca limits" and the `prose()` text) and add a changeset for proposals, a patch. Verify that `pnpm run lint` passes

## 4. A design's data and choices

- [x] 4.1 Add `parseDesign()` in a new `src/shared/openspec/design.ts`, with the decisions of its "Decisions" section. Verify with `design.test.ts` on "Design view" and "Decisions in a design", and with a test over every `design.md` of this repository: no word is missing, each `###` heading under "Decisions" is a decision, and only tables, a quote and the few blocks named in the test go to `Markdown`
- [x] 4.2 Have `documents.ts` parse and keep designs. Verify with heartbeat tests on "Reading a change's design", "A design that can't be read" and "A change without a design", and with a test on "Choices that follow a change", scenario "The Design view"
- [x] 4.3 Add `design` to `ChangeMemory`, with its choice function and its derived atom in `src/widgets/changes/state.ts`. Verify with `memory.test.ts` and tests on "Remembered design choices", with `remount()` for a hidden panel and a restart
- [x] 4.4 Add a design for each of the seven sample changes whose design is done, in a new `src/entities/change/sample-designs.ts`, with the looks that panel-data's "Sample changes' designs" asks for, and with the decisions that the samples' tasks name by number. Verify with `samples.test.ts` that each of the seven has one, the other two none, and that showing one makes no request
- [x] 4.5 Describe `design.ts`, `documents.ts`, the samples and the `design` choices in CLAUDE.md. Verify that "Reading" and "Memory" name them

## 5. The Design view

- [x] 5.1 Add `designView()` in `src/widgets/changes/design-view.tsx`, with its sections, decisions and counts, and draw it in `changeDetails()` in place of the placeholder, which Specs keeps. Verify with `design-view.test.tsx` on "Design view", "Decisions in a design", "A decision's title", "Item count of a design's section" and "Opening and closing a design's rows", and on the modified "Change views", "Artifacts row" and "Remembered view"; update the tests that expect "Design will show here."
- [x] 5.2 End the artifact strip with `designToggle()` while the Design view shows. Verify with tests on "Design button", "Design button's next step", "Design button's tooltip and name" and the modified "Sections button"
- [x] 5.3 End the Artifacts row with the button that opens `design.md`, and show the line for a file that can't be opened. Verify with tests on "Opening a design's file", "A design's file that can't be opened" and the modified "Opening a proposal's file"
- [x] 5.4 Verify "A design of many parts" with tests: the archive's largest design with everything open and the longest Sessions footer stays within Orca's limits in rows, and a design of 2,000 items is drawn whole
- [x] 5.5 Add scenarios to `src/panel.check.ts`: a sample design as it opens, one with everything open, and one not read yet. Verify with `pnpm run check`, then, once the person has hidden Orca's window, with shots at 220px and 280px in light and dark: titles wrap under their first word, chevrons are level with the first line, guides and dividers line up two levels deep, and the row's entries stay in place from Proposal to Design
- [x] 5.6 Describe the view in CLAUDE.md (`src/widgets/changes/`, "How the layout grows" if its example no longer fits) and in the README's list of what the panel shows, whose proposal entry says that the design doesn't show yet, and add a changeset, a minor one. Verify that the README names Specs alone as not shown

## 6. Integration checks

- [x] 6.1 Run `pnpm run types`, `typecheck`, `lint`, `test`, `check` and `validate`; all pass
- [x] 6.2 With `pnpm run dev` and this worktree focused, show this change's design: open a decision, edit it in `design.md` and see the edit within a few seconds with the decision still open, step the button round, reopen the panel, and open the file with the button, for an active and an archived change. Then open all of `adopt-feature-sliced-layout`'s design while a session needs the person, and see that the panel still scrolls and updates smoothly
- [x] 6.3 Run `openspec validate show-design-view --strict`; it passes

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it is reviewed.
