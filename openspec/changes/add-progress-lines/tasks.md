# Tasks

## 1. Count progress lines

- [x] 1.1 In `src/change-list.tsx`, add `progressPercent` and `progressLine` (design: "A count's line is Orca's `Progress`, except when empty" and "The percent is rounded, but never to an end while work is mixed"):
  - `progressPercent` rounds the checked share to a whole percent, clamped to 1–99 unless no task, or every task, is checked.
  - `progressLine` draws `Progress`, label hidden and named "<checked> of <total> tasks done", once any task is checked. Before then it draws an 8px pill with the muted background.

  In `src/change-list.test.tsx`, test the rounding: 2/6 → 33, 4/6 → 67, 2/11 → 18, 0/4 → 0, 4/4 → 100, 1/300 → 1 and 299/300 → 99. Verify with `orca plugin test .`.
- [x] 1.2 Replace each count's mark with a 24px progress line, 8px after the count's text. Show the text muted until every task is checked, then in the full text colour (design: "A finished count shows in full text colour"). Test these on change and group counts:
  - "2/11", muted, with an 18% `Progress`;
  - "16", in full colour, with a 100% `Progress`;
  - "0/4", muted, with the empty pill;
  - the 8px gap, the 24px width and the line keeping its width.

  Update the row text expected in `src/panel.test.tsx` ("add-view-switcher 2/8"). Verify with `orca plugin test .`.

## 2. Change details

- [x] 2.1 Add the progress row under the artifact strip for a change with tasks, keyed `<id>-progress-<name>` (design: "The progress row always shows under the artifact strip"):
  - indented 16px;
  - a line that grows to fill the row;
  - then "<checked>/<total> · <percent>%", keeping its width;
  - the numbers muted until every task is checked, and the " · " a nested muted `Text`.

  Test that the row comes after the strip and before the groups, its texts and colours for a change in progress and a finished one, and that a change without tasks has no row. Verify with `orca plugin test .`.
- [x] 2.2 End an open change's details with a `Separator` in a box with `xs` padding, keyed `<id>-end-<name>` (design: "A divider ends an open change's details"). Test that there is none while every change is closed. Test that it follows the last task, and "No tasks yet." on the last change, and that it goes when the details close. Verify with `orca plugin test .`.
- [x] 2.3 Line task marks up with their group title (design: "Task marks start at their group title's first letter"): put the mark at the start of a 16px box indented 37px, and start the task details line at 53px. Test the indents and the mark boxes. Verify with `orca plugin test .`.
- [x] 2.4 Give the change details buttons, group chevrons and task details expanders one shared tooltip, "Expand" while closed and "Collapse" while open, keeping their labels (design: "Chevrons and expanders share one tooltip"). Test every button's label and tooltip in an open change, and that a press flips an expander's tooltip. Verify with `orca plugin test .`.

## 3. Change names

- [x] 3.1 Make a change's name show and hide its details instead of setting the opened line. Leave the muted name of a change without tasks as plain text, and keep group titles and task text plain (design: "Only a change's name toggles; group titles and task text stay plain"). Test four things:
  - pressing a name shows and hides its details, and shows no "Opened: …" line;
  - the details button's label follows;
  - a task row's only control is still its expander;
  - in `src/panel.test.tsx`, a pressed name shows its details.

  Verify with `orca plugin test .`.

## 4. Integration

- [x] 4.1 Run `npx -p typescript tsc -p .`, `orca plugin test .` and `orca plugin check .`, and check that each passes with no refusals. Then take an `orca plugin shot` with a finished change and a change in progress open, and check by eye:
  - every count's line sits in the task expanders' column;
  - an empty line shows no white hairline;
  - the finished change's wide row is a full white line with "16/16 · 100%" bright and its dot muted;
  - each task's mark starts under its group title's first letter;
  - each open change ends with a divider that has space above and below.
- [x] 4.2 Run `openspec validate add-progress-lines --strict` and check that it passes.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it is reviewed, so the deltas merge into `openspec/specs/change-list/spec.md`.
