# Tasks

## 1. Parsing a proposal

- [x] 1.1 Add `parseProposal()` and its types to a new `src/shared/openspec/proposal.ts` for sections, the intro, comments and code fences, as design.md's step 1 says, and export them from the folder's `index.ts`. Verify with `proposal.test.ts` on change-list's "Proposal view" scenarios: a section the schema doesn't name, no sections, a heading inside a code block, a section with only a comment
- [x] 1.2 Parse blocks and spans (steps 2 and 3): text, headings, lists with nested lists and further paragraphs, bold and code, and `markdown` for a block with any other sign. Verify with tests on "A proposal's text" and "Other Markdown in a proposal", with one case for each sign design.md lists, and for `2 * 3`, `snake_case_name` and `archive/<name>` as text
- [x] 1.3 Parse the capabilities, one item at a time, with "None" alone left out and a reason kept. Verify with tests on "Capabilities in a proposal" and "Kinds of capability a proposal has none of", and on a capability whose text holds a link
- [x] 1.4 Add a test that runs `parseProposal()` over every `proposal.md` under `openspec/changes/`. Verify that every word of each file but its headings and comments is in the result, that each capability of a file has its row, and that no block of the 38 proposals archived before this change is `markdown`

## 2. Worker requests

- [x] 2.1 Declare `openspec.proposal` and `openspec.openProposal` with their answers in `src/shared/openspec/protocol.ts`, as design.md describes. Verify with `pnpm run typecheck`
- [x] 2.2 Take the look for a change's folder out of `readTiming()` into `changeFolder(changesDir, key)` in `src/openspec-reader/scan.ts`, and add `readProposal()` on it. Verify with `scan.test.ts` on panel-data's "Reading one change's proposal" and "Length of a proposal": an active and an archived change, a missing file, a link, `../specs`, `archive`, and 65,536 and 65,537 characters; `readTiming()`'s tests pass untouched
- [x] 2.3 Handle both requests in `src/worker.ts`; `openspec.openProposal` calls `editor.open` with a path built from the folder found, and rejects with a readable message without a regular `proposal.md`. Verify with worker tests that `../specs` and a link never reach `editor.open`, and live with `orca plugin dev request` on an active and an archived change of this repository
- [x] 2.4 Describe both requests in CLAUDE.md's "Data" bullet. Verify that it names every request that `src/worker.ts` handles

## 3. Panel data and choices

- [x] 3.1 Move `isForAnotherWorktree()` and `reasonOf()` from `src/entities/change/data.ts` to a new `worktree.ts` beside it. Verify with `pnpm run lint` and the existing tests, untouched
- [x] 3.2 Add `src/entities/change/proposals.ts` with the proposals read, `noteProposalView()`, `refreshProposals()`, `staleProposals()` and `proposalOf()`, called from the heartbeat, `readShown()` and `startDrawing()`, and cleared by `forgetWorktree()`. Leave `openspec.proposal` out of `changeRequests()` in `src/testing/panel.ts`, with a helper of its own. Verify with heartbeat tests on every scenario of change-list's "Reading a change's proposal", and that a read that finds the same text draws nothing
- [x] 3.3 Add `openProposal()` and the reason it last failed for, cleared by the next press and once the view is no longer drawn. Verify with tests on "A proposal's file that can't be opened"
- [x] 3.4 Add `sections` to `ChangeMemory`, with its choice function and its derived atom in `src/widgets/changes/state.ts`. Verify with `memory.test.ts` and tests on "Remembered section choices", with `remount()` for a hidden panel and a restart
- [x] 3.5 Move a proposal along with its page in `followChange()`. Verify with a test on change-page's "Choices that follow a change", scenario "The Proposal view"
- [x] 3.6 Add a proposal for each of the nine sample changes in `src/entities/change/sample-proposals.ts`, with the looks panel-data's "Sample changes' proposals" asks for. Verify with `samples.test.ts` that every sample change whose proposal is done has one, and that showing it makes no request
- [x] 3.7 Update CLAUDE.md's "Reading", "Memory" and `src/entities/change/` texts for the proposals. Verify that they name `proposals.ts`, `worktree.ts` and `sections`

