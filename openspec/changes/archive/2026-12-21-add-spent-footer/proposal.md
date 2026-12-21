# Proposal

## Why

A change's Spent view splits its busy time or cost by phase and item, but says little about the change as a whole. The one row about it, the wall time, looks like one more item of the last phase. The view doesn't show which models did the work, what kind of token made the cost, or in which phase the time went by without the agent working, though the panel already receives the data for all three.

This behavior is already in place on this branch, not yet committed, and was built without a change. This change records it in the specs and design.

## What Changes

- The Spent view ends with a footer about the whole change, under a divider that runs across the view. The last phase, while open, no longer ends with a divider of its own: the footer's ends it.
- The footer holds three branches, drawn as the phases are, collapsed until the person opens them, each choice remembered with the change's others:
  - **Models:** a row for each model, effort and speed the change's requests ran on, with how many requests, and its output tokens, or its cost while rows show costs, and its share of them;
  - **Tokens:** the change's cost by kind of token, cache reads, cache writes, thinking, answers and input, whatever rows show;
  - **Wall time:** the row that was there, now with how much of it the agent worked ("43% busy"), which opens to show each phase's wall time and busy time.
- Models and Tokens are left out for a change whose log records no requests.
- A file's row in a phase starts with a bullet, however the file was written, in place of "+" for created and "~" for edited. The text after its name still says which.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the Spent view's footer and its three branches, how token counts read, and the footer's remembered choices are new; "Spent view", "Spent items", "Dividers under open groups and phases" and "Wall time in the Spent view" change; "Artifact item marks" goes.
- `change-page`: "Spent view on a change's page" shares the footer's open branches with the list, and ends an open wall time with a divider, as the page has none of its own.
- `panel-data`: a phase's wall time, which the time breakdown already holds and no spec covers.

## Impact

- Already in place: `src/widgets/changes/spent-view.tsx` (`spentFooter()`, `modelsPart()`, `tokensPart()`, `wallPart()`), `src/widgets/changes/state.ts` (`footerChoices`, `chooseFooter()`), `src/widgets/changes/list.tsx` (the count of what a Spent view draws), `src/widgets/changes/details.tsx`, `src/entities/change/memory.ts` (`footer`), `src/entities/change/samples.ts` (usage by kind of token), `src/shared/openspec/timing.ts` (`tokensText()`), `src/shared/ui/tree.tsx` (`endDivider()`, the bullet), their tests, and `CLAUDE.md`.
- Left to do: tests for the scenarios that have none yet, a look at the footer at narrow widths, and a changeset.
- No worker or protocol change, no manifest change, no new dependency. `pnpm run timing` prints what it did.
- **Not covered:** time by model, which the log doesn't record; sessions and days, which would need a worker change and say little, as most logs hold one session; the "Expand all phases" button, which still opens only phases.
