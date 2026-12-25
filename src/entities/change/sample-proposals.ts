import type { Proposal } from '../../shared/openspec'
import { parseProposal } from '../../shared/openspec'

/**
 * The `proposal.md` of each sample change, by the change's key. Among them they hold each way a proposal's parts
 * draw: `add-data-worker` names new and modified capabilities and a breaking change, with items under items;
 * `update-readme` gives a reason for having no capability, and `2026-12-09-try-html-panel` none; and
 * `2026-12-08-note-panel-limits` has a table, a link and a section that the schema doesn't name.
 */
const texts: Readonly<Record<string, string>> = {
  'add-view-switcher': `# Proposal

## Why

The panel shows only the active changes. What was archived, and what the specs say today, can be read only in the files.

## What Changes

- A row of tabs under the header switches between **Changes**, **Archive** and **Specs**.
- The view chosen last shows again when the panel is opened.

## Capabilities

### New Capabilities

- \`view-switcher\`: the views the panel has, and how the person moves between them

### Modified Capabilities

None.

## Impact

- \`src/panel.tsx\`: the tabs, and a view for each.
`,
  'add-openspec-panel': `# Proposal

## Why

Orca has no view of a worktree's OpenSpec changes. A person who follows an agent's work has to open \`tasks.md\` again and again to see how far it is.

## What Changes

- Add an Orca plugin with one panel, **OpenSpec**, in the right sidebar.
- The panel has a header that stays in place, with its title and a Refresh button, above a body that scrolls.
- The body says that there is nothing to show yet: a later change loads the worktree's changes.

## Capabilities

### New Capabilities

- \`sidebar-panel\`: the panel's place in Orca, its header, its Refresh button and its empty state

### Modified Capabilities

None.

## Impact

- New at the repository's root: \`orca-plugin.json\`, \`src/panel.tsx\` and its tests.
- **Not covered:** reading any file. The plugin asks for no access.
`,
  'add-data-worker': `# Proposal

## Why

The panel shows sample changes. An Orca panel can't read files, so the worktree's own changes need a worker, which can.

## What Changes

- **Worker.** The plugin gets a worker that reads the focused worktree's changes, their artifacts and their tasks:
  - each \`## \` heading of \`tasks.md\` starts a group;
  - a skipped artifact comes through as \`skipped\`.
- **Refresh.** The button loads the changes again, and shows why when it can't.
- **BREAKING:** the plugin runs as a \`trusted-worker\`, so Orca asks the person to approve it before it loads.
- The sample changes go.

## Capabilities

### New Capabilities

- \`panel-data\`: where the panel's changes come from, when they are read, and what shows when they can't be

### Modified Capabilities

- \`sidebar-panel\`:
  - **"Refresh button"**: it loads the changes, and spins until they land.
  - **"Empty state"**: it shows only for a worktree without changes.

## Impact

- \`src/worker.ts\` (new), \`src/panel.tsx\` and \`orca-plugin.json\`.
- The worker runs the \`openspec\` CLI, which has to be installed.
- **Not covered:** watching the files. The person presses Refresh.
`,
  'show-change-time': `# Proposal

## Why

A change's row says how many tasks are done, not how long the agent worked on them. The timing hook already logs that in the change's \`timing.jsonl\`.

## What Changes

- **Busy time.** The row under a change's progress line starts with the time the agent worked on it, such as "1h 13m".
- **Without a log**, it shows a rough span in days since the change was created, such as "~3d".
- The panel and \`pnpm run timing\` count the time with the same code, so they always agree.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- \`change-list\`: a new requirement for the time a change's row shows
- \`panel-data\`: a new requirement for where a change's busy time comes from

## Impact

- \`src/shared/openspec/timing.ts\` (new), which the worker and the report share.
- **Not covered:** the time of each task, and what the requests cost.
`,
  'update-readme': `# Proposal

## Why

The README describes a panel with an empty body. People who find the plugin can't tell what it shows.

## What Changes

- Add a screenshot of the panel.
- List the panel's views, named as the panel names them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The panel behaves as before, so the change sets \`skip_specs: true\`.

## Impact

Only \`README.md\` and \`images/panel.png\`.
`,
  'archive/2026-12-11-pin-header-and-scroll-body': `# Proposal

## Why

With more changes than fit, the whole panel scrolls, and the header with the Refresh button goes out of view.

## What Changes

- The header stays in place, and the changes scroll under it.
- The list keeps its place when a reload brings new changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- \`sidebar-panel\`: "Header" now stays in place while the body scrolls

## Impact

- The layout in \`src/panel.tsx\`, and a test that fails if the header moves inside the body.
`,
  'archive/2026-12-10-show-archive-dates': `# Proposal

## Why

An archived change is named by its folder, such as \`2026-12-10-show-archive-dates\`, so in a narrow panel the date takes the room of the name.

## What Changes

- The row shows the date apart from the name, as Orca writes its own: "Dec 10".
- The year shows only when it isn't the current one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- \`change-list\`: a new requirement for an archived change's date

## Impact

- The archived changes' rows, and their tests in a pinned time zone.
`,
  'archive/2026-12-09-try-html-panel': `# Proposal

## Why

Orca can draw a panel from its own components or from HTML. HTML would allow any layout, if it can follow Orca's theme.

## What Changes

- Draw the change list once as an \`html\` panel, next to the one made of components.
- Compare the two in light and dark themes, and keep one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

A trial: nothing of it ships unless the HTML panel wins.
`,
  'archive/2026-12-08-note-panel-limits': `# Proposal

## Why

Orca refuses a layout that is too large, and the panel then keeps showing the last one. The limits are in Orca's code, and nobody wrote down which ones the panel can reach.

## What Changes

- Write the limits down in \`CLAUDE.md\`, as Orca's sources have them:

| Limit | Value |
| --- | --- |
| Nodes in a layout | 5,000 |
| Characters in a text | 16,384 |
| Depth of a layout | 64 |

They are described in [Orca's guide to plugins](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

Documentation alone.

## Open Questions

- Does a hidden panel count toward the same limits?
`,
}

/** The sample changes' proposals, by the change's key, with their texts as they are written. */
export const sampleProposals: Readonly<Record<string, { text: string; proposal: Proposal }>> = Object.fromEntries(
  Object.entries(texts).map(([key, text]) => [key, { text, proposal: parseProposal(text) }])
)
