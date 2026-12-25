# Proposal

## Why

A change's proposal is what a person reviews before an agent starts work, but the panel shows only "Proposal will show here." in its place. To review one, the person has to leave the panel and find the file, although the Artifacts row already has an entry for it.

## What Changes

- The Proposal entry of a change's Artifacts row shows the change's proposal, in the list and on the change's page alike, in place of the placeholder line.
- Each `##` section of the file is a row that folds, drawn as a task group is, with the number of its list's items at its end. Every section starts open, Impact too: 16 of this repository's 38 archived proposals say there what the change doesn't cover. A section the person collapses stays collapsed, and the button at the strip's end collapses or opens them all, as it does for task groups and phases.
- The text shows in the size of the panel's other rows, with bold text and inline code as such, and "BREAKING" in the danger color.
- What the panel can't draw at that size, such as a table, a code block, a numbered list or a link, shows through Orca's own Markdown component, whole but in larger text.
- Capabilities show a row for each one, its name with a "New" or "Modified" badge, and what the proposal says of it under the name. A bare "None." is left out, and a reason after it shows.
- While the Proposal view shows, the Artifacts row ends with a button that opens the change's `proposal.md` in an editor tab of Orca.
- The proposal is read on its own, only while it shows, and again once a file of the change changes, so an agent's edits show without a press on Refresh.
- The sample changes have proposals of their own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: new requirements for the Proposal view, its text, its capabilities, its sections' choices, when it is read, and the button that opens its file. "Change views" and "Artifacts row" no longer promise a placeholder for the proposal.
- `panel-data`: new requirements for where a change's proposal is read from, and for one that is too long.
- `change-page`: "Change page content" shows the proposal in place of its placeholder, and "Choices that follow a change" takes in the proposal's sections.

## Impact

- `src/shared/openspec/`: a parser for a proposal's text, and two requests between panel and worker, one that reads a proposal and one that opens it.
- `src/openspec-reader/scan.ts` and `src/worker.ts`: the read, by the same rules as a change's time (only the changes' own folders, no links), and the call of Orca's `editor.open`.
- `src/entities/change/`: the proposals read, when they are read again, the sections' choices, and the samples' proposals.
- `src/widgets/changes/` and `src/shared/ui/`: the view, the text it draws, the button, and the view's part in the count that keeps a layout within Orca's size limit.
- `src/panel.check.ts`, `README.md`, `CLAUDE.md` and a changeset.
- No new dependency and no new permission: `editor.open` needs `workspace:write`, which the plugin has, and Orca 1.4.247, older than the 1.4.260 the plugin asks for.
- **Not covered:**
  - The Specs and Design views, which keep their placeholders. About a third of this repository's designs have tables, code blocks or numbered lists, so their view needs a decision of its own.
  - A way from a capability to its spec, as the Specs tab shows nothing yet.
  - Editing, commenting on or approving a proposal from the panel.
  - A smaller size for Orca's Markdown component, which only Orca can add.