## 4. The Proposal view

- [x] 4.1 Add `prose()` and its count of nodes in a new `src/shared/ui/prose.tsx`: text, headings, bullets, nested items, bold, code, "BREAKING" in the danger tone, and `Markdown`. Verify with `prose.test.tsx` on "A proposal's text" and "Breaking changes in a proposal", and that the count is never under the nodes drawn
- [x] 4.2 Add `proposalView()` in `src/widgets/changes/proposal-view.tsx`, with its sections, counts and capabilities, and draw it in `changeDetails()` in place of the placeholder, which Specs and Design keep. Verify with tests on "Proposal view", "Item count of a proposal's section", "Capabilities in a proposal", "Opening and closing a proposal's sections" and "A change without a proposal", and on the modified "Change views" and "Artifacts row"; update the tests that expect "Proposal will show here."
- [x] 4.3 Add scenarios to `src/panel.check.ts`: the view in the list and on a change's page, on the sample proposal with every kind of part, one with a table and a link, and one not read yet (a check has no heartbeat, so a worktree's proposal is never read in one). Verify with `pnpm run check`, then with shots at 220px and 280px in light and dark (Orca's window has to be hidden for these, so ask the person first): bullets, badges and code keep the lines even, long paths wrap within the panel, and guides line up with the groups'. Look at this change's own proposal in the live panel. Settle design.md's open points from them
- [x] 4.4 End the Artifacts row with the button that opens the file, or its empty place, and show the line for a file that can't be opened. Verify with tests on "Opening a proposal's file", and in shots that the entries stay where they are from Proposal to Design
- [x] 4.5 Show the view on a change's page from its left edge. Verify with `page-parts.test.tsx` on change-page's "Change page content", scenario "Artifacts on the page"
- [x] 4.6 Draw a proposal over 800 nodes as one `Markdown`, and count the Proposal view in `countThatFit()`, 800 for one not read yet, a `Markdown` as one for each 100 characters. Verify with tests on "A proposal of many parts": 2,000 items, and 100 changes on their Proposal view before and after their proposals land, whose layouts stay within Orca's limits
- [x] 4.7 Describe the view in CLAUDE.md (`src/widgets/changes/`, `src/shared/`, "Orca limits" with the sizes of `Markdown`) and in the README's list of what the panel shows, and add a changeset with `pnpm changeset`, a minor one. Verify that `pnpm run lint` passes and that the changeset names what a person sees
- [x] 4.8 End the artifact strip with `sectionsToggle()`, a button that collapses or opens every section, while the Proposal view shows. Verify with tests on "Sections button", and in a shot of the live panel

## 5. Integration checks

- [x] 5.1 Run `pnpm run types`, `typecheck`, `lint`, `test`, `check` and `validate`; all pass
- [x] 5.2 With `pnpm run dev` and this worktree focused, show this change's proposal in the list and on its page, edit `proposal.md` and see the edit within a few seconds, collapse a section and reopen the panel, and open the file with the button, for an active and an archived change
- [x] 5.3 Run `openspec validate show-proposal-view --strict`; it passes

## 6. Fixes from the review

- [x] 6.1 Keep every word of a proposal: a comment inside a paragraph ends in it, and a line is a link's address only where a link names it. Verify with `proposal.test.ts` on "Signs in a proposal that look like Markdown's"
- [x] 6.2 Draw a proposal whole, as it is written, where its addresses would make it longer than one `Markdown` takes. Verify with tests on panel-data's "Many links to one long address", in the parser and mounted
- [x] 6.3 Read a capability's name in bold or without marks, and keep the heading over what is left under it. Verify with tests on "Capabilities written another way"
- [x] 6.4 Read a proposal again after a read that failed, and say so over an older one; read it again under a followed change's new key. Verify with heartbeat tests on "A proposal that can't be read", and with a page that follows its change to an archived one read before
- [x] 6.5 Drop the failure of a press made in another worktree, and have the worker refuse to open a file for a worktree that Orca no longer shows. Verify with tests on "Another worktree focused meanwhile", in the panel and in the worker

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it is reviewed.
- Take a new `images/panel.png` for the README if the person wants the view in it.
