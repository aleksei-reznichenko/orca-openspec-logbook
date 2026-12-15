# Design

## Context

See proposal.md for why. The list is built from Orca's components at `sandboxed-ui`, so every visual choice is limited to what those components accept. Several limits shaped the layout:

- `Badge` takes only text and a tone, and it draws its own dot. A count with a custom mark can't be a badge.
- `Text` goes no smaller than `xs` (12px). A `Link` inside a `Text` takes its size but not its `muted` color.
- `Button` takes only text, and `tone` has no visible effect on its outline and ghost variants.
- `ListItem` is the only pressable row with a built-in current and disabled look. It pads its content by 6px vertically and 8px horizontally.
- An `xs` `IconButton` is 24px square and draws its chevron about 10px in from its left edge.

## Goals / Non-Goals

**Goals:**
- One tree whose levels line up: each level's chevron starts where its parent's text starts.
- The same count-and-mark form on change rows and group rows, with every mark in one column.

**Non-Goals:**
- What opening a change or an artifact does. Pressing one still only reports "Opened: …" under the list.
- What a task's details show. The line is a placeholder.
- Any change to loading, the data model or the other views.

## Decisions

### Counts are plain text followed by a mark in a fixed slot

A count is muted `xs` text, then a 24px slot with a `●` (success tone) or `○` (muted) centred in it. The slot is as wide as a task's details expander, so the marks of all counts sit in the expanders' column, and counts of different lengths end at the same place. A count shows `<total>` alone when every task is checked, since "16/16" says nothing "16 ●" doesn't.

Considered instead:
- An Orca `Badge` with `tone="success"`. Rejected: it draws its own dot, takes only text and can't get smaller than 12px.
- A custom pill from a tinted `Box`. Rejected because the tint was too faint to read as a state.
- Other glyphs (`•`, `⚫︎`, `⏺︎`). Rejected: at 12px they render at very different sizes, and `●` and `○` are the only pair of the same size.

### A change without tasks shows its name as muted plain text

`Link` ignores `muted`, so the name of a change without tasks renders as muted `Text` rather than as a link. Such a change can't be "opened" from its name. That loses nothing today, since opening only reports the name.

### The details button moves to the row's start

The details button uses the group chevrons' icons: it points right while closed and down while open. So the change rows, the group rows and Orca's own Tree all read the same way. The leading mark went too: the count's mark already tells whether a change is done.

### Artifacts are one-row lists of a single `ListItem` each

Each artifact is its own `List` holding one `ListItem`, in a `Box` that takes an equal share of the strip. `ListItem` gives the current look (tasks) and the disabled look (blocked or skipped) for free, and its pressable row matches the panel's view switcher. Names are muted except the current one's, as in the view switcher. The name sits in a 16px box that can't shrink, centred in the item's 12px content box. A truncating `Text` left to itself would shrink to 12px and clip its descenders.

Considered instead:
- Outline or ghost `Button`s. Rejected: `tone` doesn't show on them, so states can't be told apart either way, and their padding made the strip taller than a list row.
- Keeping a mark per state beside each name. Dropped at the person's request. Done and ready now look the same, which the proposal records as a trade-off.

### Indents follow one rule

The rule: a child's chevron starts where its parent's text does.
- A group row is indented 14px (24 − 10), so its chevron sits under the change's name.
- A task is one more 12px level in, so its mark, centred in a 24px slot, sits under the start of its group's title.
- The artifact strip is indented 16px (24 − 8 of the list row's padding), so its first entry starts where the change's name does.
- "No tasks yet." starts where the group titles do (38px), and a task's details line starts where its number does.

### Group titles split off their number

A title that starts with digits containing a dot, followed by a space (as in "1." or "2.3"), shows that number muted and the rest in the name color. A title such as "2024 roadmap" has no dot in its number, so it stays whole.

## Risks / Trade-offs

- [Done and ready artifacts look the same] → The tasks entry and the group counts still show where work stands. A later change can bring back a state mark if Orca's `ListItem` gains room for one.
- [The geometry hard-codes Orca's current sizes: the 24px icon button, the chevron's 10px inset, the 8px list-row padding] → They are named constants in one place, and the tests assert the resulting indents, so a change in Orca shows up as a failing test or a visible misalignment.
- [A task's details are keyed by position] → After a reload that adds or removes a task above it, an open details line can move to a different task. That is acceptable while the details are a placeholder. Real details should key by something stable.
