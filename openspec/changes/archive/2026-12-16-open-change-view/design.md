# Design

## Context

`src/panel.tsx` draws the panel as a fixed header, a fixed views row (`topViews`) and a scrolling body (`viewContent`). It switches what shows with panel-run atoms: `selectedView` and `showGallery`. `src/change-list.tsx` draws the Changes view. Its details rows (artifact strip, progress row, groups, tasks, "No tasks yet.") are built inside `changeList` by `detailRows`. Which details show, which groups are open and which task details show are kept in a `ChangeListState`, keyed by change name, so they don't depend on where the rows are drawn. Today a change's name is a `Link` that toggles the details. For a change without tasks it's plain muted text, because a `Link` doesn't take the muted color of the `Text` around it.

Orca 1.4.311 has no left-pointing icon. Its renderer maps `next` (right), `expand` (down) and `collapse` (up), and draws a fallback icon for any other name. Orca also gives a plugin no way to read or set a scroll position, and `Box` has no prop for hiding content.

## Goals / Non-Goals

**Goals:**
- Open a page for one change and close it again, reusing the inline details unchanged.
- Keep one source of truth for which groups are open and which task details show, across the list and the page.

**Non-Goals:**
- Opening archived changes or specs as pages. The breadcrumb is fixed to "Changes" for now.
- Keeping the list's scroll position when going back.
- Changing what the details contain, or how they look in the list.

## Decisions

### The open change is a name in a panel-run atom

`src/panel.tsx` gets `openChange = atom('')`, the name of the change whose page shows, or empty when none does. Like `selectedView`, it isn't persisted, so the panel opens on the list. The page looks the change up by name in `panelData.changes` on every render. A reload therefore updates the page's content without extra work, and a missing name is how the page knows the change is gone. Storing the `Change` object was rejected: it would go stale on reload, and the page couldn't tell "gone" from "unchanged".

`selectedView` stays `'changes'` while the page shows, since the page only opens from the Changes view. Going back is just `set(openChange, '')`, which brings back the views row with Changes selected.

### The details become a shared function, drawn by both places

`detailRows` moves out of `changeList`'s closure into an exported `changeDetails({ id, change, state, inset, strip })` in `src/change-list.tsx`. It returns the same rows and doesn't include the divider. `changeList` calls it and adds its own `<id>-end-<name>` divider. The page calls it with its own `id` prefix (`change-page`), so tests can tell page rows from list rows, and passes the same `changesList` state from `src/panel.tsx`, so choices carry over both ways. The page also shows the "Opened: …" line under its details, read from the same `state.opened`.

Two options let the page draw the details its own way. `inset` is the line the details start on: 24px in the list, under the change's name, and 0 on the page, so the strip, the progress row and the groups' chevrons start at the page's left edge, while the tasks keep their places under the group titles (`detailIndents` works the other indents out from it). `strip: false` leaves the artifact strip out, because the page pins it above its body (see "The artifacts are pinned under the title row").

Drawing the page by rendering `changeList` with a single change and its details forced open was rejected. It would draw a list row with a chevron and count instead of a title row, and would need a flag to drop the divider.

### Every name is a link that opens the page

`changeList` takes an `onOpen(name)` callback. Each change's name becomes a `Link` whose press calls it, for changes without tasks too, and the muted plain-text branch goes. The name no longer toggles `state.details`. Only the chevron does. `src/panel.tsx` passes `(name) => set(openChange, name)`.

### The page is its own module, split into title and content

A new `src/change-page.tsx` exports three functions, because the title row and the artifacts sit outside the scrolling body and the content sits inside it:
- `changePageTitle({ id, name, change, state, onBack })`: a row holding an `xs` ghost `IconButton` with `icon="close"`, `label="Back to Changes"` and `tooltip="Back"`; then the name as `md` truncating `Text`, 16px, two sizes up from the list's 12px names, in a box that grows from zero width; then, 4px on, the groups button (see "The groups button steps through three states"). The back button and the name share a box with no gap, so the button takes the 24px slot of a list row's chevron and the name starts 24px in, where it does in the list.
- `changePageArtifacts({ id, change, state })`: the change's artifact strip, from the left edge and with no padding.
- `changePageContent({ id, change, state })`: `changeDetails(...)` with `inset: 0` and `strip: false` when `change` is found. Otherwise a `Callout` with `tone="warning"`, `icon="warning"` and `title="No longer active"`, holding an `xs` `Text` that reads "This change wasn't found in the last reload. It may have been archived or removed."

