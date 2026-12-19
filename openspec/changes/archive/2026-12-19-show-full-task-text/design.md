# Design

## Context

See `proposal.md` for the motivation, and `specs/change-list/spec.md` for the behavior. What the design builds on:
- **The task row today.** `taskNode` in `src/widgets/changes/details.tsx` draws a leaf with `treeNode()` (`src/shared/ui/tree.tsx`): an indent box, the mark in a 16px box as tall as a row (`slot`, 24px), the label (the muted number and the text, through `prefixedText()`), and the details expander, an `xs` IconButton, 24px square. The row box has Orca's default `align="center"`. The text is `taskLine(task)`, the first line without backticks, in one `<Text size="xs" truncate>`. While the task's details show, `taskNode` adds `mutedLine(…, 'Details will show up here.')` under the row.
- **The data.** `Task.text` already holds the task's full text, its continuation lines joined by `\n` (`src/openspec-reader/scan.ts`). Nothing in the worker or the protocol changes.
- **The choice.** Whether a task's details show is kept in `panelMemory` under the task's key (`toggleTaskDetails()`, `state.taskDetails`). Nothing about it changes: a task left open shows its full text.
- **Orca's `Text`** (read from `PluginDeclarativeView-*.js` in `app.asar` on 2026-12-19) is a span classed `min-w-0 break-words …`, a block unless inline, and has no `whitespace-pre-wrap`. So it wraps, and breaks a long word, such as a path, when it has to. It collapses a `\n` into a space, though. Only `CodeView`'s `<pre>` keeps line breaks.
- **Orca's `Box`** pads with `padding`, `paddingX` and `paddingY`, and has no padding for the top alone. `xs` is 4px.

## Goals / Non-Goals

**Goals:**
- A task's whole text readable in its row, its lines kept.
- The row looks the same as today while its details are hidden, and the same keys and node counts apply.

**Non-Goals:**
- Markdown: no code font, no links. The text stays plain, its backticks stripped, so expanding only adds words and doesn't restyle the ones already shown.
- Knowing whether the first line was cut. A panel can't learn its width, so every task keeps its expander.
- The gallery's own "Details will show up here." samples (`src/pages/gallery/`), which show Orca's components, not the panel's rows.
- Other details for a task, such as the time spent on it. Those can join the full text later.

## Decisions

### The row unwraps in place, rather than repeating the text under it

The full text takes the place of the shortened first line, in the same row. Drawing it under the row would show the first line twice, and would take the place under the row that later details might want. The placeholder line goes.

### `treeNode()` gets `wrap`

`treeNode({ …, wrap?: { key: string } })`. Left out, the label is today's single truncating `Text`. With `wrap`:
- `text` is split on `\n`, and each line is a `<Text size="xs">` of its own, without `truncate`, in a column box keyed `wrap.key` (`grow`, `width={0}`, `gap="none"`). One `Text` per line is the only way to keep its line breaks, as `Text` collapses them. A blank line is skipped: the reader ends a task at one, so only the hand-written sample changes hold any, and an empty `Text` would have no height to keep.
- The number and the text form one block, at the person's ask on 2026-12-19: the column takes the place of `prefixedText()`'s two cells, and the first line starts with the number, a muted `Text` inside the line's `Text`, then a space. Orca renders a `Text`'s children with `inline: true` (read from `PluginDeclarativeView-*.js`), so the number is an inline span that keeps its own color and flows with the line, and what wraps starts under it, not under the text after it. A space is about 3px at 12px, against the cells' 4px gap; collapsed rows keep the cells.
- The column has `paddingY="xs"`: 4px above and below 16px lines. One line is then 24px tall, as a row is today, and the first line's middle is 12px down, level with the mark (centered in its 24px box) and with the 24px expander.
- The row box takes `align="start"`, so the mark and the expander stay at the top while the text grows down.

`wrap` is a plain option of the shared node, as other trees (the Specs tab) may want a whole label too. It changes only the label and the row's alignment: the lead, the indent, `trailing`, `end` and the guide under an open branch work as before.

Rejected alternatives:
- **A `lines: string[]` prop.** The caller would split the text, and every caller would have to agree on how. `wrap` keeps one `text` prop.
- **Text with `\n` and CSS to keep it.** Orca gives a panel no class or style, and its `Text` has no such option.
- **`CodeView` with `wrap`.** It keeps line breaks, but draws a code block: its own font, padding and background.

### One line of text for tasks and groups, open or not

At the person's ask on 2026-12-19, a task's and a group's number and text are one line of text in both states, not only while a task's full text shows. Collapsed, `prefixedText()` set them 4px apart, Orca's smallest gap, while the expanded text could only use a space, 3.12px in Geist at 12px (its 1/3-em and other fixed-width spaces are missing from the font), so the gap jumped by about 1px on expanding. `treeNode()` takes `inlinePrefix`: the label is one truncating `Text` holding the muted number, a space and the text (`inlineLine()`), so the gap is the same space everywhere and the ellipsis still ends the line, as a span, unlike a `Link`, shortens with it. Tasks and groups pass it; an archived change's date keeps its own cell, which keeps its width while the name shortens. The cost: in a panel too narrow for the number, the ellipsis could reach it, where the cell never shrank; at the widths checked the text always goes first.

### Plus and minus on the task expander

At the person's ask on 2026-12-19, the task's details expander shows Orca's `add` icon (a plus) while the details are hidden and `remove` (a minus) while they show, in place of the down and up arrows. The chevrons and the groups and changes buttons keep theirs.

### `taskText()` beside `taskLine()`

`taskText(task)` in `details.tsx` is the task's full text without backticks. `taskLine(task)` becomes its first line. `taskNode` passes `text: open ? taskText(task) : taskLine(task)` and, while open, `wrap: { key: '<id>-task-details-<taskKey>' }`, and no longer adds the placeholder.

### Keys and the layout budget

The row keeps its key, `<id>-task-<change>:<n>:<i>`. The key `<id>-task-details-<change>:<n>:<i>`, which named the placeholder line under the row, now names the column of the full text inside it. So the tests that look for a task's details, the remembered ones included, keep finding them, and only the tests that read the placeholder's text, its place under the row or its inset change. The lines in the column are unkeyed: Orca numbers them by their place, as it numbers a row's other unkeyed parts.

While a task's details show, its row used to have the placeholder's 3 nodes under it (the line's box, its indent and its `Text`). Now its text is drawn as one box plus one `Text` per line instead of one `Text`. That is 1 node more for a one-line task and n for a task of n lines, against the placeholder's 3. `countThatFit()` doesn't count opened details, which come out of its 500 reserve. The one-line labels (see "One line of text for tasks and groups") make a task's row 11 nodes, not 13, and a group's 2 fewer too, measured on 2026-12-19, so `countThatFit()` counts 11 per task and 15 per group.

## Risks / Trade-offs

- **[Wrapping isn't visible in tests]** Tests see props, not layout, so they can't tell that the text wraps or that the mark stays level. → Shots at 241, 280 and 330px, with a long one-line task and a task of several lines, in the list and on a change's page.
- **[A box with `width={0}` and a wrapped text]** The label's box grows from a zero basis. A wrapping text inside it should take the row's free width, not be squeezed to a word per line. → Check that in the first shot. If it is squeezed, give the box `minWidth={0}` with `grow` and no `width`, and look again.
- **[Several hundred characters at once]** A long task fills many lines of a narrow panel. → Accepted: the person asked for it, and pressing the expander again shortens it.
- **[Telling the number from the text]** In one block, the number is set apart only by its muted color and a space. → Accepted at the person's ask; collapsed rows keep the number in its own cell.
