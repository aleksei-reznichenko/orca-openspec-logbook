# Proposal

## Why

Every view of the panel is drawn from one place. `src/panel.tsx` holds the reads, the heartbeat, the remembered choices, the header and both layouts, and what tells the Active and Archived views apart is `archived ? … : …` branches spread over four modules: about 50 lines in `panel.tsx`, `change-list.tsx`, `change-page.tsx` and `dashboard.tsx`. Changing one view means reading the code that draws all of them, and a new view, such as a spec's page, has no place to go.

At about 4,000 lines of source, adopting a layout is still a single move. Each feature added first makes that move larger.

## What Changes

- `src/` takes an adapted Feature-Sliced Design (FSD) layout, with the layers `app`, `pages`, `widgets`, `entities` and `shared`. `features` is added once an action is used in two places. Imports only go down the layers, folders on one layer don't import each other, and other code uses a folder only through its `index.ts`.
- Each view gets a folder of its own under `pages/`: Active, Archived, Specs, an active change's page, an archived change's page and the component gallery. The differences between Active and Archived move out of shared code into the page each belongs to.
- `app/` picks the page from a route computed from today's state: the gallery switch, the open change and the shown tab. It also draws the header and the layouts around the page.
- The panel's entry, `src/panel.tsx`, and the worker's, `src/worker.ts`, stay where the manifest names them.
- The parts another program could use unchanged keep narrow imports, so they can become packages later: the Orca UI parts (`shared/ui`, today's `src/components/`), the OpenSpec types and protocol (`shared/openspec`), and the worker's reader (`src/openspec-reader/`).
- Biome checks the layout: `noImportCycles` and `noReExportAll` are turned on, and `biome.layers.json` gives each layer an allow-list of what it may import.
- `CLAUDE.md` describes the layout and the rules for growing it.
- Nothing changes for the person using the panel: every view, text, element key, read and remembered choice stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes, so the change sets `skip_specs: true`; the specs name no source files.

## Impact

- Every file under `src/` moves. `src/panel.tsx`, `src/change-list.tsx`, `src/change-page.tsx`, `src/dashboard.tsx` and `src/changes.ts` are also split. Tests move with the code they cover and keep every assertion.
- `CLAUDE.md`: the Architecture, Orca limits and Conventions sections name the new paths and rules, and the one-test-file command names a new path. `README.md` names only the two entries, which stay.
- `biome.json` turns on `noImportCycles` and `noReExportAll`, and extends a new `biome.layers.json` that holds the layer rules.
- No manifest change, no new dependency and no build step.
- **Ordering:** this waits until the `add-space` branch lands, because its uncommitted work touches most of the same files. No other change is in flight.
- **Not covered:**
  - behavior changes, navigation included, such as Back returning to the previous view or an open page surviving a restart;
  - a `features` layer, which stays empty;
  - real packages, which wait until a second program needs one;
  - Steiger, FSD's own linter.
