# Design

## Context

See `proposal.md` for the motivation. The panel already read both lists before this change: the active changes, and the archived ones while the Archive button was on, through the worker's two requests. That stays as `show-archived-changes` designed it. This change is about what the panel does with them.

What Orca 1.4.313 allows shaped most of the layout:
- **A `Link`** can't end in an ellipsis. A truncating `Text` around it cuts it off in the middle of a letter.
- **A layout** of more than 5,000 elements and texts is refused, and Orca keeps showing the last one it accepted. A press that goes past that looks like a button that does nothing.
- **A vertical `Separator`** is as tall as the height its row is given, so a row with one needs a fixed height.
- **A `Box` with a `maxWidth` over 100%** has no limit at all, and its text runs over its neighbors.
- **A scrolling `Box`** keeps its scroll position by its key.

## Goals / Non-Goals

**Goals:**
- Things that look alike are drawn by the same code: the tabs and a change's artifacts, the list's dashboard and a change's.
- The tabs never move, whatever list, dashboard or button comes or goes.
- Each button does what its tooltip says, however long the archive.

**Non-Goals:**
- What pressing Proposal, Specs or Design opens (see Risks).
- Reading the specs. Their tab is a placeholder.
- Any change to the worker or to how often the panel reads.

## Decisions

### Three tabs, and one kind of change per list

A `shownTab` atom (`'active' | 'archived' | 'specs'`, `persist: 'plugin'`) takes the place of `selectedView` and `showArchive`. `changeList` takes one list and an `archived` flag, where it took the active changes and, beside them, the archived ones. Each tab's body has a key of its own, so a press opens a list at its top and not where the last one was scrolled to.

`panelData`, `worktreeData` and `archiveData` stay as they were, with the Archived tab where the button was: a press on it reads the archive at once, and each read of the active changes reads it too while that tab is selected. The active changes are read whichever tab is selected, so a press on Active shows them as they are now.

Considered instead:
- **The Archive button as a switch between the two lists.** This was the first version on this branch. Tabs name both lists at once and mark the one that shows, and Specs fits into the same row.

### The dashboard is under the tabs on the lists, and above them on a change's page

On the main layout each tab has a list, and each list its own dashboard. So the dashboard comes after the tabs, which then stay in place while a first read runs or Specs shows no dashboard. A change's artifacts are all parts of the one change its dashboard sums up, so there it comes first.

Considered instead: above the tabs on the main layout too. The tabs would then move whenever the dashboard goes, unless Specs kept an empty space for it.

`dashboard()` in `src/dashboard.tsx` draws both, with the same distances on every page. Its `tabs` argument only says on which side the tabs are:
- **To the tabs, 16px:** the panel's 8px gap and 8px more, so that the two stand apart.
- **From the numbers to the progress row, nothing:** that row is 16px tall with its 8px line in the middle, so the line is 4px under the numbers. With the panel's 8px gap as well, it would be 12px from them, as far as from the first row of a list, and would belong to neither.

### What the dashboards show

The values come from the changes the panel already holds, so no request changes. "Changes" adds the older archived ones that the worker counts but doesn't send. "Tasks" can't include theirs.

- **"Done", not "Completed",** in the list's dashboard: at a 278px panel, four cells have no room for the longer word. A change's "Status" does, so it says "Completed".
- **Values in 16px text,** the largest Orca has. A change's page has room for all four of them in a 283px panel. At 256px, "In progress" loses its end.
- **Cells as wide as their text,** plus an equal share of the rest. Equal cells would cut the longer values. "Updated" starts from 66px, because it counts every second of the first minute and the lines would move with it.
- **Archive dates as "Dec 17",** as Orca writes its own, with the year only when it isn't the current one. The larger text has no room for more. The list's rows keep the date as the folder has it, since those line up from one row to the next.
- **No dashboard until a list is read,** since zeros would say that there is nothing. An empty list that has been read shows them.

Considered instead, for the list: "In progress" or "Incomplete", which "Changes" and "Done" nearly give already; the number archived this month; and "Next", as on a change's page, where the name of a change would be too long for a cell.

