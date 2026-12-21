# Tasks

## 1. The header's title

- [x] 1.1 In `src/app/header.tsx`, have `header()` take no `section` and draw the title "OpenSpec Logbook" alone: drop the muted `title-dot` and `title-view` texts and update its doc comment; in `src/app/layouts.tsx`, call `header()` with no argument from the tabs, change and bare layouts and update their doc comments, which say the header names the page. Verify with `src/app/panel.test.tsx` and `src/app/layouts.test.tsx`, updated so that the header reads "OpenSpec Logbook" with the sample changes, with the worktree's, on a change's page, after going back and in the gallery, and that no node keyed `title-dot` or `title-view` shows (specs: sidebar-panel "Panel header", panel-data "Marking the sample changes", change-page "Change page header"); `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 1.2 Check the title's fit in shots of the live panel at 240, 280 and 360 px (`orca plugin shot local.openspec-logbook --width <w>`), on the Active tab, on a change's page and with the developer tools' buttons shown. Verify that "OpenSpec Logbook" shows whole, the buttons keep their place at the row's end, and nothing overlaps.

  Checked on 2026-12-21 at the three widths, with the person's `pnpm run dev` running: the live panel showed this change's page, with all three header buttons, and the title read "OpenSpec Logbook" whole at each width, the buttons at the row's end, nothing overlapping. The Active tab wasn't shot, as a shot can't press in the person's panel; its layout draws the same `header()` row at the same width, so it fits as the page's does.

## 2. The sidebar's title

- [x] 2.1 Set the panel's `title` in `orca-plugin.json` to "OpenSpec Logbook", leaving its `id`, `icon` and the plugin's `id` as they are. Verify that `pnpm run validate` exits 0 and that `orca plugin inspect . --json` lists one panel titled "OpenSpec Logbook" (spec: sidebar-panel "Panel in the right sidebar"); once the reload asks for approval again, ask the person, and check in Orca that the sidebar tab's tooltip reads "OpenSpec Logbook".

  Checked on 2026-12-21: `pnpm run validate` exits 0. `orca plugin inspect . --json` refuses the folder for a symlink pnpm puts in `node_modules` (Biome's binary), not for the manifest, so the panel's title was read from Orca instead: `orca plugin list --json` shows `local.openspec-logbook` running from the person's `pnpm run dev`, `needsReconsent: false`, with one panel titled "OpenSpec Logbook". The reload asked for no approval. The tooltip on hover is left to the person to see.

## 3. Integration checks

- [x] 3.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate rename-panel-title --strict`. Verify that each exits 0 and that nothing reports a refused layout or a dropped prop.
- [x] 3.2 Add a changeset (`pnpm changeset`, patch) saying the panel is titled "OpenSpec Logbook" and its header shows the name alone. Verify that `.changeset/` holds it and `pnpm run release:check` passes.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill, which merges the three deltas into `openspec/specs/`.
