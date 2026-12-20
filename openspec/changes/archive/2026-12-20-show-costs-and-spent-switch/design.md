# Design

## Context

This change is written after the fact: the code and tests it describes are already in the working tree of `aleksei-reznichenko/ui-improvements` (see proposal.md, Why). Before it, a cost existed only in a change's time breakdown (`openspec.timing`), read while its Spent view showed; the changes' own read (`openspec.changes`) carried busy times alone. What rows showed at their end was a flag per set of changes (`rowTimes`), and the Spent view's Busy/Cost measure another (`measure`).

## Goals / Non-Goals

**Goals:**
- One place decides whether amounts show as times or costs: the Spent cells' button.
- Every cost the panel shows comes from the same prices as `pnpm run timing` and the Spent view.

**Non-Goals:**
- No new cost cell: the cost rides on the Spent cell, as an addition or, while rows show costs, its value.
- `pnpm run timing` keeps its own format, cents and "~" included.

## Decisions

- **Costs read with the changes, in the worker.** `scan.ts` prices each change's log with `logCost()` and its ticked tasks with `taskCosts()` (`src/shared/openspec/timing.ts`), at `costOf()`'s rates, and sets `cost` on `Change` and `Task`. Rows, dashboards and month dividers then need no `openspec.timing` read, which stays only for the Spent view's tree. `taskCosts()` splits by `itemEnds()`, as `taskTimes()` does, so a task's cost and time cover the same lines. Alternative: summing a breakdown per change in the panel, which would read every change's timing to draw a list.
- **One panel-wide choice, `rowAmountChoice`.** A persisted atom of its own (`'time' | 'cost' | 'none'`, `src/entities/change/memory.ts`), not a field of a scope's memory, since the person asked for a single switch for lists and pages alike. Until it is first set, a scope's old `rowTimes` reads as `'time'`, so nobody loses the times they showed. The Spent view reads it through `shownMeasure()`: costs while rows show costs and some request is priced, else busy times. The old per-scope `measure` is left unread rather than migrated: it was a view setting, and the new switch is one press away.
- **The Spent cell follows the choice (`spentCell()` in `details.tsx`).** Its heading names what rows show ("Spent", "Busy", "Cost"), so the person can tell the switch's state from the cell, not only from the outlined button.
- **Dashboard additions (`cellAddition()`, `countCell()` in `src/shared/ui/dashboard.tsx`).** A cell may carry a small toned text at its value's right end: the green cost, or the red "+<left>". The value keeps its width (`shrink={false}`) and the addition truncates, as the value matters more in a narrow panel.
- **Progress rows with a middle (`progressRow({ middle })`).** The start and the count take equal shares, so the archive date stays centred whatever their lengths, and they truncate before it.
- **Costs in whole dollars (`costText()`).** Cents add little above $1 in a 280px panel. It rounds on cents first, so $0.995 reads "$1", not "$1.00".
- **Tree dividers and empty branches in `treeNode()` (`src/shared/ui/tree.tsx`).** A branch's `children.end` draws the divider and the space after its children, so groups and phases end as a change does; `changeDetails({ closed })` drops the last group's own, as the change draws one right after. The node computes its children's rows first: with none, it draws the chevron disabled and pointing right, and no guide. Doing it in the shared node gives every tree the rule at once. `openBranchNodes` and `countThatFit()`'s counts follow the extra nodes.
- **The phases button (`phasesToggle()` in `spent-view.tsx`).** Expand all or collapse all, as two states, rather than the groups button's three, as phases have no "current" one to step to. It counts only phases with items, so an empty phase, which can't open, can't hold it on "Expand all", and it writes each phase's choice as its chevron would, so the list and the page agree.
- **Share and model while rows show nothing (`amountBadge({ shareOnly })`, `useLabel()`).** The tree keeps its lines and shows what is still informative without an amount: what the requests ran on and the share. The sample changes gain `use` rows (`samples.ts`) so the sample data shows them.

## Risks / Trade-offs

- [The worker's answer grows by a number per change and per ticked task] → Small next to the tasks' text; `readArchive()` already keeps the answer under Orca's limits by bytes and objects.
- [Whole dollars hide small differences: phases of $2.58 and $3.40 both read "$3"] → The share line still shows their proportions; `pnpm run timing` prints cents.
- [The Archived tab's "Changes" no longer counts the older changes left out] → The muted line under the list still says how many there are; counting them would mix changes whose done state isn't read.
- [Model labels take room from item names at 280px] → Accepted by the person; the labels show only while rows show no amount.

## Migration Plan

Nothing to run. A saved `rowTimes` keeps the times showing until the first press; a saved `measure` is ignored. Rolling back restores both readings, as neither field is removed from storage.
