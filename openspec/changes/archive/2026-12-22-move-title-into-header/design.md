# Design

## Context

See proposal.md for why.

`header()` (`src/app/header.tsx`) draws the first row of the three layouts in `src/app/layouts.tsx`: the plugin's name in a box keyed `title`, then the buttons in one keyed `header-buttons`. The title row comes second, from two places: `tabsLayout()` builds the worktree's itself (`worktree-title`), and a change's page hands `changeLayout()` its own (`change-page-title`, from `changePageTitle()` in `src/widgets/changes/page-parts.tsx`). The gallery has none.

Two facts shape the approach:

- **Layers.** A file imports only from the layers below its own. The header's buttons call what `src/app/navigation.ts` holds, so they live in `app/`, and neither a page nor a widget can draw them. Only the layouts can bring a title and the buttons together.
- **Heights.** A title's first line, the name and its badge, is 24px tall, like the buttons (measured on the live panel on 2026-12-22). One line for both takes out exactly the old row's 24px and its 8px gap.

## Goals / Non-Goals

**Goals:**
- One header for the three layouts, each giving it its title.
- Pages and widgets return what they return today.

**Non-Goals:**
- A new look for the title rows: the name's size, the badge and the facts stay as they are.
- A title for the component gallery, which only developers see.
- Another place for Refresh, such as the tabs' row, or the facts line beside the sync time: a change's page has no tabs, and the facts come and go.

## Decisions

### The header takes the title

`header(title)` draws a `Row` keyed `header`, with `align="start"` and an 8px gap: a box keyed `header-title`, which takes the room left (`grow`, `width={0}`) and holds `title`, then `header-buttons` as it is today. `tabsLayout()` gives it its `worktree-title` box or null, `changeLayout()` the page's `title`, `bareLayout()` null. The layouts no longer draw the title as a row of its own.

- `align="start"` keeps the buttons on the name's line when facts show under it, as `changePageTitle()` does with its back and groups buttons.
- With null, the `header-title` box stays, empty, so the buttons keep the right end.
- On the page of a change without artifacts, the groups button ends the title row as today, and so comes right before the header's buttons with no code of its own.
- The title comes first in keyboard order too: on a change's page, the back button now comes before Refresh.

Alternatives:

- *The title row takes the buttons:* `badgedTitle()` would end the name's line with them, and the facts could use the full width below. The buttons would have to travel from `app/` through both change pages into `changePageTitle()`, for 32px more of facts.
- *No shared header, each layout places the buttons itself:* three places would have to agree on where Refresh sits.

### The facts wrap beside the buttons

The facts stay in the title's column, so they lose the buttons' width too. At Orca's default sidebar width, 350px, the line the live panel showed, "Branch arigalil/rm-title · 0 active · 28 archived · synced 13:56" (340px), takes two lines before and after, with or without the developer tools. Where a narrower panel needs one line more, 16px, the header is still 16px shorter than the two rows were. A branch name too long for its line breaks inside its box, as every Orca `Text` does, so it can't run into the buttons.

### No stand-in title

While no worktree is known, the header shows its buttons alone. That is so for a moment each time the panel shows, until Orca's first context arrives, and a stand-in such as "No worktree" would flash there. With no worktree focused, the tab's empty state already says "Open a worktree to see its changes."

The header keeps its line meanwhile, so when the name arrives the tabs move down only by the facts, 16 or 32px, where the whole title row pushed them 48 or 64px.

### The sample project has a name

While the sample changes show, the title reads "OpenSpec Logbook": `sampleProject`, beside the sample changes in `src/entities/change/samples.ts`, which `tabsLayout()` shows where a worktree's name would be. The sample changes are work on this plugin, so its name is that of the project they stand for, and the README's picture, which shows them, looks as a person's panel does.

This puts the plugin's name in the header again, for them alone. The old row said it on every view, above the name of what shows; here it is the name of what shows.

Alternative: *keep "Sample changes":* it says plainly that the changes aren't real, but names no project, as every other title over the tabs does.

### Keys

`header`, `header-buttons`, `worktree-title`, `change-page-title` and the keys under them stay, so the tests that look a title up by its key still find it. `title`, the plugin's name, goes, and `header-title` is new. In the tests, only the lists of the panel's rows and the reads of `title` change.

## Risks / Trade-offs

- [Long names are cut sooner] → Accepted, as the point of the change. A change's name keeps about 24 characters where it had 27 at 350px, and 9 where it had 12 at 220px, the narrowest Orca allows. The badge and the buttons stay whole. Shots at 220, 280 and 350px check it.
- [Under `pnpm run dev`, the two switches leave a name about 3 characters at 220px] → Only a developer sees it, and a wider sidebar solves it: at 350px it keeps about 18.
- [The title over the sample changes no longer says that they are samples] → The data switch at the end of the same line does: it isn't filled, and is named "Show this worktree's changes". The facts under the title end with "loaded", not "synced", and name no branch.
- [The gallery's switch is the only way out of the gallery] → `bareLayout()` still draws the header, with no title. The tests enter and leave the gallery with it.
- [The README's picture goes stale, and nothing generates it] → A task shoots and composes it again. The live panel can't show the sample changes without the developer tools, as it leaves them for the worktree's once the tools are gone. Orca's scenario shots can (`orca plugin shot . --scenario <name>`, from a `src/panel.check.ts`), in a scenario whose `openspec.mode` request fails. They need Orca's window hidden or minimized.
