# Tasks

## 1. Shared details

- [x] 1.1 In `src/change-list.tsx`, move `detailRows` out of `changeList` into an exported `changeDetails({ id, change, state })` that returns the same rows without the divider. `changeList` calls it and adds its own `<id>-end-<name>` divider (design: "The details become a shared function, drawn by both places"). No behaviour changes: verify that `orca plugin test .` passes with no test edits.

## 2. Opening and closing a change's page

- [x] 2.1 Add `src/change-page.tsx` with `changePageTitle({ id, name, onBack })` and `changePageContent({ id, name, change, state })`, the content calling `changeDetails` with the `change-page` prefix (design: "The page is its own module, split into title and content"). In `src/panel.tsx`, add `openChange = atom('')`. While it is set and the gallery is hidden, draw the title row in place of the views row and the content in a body keyed `change-page-body`, passing the shared `changesList` state. Give `changeList` an `onOpen(name)` prop that the panel sets to `(name) => set(openChange, name)` (design: "Every name is a link that opens the page"). In a new `src/change-page.test.tsx`, test:
  - pressing `changes-link-add-data-worker` shows the title row with the back button and "add-data-worker", and no views row or list;
  - the body holds the artifact strip, progress row and groups as `change-page-…` rows, in the list's order, with the current group open;
  - the title row shows no count, and the page shows no divider;
  - a long name truncates.

  Verify with `orca plugin test .`.
- [x] 2.2 Make every change's name a `Link` that calls `onOpen`, the name of a change without tasks included, and stop the name from toggling `state.details`. In `src/change-list.test.tsx`, replace the tests for pressing the name and for the muted name: pressing a name opens the page and leaves the inline details as they were, and a change without tasks shows a link `changes-link-<name>` and still no count. In `src/panel.test.tsx` (around line 248), show the details with the details button instead of the name. Test that a change without tasks opens a page showing its artifact strip and "No tasks yet.". Verify with `orca plugin test .`.
- [x] 2.3 Make the back button a 24px ghost `IconButton` with `icon="close"`, `label="Back to Changes"` and `tooltip="Back"`, with the name starting 24px in (design: "The page is its own module, split into title and content"). Pressing it clears `openChange`. Test:
  - the button's props;
  - the name's 24px start, matching a list row's;
  - going back shows the views row with Changes selected;
  - a change whose details showed in the list still shows them;
  - a group collapsed on the page is collapsed inline, and the other way round;
  - the title row stays outside the scrolling body.

  Verify with `orca plugin test .`.
- [x] 2.4 While the page shows, make the header's title one `xs` semibold `Text` "OpenSpec" with a nested muted `Text` " · Changes" (design: "The header adds a muted ' · Changes'"). In `src/panel.test.tsx` or `src/change-page.test.tsx`, test that the header reads "OpenSpec · Changes" with " · Changes" muted on the page, and only "OpenSpec" on the list, and that Refresh and the gallery switch stay in place. Verify with `orca plugin test .`.

## 3. A change no longer active

- [x] 3.1 When `changePageContent` finds no change named `name`, draw a `Callout` with `tone="warning"`, `icon="warning"` and the title "No longer active", holding an `xs` `Text`: "This change wasn't found in the last reload. It may have been archived or removed." The title row stays. Using the tests' `reload` helper, test that:
  - a reload without the change shows the warning and keeps the name in the title row;
  - a later reload with the change brings its details back;
  - going back from the warning shows the list without the change's row.

  Verify with `orca plugin test .`.

## 4. Gallery over the page

- [x] 4.1 Leave `openChange` set while the gallery shows. Hiding the gallery returns to the page, and pressing a view in the gallery's views row clears `openChange` along with `showGallery` (design: "The gallery stays on top of the page"). In `src/panel.test.tsx`, test all three paths: open the page, then the gallery, then hide it; open the page, then the gallery, then press Archive; and that the header shows no " · Changes" while the gallery shows. Verify with `orca plugin test .`.

## 5. Integration checks

- [x] 5.1 Do this last, after section 6. Run `npx -p typescript tsc -p .` with no errors and `orca plugin check .` with no thrown errors, refused layouts or dropped props. Load the plugin with `orca plugin dev watch . --check --shot .orca/shots`. Loading now needs the person's approval of `workspace:read`, which the manifest asks for since the worktree overview work: show them what it grants and wait for their yes. Have the person open a change's page in Orca, and confirm three things there: the name lines up with the list's names, the header reads "OpenSpec · Changes", and "×" goes back.

## 6. Page refinements

Made after the first pass, while reviewing the page in use.

- [x] 6.1 In the title row, put the back button first, then the name in `md` (16px) text, then, at the row's end, `groupsToggle` from `src/change-list.tsx`: an `xs` ghost button that steps the groups through three states and records its choices in `state.groupChoices`, so the list shows the same groups (design: "The groups button steps through three states"). Test its three steps, its tooltips and names, that it follows the chevrons, the all-checked and one-group cases, that the list shows its choices, and that a change without groups, or one that is gone, shows none. Verify with `orca plugin test .`.
- [x] 6.2 Pin the artifact strip under the title row with `changePageArtifacts`, and draw the details in the body with `changeDetails({ inset: 0, strip: false })`, so they start at the page's left edge (design: "The artifacts are pinned under the title row"). Test the root's rows (header, title row, strip, body), that the strip is outside the body and the progress row first in it, and the details' indents. Verify with `orca plugin test .`.
- [x] 6.3 In the header, draw "·" and "Changes" as `Text`s of their own, `xs`, muted and in the regular weight, 4px apart (design: "The header names the page in muted text"). Test their size, weight and muting, the gap, and that both go when the page closes. Verify with `orca plugin test .`.
- [x] 6.4 Give the page's progress row no padding, 4px under the strip (the panel's gap) and 4px over the first group (a 4px box) (design: "The top progress row's spacing"). Test the gap, the padding and the box. Verify with `orca plugin test .`.
- [x] 6.5 Put the back button and the name in a box with no gap, keeping the 4px before the groups button, so the name starts 24px in, where the list's names start (spec: "Change page title row"). Test that the name's box follows the back button with no gap, and that the groups button stays 4px from the name. Verify with `orca plugin test .`.

## Workflow follow-up

- The worktree overview goes into a follow-up change, archived after this one because it modifies the same `change-list` and `sidebar-panel` requirements: the worktree's name and the `workspace:read` capability, "· Worktree" in the header, the to-do default, the changes button, the overall progress row and green counts. So does the artifact strip's order (Tasks first, capitalized names), which the main spec still gives as proposal, specs, design, tasks.
