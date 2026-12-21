# Proposal

## Why

The plugin is now named "OpenSpec Logbook" (manifest name, README), but the panel still calls itself "OpenSpec", in its sidebar tab and in its header, and the header goes on with a muted " · Sample", " · Worktree" or " · Changes" that repeats what the rows below already show: the "Sample changes" title row, the worktree's name, a change's title row with its back button. The header should carry the panel's name alone.

## What Changes

- The panel's header reads "OpenSpec Logbook" and nothing more, on every view: no muted "·" and no "Sample", "Worktree" or "Changes" after it. Its buttons stay as they are.
- The panel's title in Orca's right sidebar, and so its tab's tooltip, becomes "OpenSpec Logbook" (the manifest's panel `title`). The panel's id (`openspec`), its icon and the plugin's id stay as they are, so persisted choices carry over.
- The sample changes stay marked by the "Sample changes" title row under the header, as now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`: the panel's title and its tab's tooltip read "OpenSpec Logbook", and so does the header's title.
- `panel-data`: while the sample changes show, the header no longer reads "OpenSpec · Sample"; the "Sample changes" title row alone marks them.
- `change-page`: while a change's page shows, the header no longer reads "OpenSpec · Changes"; it reads "OpenSpec Logbook", as on every view.

## Impact

- `orca-plugin.json`: the panel's `title`.
- `src/app/header.tsx` (`header()` loses its `section` argument and the dot and section texts) and its callers in `src/app/layouts.tsx`.
- Tests that read the header's text: `src/app/panel.test.tsx`, `src/app/layouts.test.tsx`.
- No data, protocol, persistence or worker change.
