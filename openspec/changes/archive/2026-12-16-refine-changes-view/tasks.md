# Tasks

## 1. Change rows and counts

- [x] 1.1 In `src/change-list.tsx`, move a change row's details button to the row's start, using the group chevrons' icons (`next` while closed, `expand` while open), and drop the mark before the name. Keep the accessible names "Show details for <name>" and "Hide details for <name>". In `src/change-list.test.tsx`, cover the button coming first, its icons and its labels. Verify with `orca plugin test .`.
- [x] 1.2 Add the shared count (design: "Counts are plain text followed by a mark in a fixed slot"): muted `xs` text, then a `●` or `○` centred in a 24px slot, showing `<total>` alone when every task is checked. Use it on change rows. Show no count for a change without tasks, and render its name as muted plain text. Test "2/11 ○", "16 ●", no count for a change without tasks, the muted name and the 24px slots. Update the row text expected in `src/panel.test.tsx`. Verify with `orca plugin test .`.

## 2. Artifact strip

- [x] 2.1 Replace the per-state artifact marks with one row of single-`ListItem` lists (design: "Artifacts are one-row lists of a single `ListItem` each"):
  - indented 16px;
  - each entry an equal share of the row, with its name shortened to fit and centred;
  - tasks as the current entry;
  - blocked and skipped entries disabled;
  - names muted except the current one's.

  Test the order, the current and disabled flags (including the sample `update-readme`), the equal shares, the name sizing and pressing an entry. Verify with `orca plugin test .`.

## 3. Groups and tasks

- [x] 3.1 Add `splitGroupTitle` and show a group's leading number muted and the rest in the name color. Give group rows the shared count. Indent groups 14px so their chevron sits under the change's name. Test the split ("1. Worker entry", "2.3 Parse tasks", "1.2. Nested", "README", "2024 roadmap"), the title colors, the group counts and the 14px indent. Verify with `orca plugin test .`.
- [x] 3.2 Indent tasks one 12px level past their group, so a task's mark sits under the group title's start. Mute the task number. Start "No tasks yet." 38px in. Test the task and no-tasks indents and the task texts. Verify with `orca plugin test .`.
- [x] 3.3 End each task row with a details expander: `expand` while closed, `collapse` while open, labeled "Show details for task <number>" or "Hide details for task <number>". Remember the open tasks in `taskDetails`, keyed `<change>:<n>:<i>`. While a task's details show, add the line "Details will show up here." under it, lined up with its number. Test that the expander is the row's last child and is the task row's only control, that it shows and hides the line, and the line's indent. Verify with `orca plugin test .`.

## 4. Integration

- [x] 4.1 Run `npx -p typescript tsc -p .`, `orca plugin test .` and `orca plugin check .`, and check that each passes with no refusals. Take an `orca plugin shot` with a change and a group open, and check four things: each group's chevron starts under its change's name; each task's mark sits under its group title's start; the strip's first entry starts under the change's name; and every count's mark sits in the task expanders' column.
- [x] 4.2 Run `openspec validate refine-changes-view --strict` and check that it passes.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it is reviewed, so the deltas merge into `openspec/specs/change-list/spec.md`.