Considered instead, for the archive date: how long ago it was, as under "Updated". A folder's name has the day but not the time, so "5h ago" would be a guess.

### A button opens a change's page, not its name

Archived names are long and have a date before them, and as links they were cut off in the middle of a letter. As plain text they end in an ellipsis. An `xs` `IconButton` with the `open-external` icon ends each row instead, and it shows on every row, not only on hover, since nothing else says that a change has a page.

The button takes the 24px at the right edge, so a change's count and its progress line move in by as much. `changeDetails` takes a `countInset` that moves the groups' counts with it. The tasks' expanders stay at the edge, under the open buttons.

Considered instead: a pressable `ListItem` for the name. It was rejected in `show-archived-changes` already: it fills on hover and starts the names 8px further in.

### One strip for the tabs and the artifacts

`tabStrip()` in `src/change-list.tsx` draws the panel's tabs and, through `artifactStrip()`, a change's artifacts in the list and on its page.
- **Widths:** a name no longer than the average keeps its width, up to an equal share of the row, and the longer ones give way first. With equal shares, as before, a narrow panel cut "Proposal" while "Tasks" had room to spare. When all of them shrink together, each loses a letter over a shortage of one pixel.
- **The end:** an `xs` button after a vertical divider. Without a button, both go, but their 33px stay empty, so no tab moves.

### Each expander ends the strip it works on

The changes button ends the tabs, and the groups button ends a change's artifacts, in the list as on its page. Each is next to the tab whose content it expands, and a title row is left to its name. A change without artifacts has no strip. On its page the groups button stays in the title row, and in the list it has none: the groups' own chevrons are right there.

### The changes button expands only what fits

"Expand all" used to leave the archived changes closed, because about 30 changes the size of this repository's fill what Orca accepts. On a tab of their own, they would then have no such button at all.

Now `countThatFit()` adds up what each part of the list draws at most, and the button opens the first changes that stay under the limit, with 500 elements left for what the person opens next. Its tooltip says how many, such as "Expand first 17". The archived changes go from all to none, as none of them is the work to do next.

Considered instead:
- **Expanding all and letting Orca refuse.** The press would seem to do nothing.
- **Listing only as many archived changes as can be expanded together.** That hides most of an archive to make one button work.

### Progress rows show the percentage alone

`progressRow` drops "2/11 ·". In the list the change's row has those numbers right above it, and the dashboards have them under "Tasks".

### An empty list leads to the other one

`emptyState()` gives each list its own title and text, and a button that does what a press on the other tab does. Where there is nowhere to read from, the reason takes its place on both tabs, without a button, as the other tab has nothing to show either.

## Risks / Trade-offs

- [`countThatFit()` repeats what the rows draw, so a change to a row can make its sum wrong] → A test draws 100 changes of several shapes and checks that Orca accepts each layout and that little of the room goes unused. `CLAUDE.md` says that the numbers have to follow the rows.
- [Proposal, Specs and Design look like the tabs above them, but pressing one only adds the "Opened: …" line, and Tasks stays the current one] → Accepted for now. The next change that touches them should give them content, or stop drawing them as tabs.
- [An empty Active tab says three times that there is nothing: with zeros, in words, and with a button to the other list] → Accepted for now. Leaving out an empty list's dashboard would be a small change.
- [One fact has two names, "Done" in the list and "Completed" on a change's page] → Accepted: the longer word doesn't fit in the list.
- [At 220px, the narrowest that `orca plugin shot` draws the panel, the time over the active changes is cut to its first digit, and a listed change's artifacts have room for a letter or two each] → Accepted: the numbers stay whole, and a change's page has more room for both.

## Migration Plan

The manifest and the worker stay as they are, so there is nothing new to approve. `orca plugin dev watch` reloads the plugin on save.

The `showArchive` value stays in the plugin's saved state, and nothing reads it any more. Rolling back means reverting the change. The reverted code ignores `shownTab` the same way.
