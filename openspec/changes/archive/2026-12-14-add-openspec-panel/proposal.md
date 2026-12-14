# Proposal

## Why

Following OpenSpec work from Orca today means switching to a terminal and running the `openspec` CLI. An OpenSpec panel in Orca's right sidebar would keep that work in view beside the agents doing it, and this first change builds the panel itself so later changes only need to fill it with data.

## What Changes

- Add an Orca plugin that puts an **OpenSpec** panel in Orca's right sidebar, with its own tab in the sidebar's activity bar.
- Give the panel a header modeled on Orca's built-in Agents panel: the title "OpenSpec" with a Refresh button beside it.
- Keep the header fixed at the top of the panel while the content below it scrolls.
- When Refresh is pressed, show a busy indicator in place of the button until the reload finishes.
- Below the header, show an empty state saying there is nothing to show yet.
- Read no OpenSpec data yet and ask Orca for no capabilities. Showing changes, tasks and specs is left to later changes.

## Capabilities

### New Capabilities

- `sidebar-panel`: the OpenSpec panel in Orca's right sidebar. It covers the panel's tab, its fixed header with the title and the Refresh control, the busy state while a refresh runs, and the empty state shown when there is nothing to display.

### Modified Capabilities

None. The project has no specs yet.

## Impact

- New plugin files at the repository root: `orca-plugin.json`, the panel entry under `src/`, `tsconfig.json` and the panel's tests. `openspec/`, `CLAUDE.md` and `README.md` sit inside the plugin folder; Orca ships them with the plugin but never loads them.
- Requires Orca 1.4.248 or later, the first version with the layout container that keeps the header fixed. Loading or installing the plugin needs a one-time approval in Orca, because the panel runs code. The plugin requests no capabilities.
- No runtime dependencies beyond Orca itself.
- `CLAUDE.md` gains the plugin's development commands, because it currently says the repository has no application code.
