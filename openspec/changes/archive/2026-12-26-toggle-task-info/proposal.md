# Proposal

## Why

In the lists, a row's color and bar always tell how many of a change's tasks are done, even in an archive where nearly every bar is full and green. What a person compares there, the time and the cost, shows only as small muted text, with nothing that makes the expensive changes stand out.

## What Changes

- The "Tasks" cell of the Active and the Archived tab's dashboard gets an info button after its heading, as "Spent" has. It switches what the lists' rows show at their end. It starts on, looks pressed while on, and is named "Hide tasks" or "Show tasks" for what a press does.
- While it is on, rows stay as they are: the task count and its progress line, with the busy time or the cost before them, muted, while "Spent" is set to one.
- While it is off, each row turns this around: the task count comes first, muted, then the busy time or the cost that "Spent" is set to, with a bar of its own. Both are in the count's colors, green once every task is checked and yellow otherwise.
- A full bar stands for the largest time or cost: of all active changes on the Active tab, whichever of Active, Todo and Done it is on, and of the listed archived ones on the Archived tab.
- While it is off and "Spent" is set to nothing, rows show busy times, and the "Spent" button steps between times and costs alone. Turning tasks back on brings back what rows showed before, unless the person stepped "Spent" meanwhile.
- A row without a time or a cost then shows its muted count alone. A list where no change has the time or cost that its rows would show has no "Tasks" button and keeps its counts and progress lines.
- The change rows in the Sessions footer follow the Active tab's, as they do today.
- The choice is one for the whole panel, remembered when the panel is hidden and after Orca restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: new requirements for the "Tasks" button, for rows without their tasks, and for what a bar of time or cost measures. The requirements on a row's count, its progress line and its colors, on the times and costs at the end of rows, on the "Spent" button's steps and on the remembered choice say what holds while tasks show and while they are hidden.
- `sessions`: a session's change ends as its row on the Active tab does, also while tasks are hidden.

## Impact

- `src/widgets/changes/`: the end of a change's row, the "Spent" and "Tasks" cells, what a list's rows show and the count of what fits in a layout.
- `src/entities/change/`: the remembered choice, and which active changes each state of the Active tab lists.
- `src/shared/ui/progress.tsx`: the text and bar of an amount, which the Spent view already draws, in a color.
- `src/pages/active/`, `src/pages/archived/` and `src/app/sessions.tsx`, which draw these parts.
- Tests, `src/panel.check.ts`, `README.md`, `CLAUDE.md` and a changeset.
- The worker, what it reads, the timing log and the permissions stay as they are.
- **Not covered:**
  - A change's page. Its "Tasks" cell gets no button, its groups and tasks end as before, and its "Spent" button keeps its three steps.
  - The numbers in the "Tasks" cell, such as "5/9" and "+4", which show either way.
  - The month dividers, which go on adding up times and costs.
  - Sorting a list by time or cost.
