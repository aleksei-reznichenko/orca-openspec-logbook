# Design

## Context

See proposal.md for why. The list is built from Orca's components at `sandboxed-ui`, and trying the progress lines in Orca turned up these limits:

- A `Box` background is only a faint tint. A success-tone background reads as near-grey, and a success-tone border is a dull green.
- A `Box` with a border all round is solid only at 2px tall. A taller solid line needs nested boxes, and at Orca's fractional zoom (about 110%) their edges leave uneven seams through the fill.
- `Progress` is 8px tall, with a white fill on a grey track and no border. It takes no colour. At 0% it leaves a white hairline at the left end of the track.
- `Text` can hold `Text` and `Link`, but `Link` holds only text. A `Link` ignores the `muted` of the `Text` around it. Inside a truncating `Text`, a `Link` is clipped at the edge without an ellipsis.
- There is no standalone icon component, so a glyph such as a check mark can only be a character in a `Text`.
- `Separator` draws a hairline across its parent, with no space of its own above or below.

## Goals / Non-Goals

**Goals:**
- Show how far along each change and group is with Orca's own components, without breaking the one-column line-up of counts and expanders.
- Keep the list calm: no new colours beyond Orca's text colours and `Progress`.

**Non-Goals:**
- A coloured (green) fill for finished lines. No component can draw one evenly at this height.
- What opening a change does. Pressing a name now only shows its details, and pressing an artifact still only reports "Opened: …".
- A switch to hide the progress rows.

## Decisions

### A count's line is Orca's `Progress`, except when empty

A count is its text, then 8px on, a progress line 24px wide, the width of a task's details expander. So every line ends at the right edge, in the expanders' column, as the marks did. While any task is checked, the line is `Progress` with its label hidden and named "<checked> of <total> tasks done". Before then it is a plain 8px pill with the muted background, so the empty track shows no hairline.

Considered instead:
- A solid green line once every task is checked, drawn with nested success-tone borders. Rejected: at fractional zoom it fills unevenly, and its green is dull.
- A success-tone background. Rejected as too faint to read as a state.
- `Progress` at 0% too. Rejected for the white hairline at the track's left end.
- Lines drawn with borders for the partial fill. Rejected: they were brighter than the person wanted and showed the same seams. `Progress` draws its own fill.

### The percent is rounded, but never to an end while work is mixed

`progressPercent` rounds the checked share to a whole percent and clamps it to 1–99 unless no task, or every task, is checked. So a line never looks untouched once a task is checked, and never looks finished while one is left. The wide row prints the same number the line shows.

### A finished count shows in full text colour

A count's text is muted until every task is checked, then shows in the full text colour, the bright white of a change's name. The wide row's numbers follow the same rule, and the " · " between them is a muted `Text` nested in the numbers' `Text`, so it stays muted.

Considered instead:
- Success-tone (green) text. Tried, then replaced at the person's request.
- A "✓" before or after the count. Tried both ways, then removed at the person's request. It also widened finished counts, so long group titles shortened sooner.

### The progress row always shows under the artifact strip

A change with tasks shows the row whenever its details are open. It is indented 16px like the strip. The line grows to fill the row, and the text keeps its width at the right edge, 8px after the line.

Considered instead:
- Hiding the row until a "gauge" button in the panel header turned it on. Tried, then dropped at the person's request, along with the button.
- An open button at the row's start, before the line, that opened the change, for now only reporting "Opened: <name>". Tried, first under the change's details button and then indented 14px over the groups' chevrons, then dropped at the person's request.

### Chevrons and expanders share one tooltip

A change's details button, a group's chevron and a task's details expander each set `tooltip` to "Expand" while what it shows is hidden and "Collapse" while it shows, the same words for all three. Their `label` keeps the full name, such as "Show details for add-data-worker", for screen readers. Before this, Orca showed that full name as the tooltip, since it shows an `IconButton`'s `label` when no `tooltip` is given.

Considered instead:
- No tooltip, with `tooltip=""`. Tried at the person's request, then replaced: Orca 1.4.311 always wraps an `IconButton` in a tooltip and draws an empty one as an empty bubble.
- An icon-only `Button`, which shows a tooltip only when given one. Rejected: it has no `label`, so screen readers would hear only "button", and its `xs` size is padded rather than a 24px square, which would shift every chevron and the columns lined up with them.

### Task marks start at their group title's first letter

A task's mark sits at the start of a 16px box. The box starts 37px in, 1px before the group title's 38px start, so the glyph's drawn left edge falls under the title's first letter. The details line under a task starts where its number does (53px). This replaces the previous centred mark in a 24px slot one 12px level in, which sat slightly off the title.

### A divider ends an open change's details

After the last row of an open change's details, the list adds a `Separator` in a box with 4px of space above and below. A closed change gets none.

Considered instead:
- 8px of empty space. Replaced by the divider at the person's request.
- A divider under every change, open or not. Tried and reverted at the person's request.

### Only a change's name toggles; group titles and task text stay plain

A change's name is a `Link` that shows or hides its details, the same toggle as the details button. A change without tasks keeps its muted plain name, which doesn't respond: a `Link` can't be muted and can't hold a muted `Text`.

Considered instead:
- Making group titles and task text links that open their group or details too. Reverted: link text in a truncating `Text` is clipped mid-letter without an ellipsis, and long titles and task lines are common.

## Risks / Trade-offs

- [Pressing a name no longer "opens" the change] → Pressing an artifact still reports "Opened: …". What opening a change should do is left to a later change.
- [The empty pill works around a `Progress` quirk] → If Orca stops drawing the hairline, an empty line could become `Progress` too. Either way the line looks empty, so nothing breaks in the meantime.
- [The 1px mark offset depends on how the ○ and ● glyphs draw at 12px] → It is a named constant next to the other indents. Tests assert the 37px indent and the 16px box, and the integration screenshot checks the alignment by eye.
- [Long change names are clipped without an ellipsis, since they are links] → This was already the case before this change. Group titles and task text keep their ellipsis.