In `Panel`, while `openChange` is set and the gallery is hidden, the views row is replaced by `changePageTitle` and, while the change is listed, `changePageArtifacts`; the body, keyed `change-page-body` rather than `body`, holds `changePageContent`.

The back button is `close` ("×") because Orca has no left-pointing icon. A text `Button` showing "‹" was rejected for three reasons: an Orca `Button` has no accessible-name prop, so screen readers would read its text, "‹"; its `xs` size is the padded text-button size, not 24px; and it would move the name off the list's 24px column.

For a while the back button sat at the row's end, after the groups button and a 12px divider, under the header's buttons. It moved back to the start, where a back button is looked for and where it keeps the name on the list's column, and the divider went with it: it only kept the two buttons apart.

### The header names the page in muted text

While the page shows, the header's title reads "OpenSpec", `xs` and `semibold`, then "·" and "Changes" as `Text`s of their own, `xs`, muted and in the regular weight, 4px apart (the title box's `gap="sm"`). A nested `Text` " · Changes" was the first take; separate texts let the box's gap set the space on both sides of the dot, and let "Changes" take a lighter weight than "OpenSpec". The title box keeps `shrink={false}`.

### The groups button steps through three states

`groupsToggle({ id, change, state })` in `src/change-list.tsx` reads which groups are open through the same `isOpen` the chevrons use, so it picks up choices made anywhere, on the page or in the list. While the group holding the first unchecked task is collapsed, a press opens it and collapses the others; while that group is open but not every group, a press opens them all; while every group is open, a press collapses them all. With every task checked there is no such group, so it goes from all collapsed to all open. A press records a choice for every group in `state.groupChoices`, as pressing each chevron would, so the list shows the same groups. Its icon is `expand` or `collapse` and its tooltip "Expand first incomplete", "Expand all" or "Collapse all", for what the next press does. It returns null for a change without groups, and the title row leaves it out while the change is gone.

### The artifacts are pinned under the title row

The artifact strip stays under the title row, as the views row stays under the header in the Changes view: the panel's root draws the header, the title row, the strip and the body, 4px apart, and only the body scrolls. The body therefore starts with the progress row. The root draws its children from one array, so the strip, which only shows while the change is listed, leaves no empty slot.

### The top progress row's spacing

In the list, a change's progress row has no padding, so it sits tight between the strip and the groups. On the page it is the body's first row and has no padding either: the panel's 4px gap keeps it 4px under the pinned strip, and a 4px box under it keeps it 4px over the first group. Orca's `Box` pads both sides or neither, so the space below needs a box of its own.

### The gallery stays on top of the page

The component gallery is a development aid outside the specs. Opening it while a page shows draws the gallery as today, with header and views row, and leaves `openChange` set. Hiding it returns to the page. Pressing a view in the gallery's views row clears `openChange` along with `showGallery`, so it lands on that view and not back on the page.

### The page's body is a separate scroll container

The page's body gets its own key, so Orca mounts a new scroll container and the page opens at the top, instead of reusing the list's container and inheriting its scroll offset. Going back remounts the list's body, which then starts at the top as well. That's the accepted limitation.

Keeping the list mounted at zero height behind the page, to preserve its offset, was rejected. Its links would stay focusable and visible to screen readers while hidden.

## Risks / Trade-offs

- [A change without tasks loses its muted name, the cue the person chose earlier] → The missing count still sets it apart. This is the person's decision, recorded in the proposal as a spec break.
- ["OpenSpec · Changes" with `shrink={false}` could crowd the header buttons in a very narrow sidebar] → It's about 110px, well under Orca's minimum sidebar width. Revisit if a narrow-width check shows overlap.
- [The page and the list both draw details from one state, so a bug in `changeDetails` shows in both] → That's intended, and both are covered by tests that compare the page's rows against the list's.
- [`add-progress-lines` is unarchived and modifies the same `change-list` requirements] → This change's deltas copy its versions. Archive it first.

## Migration Plan

Nothing to migrate: no persisted state, data shape or manifest changes. Rolling back is reverting the code. A panel open on a change's page then shows the list on its next load.
