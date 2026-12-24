# Proposal

## Why

The panel doesn't say which version it is, where it comes from, or whether the hook that logs time and cost is installed. People who installed the plugin from its Git URL also never learn of a new release: Orca's documentation has it update plugins by itself only when they come from a catalog, and Claude Code updates the hook only for those who turned that on.

## What Changes

- An (i) button at the right end of the header, after Refresh, opens an About page and closes it again.
- The page shows the plugin's name, version and URL, and what the timing hook is, with its version.
- The page can install the hook, update the hook and update the plugin, each with a button that shows the command it runs. The plugin's worker runs the command, only on a press.
- The plugin asks GitHub for its latest release once a day while the panel shows, and each time the About page opens. While the plugin or the hook is older than that release, the (i) button shows a warning.
- An update that asks for more access than the person approved is left to Orca's settings. The plugin never approves one itself.
- The panel shows its own name again, on the About page alone, on the line under the page's title, "About".
- The two developer tools, the switches to the component gallery and to the sample changes, move from every page's header to the About page's alone.
- What the plugin promises about access changes. Until now its worker only read the `openspec` folder, started no program and used no network, and the README says so. The README will say what it does now, and when. Orca doesn't ask people to approve the plugin again for this, as it needs no new capability, so the release note says it too.

## Capabilities

### New Capabilities

- `about-page`: the About page and its button, what it shows of the plugin and the timing hook, installing and updating them, the check for a new release and the warning.

### Modified Capabilities

- `sidebar-panel`: the header ends with the About button, after Refresh, and reads "About" on the About page. The panel's own name may show on the About page. The access the plugin uses now covers the check, and the installs and updates that a press starts.
- `panel-data`: the developer tools show on the About page alone, so the data switch changes what shows under that page.
- `change-page`: two scenarios that put the Refresh button at the end of the header now name the header's buttons.

## Impact

- New: `src/pages/about/`, an entity slice for the versions and their state, and a folder for the worker's side: finding and running `claude` and `orca`, and asking GitHub.
- Changed: the header, the routes, the layouts and the heartbeat in `src/app/`; `src/worker.ts` and the panel-worker protocol; the test helpers; `biome.layers.json`.
- `README.md` (Permissions, Install, Time and cost, the picture of the panel) and `CLAUDE.md`.
- No new dependency and no new Orca capability.
- Outside the plugin: GitHub's public API, the `claude` CLI and the `orca` CLI, on the person's machine.
