# Design

## Context

See proposal.md for why. The code is already in place on this branch, not yet committed. This records the choices it made.

The worker answers `openspec.timing` with a change's `TimingBreakdown` (`src/shared/openspec/timing.ts`). It already holds all the footer shows: `use`, the change's requests and tokens summed by model, effort and speed, `pricedCost`, `wallMs`, and each phase's `ms` and `wallMs`. The panel drew only the phases, their items and the change's wall time from it.

Two limits shape the footer:
- A timing log records tokens by model, but working time only by line, and a line's requests can run on several models. There is no time by model to show.
- Orca refuses a layout of more than 5,000 nodes, so what a Spent view can draw is counted before "expand all" expands the list (`countThatFit()`).

## Goals / Non-Goals

**Goals:**
- Facts about the whole change, from what the panel already reads.
- One way to draw the footer's branches, so a further one is only data.

**Non-Goals:**
- A worker or protocol change, or a change to `pnpm run timing`.
- Splitting time by model by some estimate.

## Decisions

### The branches are data, drawn by one function

`modelsPart()`, `tokensPart()` and `wallPart()` (`src/widgets/changes/spent-view.tsx`) each return a `FooterPart`: a name, what comes after it, an amount, what its shares are of, and its leaves. `spentFooter()` draws them all with `treeNode()`, as the phases are drawn, so chevrons, guides, dividers and amounts line up with the rows above.

- *Alternative:* a function drawing each branch. Models was first built so, and the other two would have copied its 90 lines.

### Output tokens stand in for time by model

While rows show busy times, a model's row shows its output tokens and its share of them, and the "Models" row says "output tokens", so the figures don't read as times. While rows show costs it shows its cost.

- *Alternative:* each line's working time given to the model with the most output on it. It would look as exact as the times around it, and be a guess on every line that ran on two models.

### Tokens are always split by cost

Cache reads are about 98% of a change's tokens and the cheapest: in the archived `add-tree-guides`, 53M of 54M tokens, but 40% of the cost. A split by count would show one full line and four empty ones, so "Tokens" splits the cost, whatever rows show, with the count after each name. Without any price, it falls back to counts.

Each kind is priced by passing `costOf()` a usage row that holds that kind alone, so the prices stay in `rates.ts`. Thinking is part of the output and priced as it is, so "Answers" is the output less the thinking, and the kinds add up to `pricedCost`.

A kind under 0.5% is left out. With the prompt cache in use, that is the uncached input, a few hundred tokens a change.

### The panel prices the rows

The panel calls `costOf()` on the breakdown's `use` rows itself. The worker prices the breakdown with the same function from the same file, so the two agree, and the answer doesn't grow.

- *Alternative:* the worker adds a cost to each row and each kind. That changes the protocol for figures the panel can work out from what it has.

This needs the sample changes' usage to be priced as their costs say. `withRows()` (`src/entities/change/samples.ts`) now makes up cache tokens until it is, and a sample change's rows are its phases' added up.

### The wall time is a branch too

Its row keeps its place, last, and its time shows whatever rows show. As a branch it ends in the column of the other amounts, where it had ended at the right edge for a while: its rows have lines, and the row over them would have stood out of line.

### One divider where two would meet

The last phase draws none, as the footer's follows it. The wall time, last in the footer, draws none in the list, where the change's own divider follows, and draws one on a page, which has none. `changeDetails()` already had `closed` to say which, for the last task group, and passes it on.

### The choices are kept in one map

`ChangeMemory.footer` maps a branch's id (`models`, `tokens`, `wall`) to whether it is open, as `phases` does for the phases, and is compacted and forgotten with the change's other choices. They aren't kept in `phases`: a phase's name comes from the log, and the phases button writes a choice for each phase.

### One bullet for files

`LeafMark` has one mark, a bullet, for every leaf that isn't a task, and `blank`. The three marks by how a file was written are gone, as the row says it in words.

## Risks / Trade-offs

- [A long path hides "· created" or "· edited", which end the same line and are cut first, and the mark no longer says it] → Accepted: the panel can be widened. Shortening the path instead would keep the word in view, and is left for later.
- [Costs show while the person chose times] → Only under "Tokens", with a "$" on each, and the change's progress row always shows its cost beside its time.
- [More rows for each Spent view] → `spentViewNodes()` counts the footer: its divider, its three branches, and each open one's leaves. The test of a hundred Spent views opens all three on each and stays under the limit.
- [The bullet is small and faint at 12px] → It only marks where a row starts. A heavier character is a change of one character in `src/shared/ui/tree.tsx`.
