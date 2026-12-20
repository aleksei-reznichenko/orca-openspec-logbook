# Design

## Context

See proposal.md for why. Today `artifactStrip()` (`src/widgets/changes/details.tsx`) draws `change.artifacts` with Tasks first through `tabStrip()` (`src/shared/ui/tab-strip.tsx`), always marks Tasks as current, and sends every press to `openArtifact()`, which writes one `opened` string per scope in `panelMemory`. `changeDetails()` draws, in the list, the strip, then the progress row, then the groups or "No tasks yet."; on the page (`head: false`) the progress row sits in the dashboard and the strip is pinned by `changePageArtifacts()`. Both the list and the page draw a change through `changeDetails()` with the same `ChangeListState`, which is why the two already share groups and tasks' details.

## Goals / Non-Goals

**Goals:**
- One place decides which view a change shows, read the same way by the list, the page and `countThatFit()`.
- The view choice lives where the change's other choices do, so remembering, per-scope separation and forgetting come with it.

**Non-Goals:**
- Any real content for Proposal, Specs, Design or Time. Their placeholders are meant to be replaced, each by its own change.
- Changing the page's layout: its dashboard, pinned strip and scrolling body stay as they are.

## Decisions

### The view is a field of `ChangeMemory`

`ChangeMemory` (`src/entities/change/memory.ts`) gains `view?: string`: an artifact id or `'time'`. A new `chooseView(key, view)` in `src/widgets/changes/state.ts` writes it through `rememberChange()`, replacing `openArtifact()`; `ChangeListState` gains a derived `views` record read back from the scope's memory, as `groupChoices` and `taskDetails` are.

- `forgetGone()` already drops a gone change's whole entry, and scopes already separate sample and worktree changes, so "Remembered view" needs no new mechanism.
- Alternative: a `views` map beside `changes` in `ScopeMemory`. Rejected: it would need its own forgetting and its own scope handling, for the same result.

`ScopeMemory.opened`, `rememberOpened()`, `openArtifact()`, `state.opened` and both "Opened: …" lines go. An `opened` key already persisted is never read again; the memory's `version` stays 1, as the new field is optional and a missing one means Tasks.

### The view shown is resolved at read time

A function `shownView(change, chosen)` in `details.tsx` returns the chosen view when its entry or the Time button exists and is enabled, else `'tasks'`. Memory isn't rewritten on fallback, so a Time view chosen before its log was removed comes back if the log does. The spec only promises Tasks while the entry is disabled.

Entries are enabled as today (blocked or skipped artifacts disabled); Time is enabled when `change.busyMs !== undefined`, the field the worker sets only from a timing log. `changeTimeText()` isn't used for this, as it also gives a rough span.

### Time is a button, not a tab

A first version drew Time as a fifth tab. Live shots at 220px and 280px showed five names don't fit: on a change's page at 280px only the current tab kept its name, and in the list at 220px Proposal and Design shrank to nothing. Two rows of tabs were tried and reverted on 2026-12-18. So `artifactStrip()` draws Time as an `xs` icon button, `zap`, first among the strip's end buttons, right after the divider: `[time, open?, groups]`. It is ghost, outlined while the Time view shows, named and tooltipped "Show time" or "Hide time", disabled without a timing log, and a press calls `chooseView(key, 'time')`, or `chooseView(key, 'tasks')` while Time shows. No tab is current then. `change.artifacts` keeps mirroring the CLI. A change without artifacts gets no Time button and no views: it always shows Tasks, as "Changes without artifacts" describes.

Four tabs still shorten in a narrow panel, now with 28px less room. On the page they keep at least a letter at 220px; in the list, with three buttons, about 89px is left for them at 220px, so the longest name shrinks away below about 250px. A minimum width per tab was considered and dropped: four tabs of a letter and an ellipsis need about 124px, and would run over the buttons.

### The views live in `widgets/changes`

`changeDetails()` keeps drawing the part above the view, then the rows for the shown view: the groups or "No tasks yet." for Tasks, and a `mutedLine()` keyed `<id>-view-<change>` for Proposal, Specs, Design and Time, where "No tasks yet." would start. Both the list and the page need them, so they start in the widget (layout rule 2); a real view that grows big moves into its own slice then.

### The list's order: progress row, strip, view

With `head`, `changeDetails()` puts the progress row first, then the strip, then the view. The progress row takes the place a change without artifacts already gives it (first, with `topLineSpace()` under it when no strip follows); with a strip, the strip's own 4px padding separates the two. The exact spacing is checked in shots at 220px and 280px, against today's.

### The groups button follows the view

`artifactStrip()` passes the groups button only while the shown view is Tasks, else `null`. `tabStrip()` already keeps an empty button's place, so the entries stay still. The divider stays too: for a change with artifacts the Time button is never null, so the divider and the Time and open buttons keep their places, and only the groups button's place empties. The page's title row only shows the button for a change without artifacts, which is always on Tasks.

### `countThatFit()` counts the view

`countThatFit()` (`src/widgets/changes/list.tsx`) takes the views and counts each change by its own: the Time button adds its nodes, the groups' and tasks' costs (and their task-time costs) count only for Tasks, and a placeholder line counts as "No tasks yet." does. Its comment and its tests change with it.

## Risks / Trade-offs

- [Four tabs and three buttons crowd a 220px panel] → `tabStrip()` shortens the longest names first; in the list below about 250px the longest can shrink away, which is accepted. Check shots at 220px and 280px.
- [`countThatFit()` drifts from what's drawn] → each view's node cost is counted where the view is drawn from, and the existing expand-all tests run with a change on each view.
- [Placeholders read as broken features] → each says what will show there. Proposal first showed nothing, as asked, then its own line like the others, at the person's later request.
- [Moving the progress row changes every list row's look] → shots before and after, in light and dark themes, with the samples and a worktree's changes.
