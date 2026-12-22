# Proposal

## Why

The panel's first row says only "OpenSpec Logbook", which its tab in the sidebar already says, and the name of what shows, a worktree or a change, comes second. The one thing in that row that people use is Refresh, so it spends 32px at the top of every view on a button. What shows should come first, with Refresh on the same line.

## What Changes

- The header no longer reads "OpenSpec Logbook" on every view. It shows the title row that came under it: on the tabs, the worktree's name or the sample project's, its badge and its facts; on a change's page, the back button, the change's name, its badge and its facts.
- Refresh stays, now at the right end of the title's line. Under `pnpm run dev`, the gallery and data switches stay right before it.
- Everything under the title moves up by 32px, the old row and its gap.
- Where there is no title to show, as no worktree is known or the component gallery shows, the header holds its buttons alone, in the same place, so Refresh and the way out of the gallery never go.
- On the page of a change without artifacts, whose title row ends with the groups button, that button comes right before the header's.
- A name has less room by the buttons beside it: 32px for Refresh alone, 80px with the two developer switches. A long one is shortened that much sooner.
- The sample changes, which the developer tools and the README's picture show, stand under a project's name, "OpenSpec Logbook", in place of "Sample changes", as a person's changes stand under their worktree's.
- The header no longer follows the look of Orca's Agents panel, which the spec asked for.
- The panel's title in Orca, which its tab's tooltip shows, stays "OpenSpec Logbook".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`: the header shows the title row and its buttons in place of the plugin's name, and needn't match Orca's Agents panel; the title row above the tabs is in the header, not under it, so the tabs come right under the header, and over the sample changes it reads "OpenSpec Logbook", the name of the sample project.
- `change-page`: while a change's page shows, the header shows the change's title row, with the header's buttons at the end of its line.
- `panel-data`: the sample project's name marks the sample changes, as the header's title, in place of "Sample changes" in a row under the header.

## Impact

- `src/app/header.tsx`: `header()` takes the title it shows. `src/app/layouts.tsx`: the three layouts give it theirs, the gallery's none.
- `src/entities/change/samples.ts`: the sample project's name, which `tabsLayout()` shows.
- Nothing else in the panel's code changes but comments that place the title row under the header, in `src/widgets/changes/page-parts.tsx` and `src/testing/panel.ts`.
- Tests: the seven files that list the panel's rows or read the header's text, in `src/app/`, `src/pages/` and `src/widgets/changes/`.
- Docs: `CLAUDE.md`'s notes on `src/app/`, and the README's picture, `images/panel.png`, whose three views show the old header. A changeset for the release note.
- No change to the manifest, the worker, what the panel remembers or what it reads, and no new capability to approve.
