# Proposal

## Why

A change's design holds the choices a person should question before an agent builds them, but the panel shows only "Design will show here." in its place. The proposal can already be reviewed on the change's page, so the design is the next file that still sends the person out of the panel.

## What Changes

- The Design entry of a change's Artifacts row shows the change's design in place of the placeholder line.
- Each `##` section is a row that folds, open at first, as in the Proposal view.
- Each `###` heading under "Decisions" is a row of its own, with its whole title, and starts collapsed. Decisions make up about 65% of a design's text, with 7 of them in the median one of this repository, so the person first sees what was decided and opens the ones to check.
- The button at the strip's end steps through three states: the sections open with their decisions collapsed, everything open, and everything collapsed.
- The Artifacts row ends with a button that opens `design.md` in an editor tab of Orca, as it does for the proposal.
- The design is read only while it shows, and again once a file of the change changes, so an agent's edits show without a press on Refresh.
- Italics, numbered lists and code blocks show in the size of the panel's other rows, in proposals too. Until now a paragraph or list with one of them showed in Orca's larger Markdown text. Italics show in a medium weight, as Orca's text has no italics.
- A proposal or design with many parts keeps its rows. The limit past which the panel draws one whole, without rows, was set while several changes could show theirs in one list. It would catch 32 of this repository's 40 archived designs.
- The sample changes whose design is done have designs of their own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-page`: new requirements for the Design view, its decisions, its button, its remembered choices, when it is read, and the button that opens its file, and for italics, numbered lists and code blocks in both files. "Change views", "Artifacts row", "Remembered view", "Sections button", "Opening a proposal's file" and "Other Markdown in a proposal" no longer describe the placeholder or the larger text, and "Choices that follow a change" takes in the design's rows.
- `panel-data`: new requirements for where a change's design is read from, for one that is too long, and for the sample changes' designs.

## Impact

- `src/shared/openspec/`: the parser of blocks moves out of `proposal.ts` for both files to use, and learns italics, numbered lists and code blocks; a parser for a design's decisions; the two requests for a proposal become two for either file.
- `src/openspec-reader/scan.ts` and `src/worker.ts`: the read and the opening of either file, chosen from a fixed list of two and never by a path.
- `src/entities/change/`: the reads, the remembered choices and the samples, for both files.
- `src/widgets/changes/` and `src/shared/ui/`: the view, what it shares with the Proposal view, the text both draw, and the count that keeps a layout within Orca's limits.
- `src/panel.check.ts`, `README.md`, `CLAUDE.md` and a changeset.
- No new dependency and no new permission.
- **Not covered:**
  - The Specs view, which keeps its placeholder. A change has several spec files, so it needs a change of its own.
  - Tables at the size of the other rows. Their cells hold code and up to 170 characters, and Orca's `Table` takes plain text only, so they stay in Orca's Markdown.
  - Editing, commenting on or approving a design from the panel.
