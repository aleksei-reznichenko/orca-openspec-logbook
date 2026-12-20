# Proposal

## Why

A change's zap button shows the Time view, but that view is only a placeholder line, "Time will show here." The timing log already holds the whole story of where a change's agent time and money went: `pnpm run timing` breaks it down by phase and by artifact and task, with each part's cost. In the panel, though, only the total and the tasks' own times show. The Time view is the place to draw that breakdown, as a tree like the task groups beside it.

## What Changes

- **A time tree in place of the placeholder.** In the list and on a change's page, the Time view shows the change's phases (explore, propose, apply, verify, archive) in the order they first started, each a branch that opens on its items: the artifacts written and the tasks ticked, in order, then "After the last of these" when time was left after its last item. Rows follow the task groups' look: chevrons, guides, marks, numbers muted.
- **One measure per row, with a bar.** Every row ends with its amount in the chosen measure and a small line filled to its share of the change's total, in the column where the task groups show their counts' lines.
- **A Busy/Cost switch.** The view starts with a row of two entries, Busy and Cost, each with the change's total ("Busy 32m", "Cost ~$17.27"), then the change's wall time. The chosen entry decides what every row of every Time view shows. The choice is remembered for the sample changes and each worktree, like the row times.
- **Cost in the panel.** A change's cost, and each phase's and item's, is the price of the tokens its log's lines record, by the same rates table as `pnpm run timing`, shown with "~" as the report shows it. A row whose requests can't all be priced shows no cost. The Cost entry is disabled for a change with nothing priced, which then shows Busy.
- **Phases open and close.** The latest phase starts open and the others collapsed. A phase the person opens or collapses stays that way, remembered with the change's other choices.
- **Read when shown.** The breakdown is read for a change only while its Time view shows, and again when its busy time changes. "Time will show here." goes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the Time view's content (switch row, phases, items, bars), its reading and failure lines, the remembered measure and phases, and "Change views" losing the Time placeholder.
- `change-page`: the page's Time view shows the same tree, sharing the choices with the list.
- `panel-data`: a change's time breakdown by phase and item, its wall time, and its cost from the logged tokens.

## Impact

- **Shared code:** the breakdown that `scripts/openspec-timing.mjs` builds by phase and item moves into `src/shared/openspec/timing.ts`, and the rates table from `scripts/openspec-rates.mjs` into `src/shared/openspec/`, so the report and the worker share both.
- **Worker and protocol:** a new request, `openspec.timing`, answering one change's breakdown by its key (`src/worker.ts`, `src/openspec-reader/`, `src/shared/openspec/protocol.ts`).
- **Panel:** the Time view in `src/widgets/changes` (`details.tsx`, `state.ts`, `list.tsx`'s `countThatFit()`), its reads in `src/entities/change` (`data.ts`, `memory.ts`: the measure per scope, open phases per change), the sample changes' breakdowns (`samples.ts`).
- **Shared UI:** `treeNode()` gains a leaf mark other than done/not done; `src/shared/ui/progress.tsx` gains a share line with its own accessible label.
- **Docs:** `CLAUDE.md`'s timing and memory notes.
- **Out of scope:** sessions and models as rows, token counts in the panel, cost in the Tasks view's row times, and the Proposal, Specs and Design views.
