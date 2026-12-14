# Design

## Context

See proposal.md for why this change exists. The facts below come from Orca 1.4.309, the installed build, and from Orca's source at the `v1.4.309` tag.

- A plugin is a folder with `orca-plugin.json` at its root. Each panel the manifest declares becomes a tab in the right sidebar's activity bar, and the panel's `title` is that tab's tooltip.
- Orca draws no header above a plugin panel: the right sidebar gives the whole panel area to the plugin (`RightSidebar.tsx`, `RetainedPluginPanels.tsx`, `PluginPanel.tsx`). The plugin draws its own header.
- Orca renders a components panel (`"ui": "components"`) inside a single container that scrolls as a whole and has 12px padding (`PluginDeclarativeView.tsx`).
- The reference look is the Agents panel header (`AiVaultPanelHeader.tsx`):
  - a 12px semibold title;
  - 24px ghost icon buttons with 12px icons at the end of the row;
  - a spinner in place of Refresh while loading;
  - a bottom border.

  Its header stays put while the list below it scrolls.
- Panels cannot read files or run processes, so showing OpenSpec data will need a trusted Node worker later.
- `orca plugin create` writes only into a new or empty folder.

## Goals / Non-Goals

**Goals:**
- The parts of the Agents header this panel uses (title, Refresh button, busy spinner, bottom border) look the same in both panels.
- A single seam where the data change plugs in loading, without restructuring the panel.

**Non-Goals:**
- Copying the rest of the Agents header: subtitle, menus, scope switch and search.
- A general data-loading layer beyond the one `load` function the seam takes.

## Decisions

### 1. A components panel at the lowest execution level

The plugin declares `execution: "sandboxed-ui"` and one panel with `"ui": "components"`. It is scaffolded from Orca's `components` template.

- **Why:** this is Orca's recommended shape for panels made of lists, buttons and status. Its controls follow Orca's theme without any styling of ours, and `orca/testing` can drive them in tests. `sandboxed-ui` is the lowest level that allows a panel, so approving the plugin grants no capabilities.
- **Alternatives:**
  - An `html` panel gives full CSS control, including exact pixels and a CSS sticky header. In exchange we would restyle every control with Orca's design tokens and lose the component test kit.
  - The `worker-panel` template (`trusted-worker`) pays off only once there is data to load, and adding `main` later is additive.

### 2. Plugin at the repository root

`orca-plugin.json` sits at the repo root, beside `openspec/`, `CLAUDE.md` and `README.md`.

- **Why:** Orca's guide recommends one plugin per repository with the manifest at its root. `orca plugin install <owner>/<repo>` and the public plugin listing both work per repository. The extra folders ship inside the plugin but are never loaded, stay far below the 2,000-file limit, and editing them never triggers a new approval.
- **How:** `orca plugin create` refuses a non-empty folder, so scaffold into a temporary folder and move the files in.
  - Keep the repo's `README.md` and add the template's development notes to it.
  - Take the template's `.gitignore` (`node_modules/`, `.orca/`) and `.gitattributes` unchanged.
- **Alternative:** a `plugin/` subfolder would keep the planning files out of the plugin, but installing it from Git would then need a catalog entry with `source.path`.

### 3. Manifest

- `id: "openspec-tracker"` (ids starting with `orca-` are reserved), `name: "OpenSpec"`, `version: "0.1.0"`.
- No `publisher`: Orca derives it from where the plugin is installed from.
- `manifestVersion: 2`, `pluginApi: 1`, `engines.orca: ">=1.4.248"`, and no `capabilities`.
- **Why 1.4.248:** it is the first Orca with `Box` (`ui.catalog` 4), which the fixed-header layout needs (decision 5). The template's `>=1.4.246` would let Orca 1.4.246 and 1.4.247 load a panel they can't draw.
- One panel: `id: "openspec"`, `title: "OpenSpec"`, `icon: "layers"`, `entry: "src/panel.tsx"`, `ui: "components"`.
- **Why `layers`:** a built-in icon name works on every Orca that supports components panels, and stacked layers suggest changes and specs.
- **Alternative:** a custom SVG path icon needs Orca 1.4.274 or later. It can replace `layers` in a later change.

### 4. Header and body built to match the Agents panel

| Agents header | Plugin |
|---|---|
| 12px semibold title | `Text size="xs" weight="semibold"` |
| 24px ghost Refresh button with a 12px icon | `IconButton icon="refresh" size="xs" label="Refresh"` (ghost by default) |
| Spinner while loading | `Spinner label="Refreshing" labelHidden` in the button's place |
| Bottom border | `Separator` |

- **Why `Text` for the title:** `Heading` draws at 16px or 14px (levels 1 and 2) or as 10px uppercase (level 3). Only `Text` at `xs` and `semibold` matches the Agents title. The panel is already named by its tab, so the title doesn't need to be a heading element.
- **Alternative:** `Heading level={2}` would give screen readers a heading, at the cost of a visibly larger title than the Agents panel's.
- **Steady row:** the button and the spinner share a fixed 24x24 `Box`, so the row doesn't shift when one replaces the other.
- **Body:** `EmptyState title="Nothing to show yet" description="OpenSpec changes will show up here."`.
- **Accepted differences:** compared with the Agents panel at the same width in Orca 1.4.309, two differences remain:
  - Orca pads components panels by 12px, where the Agents header uses 10px at the sides, so the title and the Refresh button sit about 2px further in.
  - The Agents title sits above a second line ("Indexed history"), and its buttons are centered on both lines. The one-line OpenSpec title is level with Refresh instead, and both Refresh buttons sit at the same height.

  A second line, or an `html` panel for exact padding, was considered and declined.

### 5. Fixed header layout

The panel's root is a `Box direction="column" height="100%"` that holds three things:
- the header row;
- the `Separator`;
- a body `Box grow scroll="y"`.

Orca's container scrolls as a whole. A root that exactly fills it, with a body that scrolls on its own, keeps the header still.

- **Verified in Orca 1.4.309:** `height="100%"` resolves, because Orca's panel container is a full-height flex column (`h-full min-h-0`). A shot with overflowing content showed the body clipped at its own edge above Orca's padding, and scrolling it in Orca kept the header in place.
- **Fallback:** if a components panel can't pin the header, the panel moves to `"ui": "html"`, with a CSS sticky header and Orca's design tokens for colors. That reverses decision 1, so stop and re-plan rather than work around it.

### 6. Refresh logic in its own module

`src/refresh.ts` holds a `refreshing` atom and a `refresh(load)` function:
1. Return at once if a reload is already running.
2. Set `refreshing`.
3. Await `load()`.
4. Clear `refreshing` in a `finally` block.

In this change, the panel calls `refresh` with a loader that resolves immediately. The data change replaces it with a request to the plugin's worker.

- **Why a separate module:** tests pass in a loader they control, so they can observe the busy state that an instant reload only flashes.
- **Busy flag:** an unkeyed atom, because it should reset on hot reload. `set` is called only from the press handler, since atoms throw when set during rendering.
- **No artificial minimum spinner time:** real loading arrives with the data change.
- **Alternative:** keeping the state inside `panel.tsx` would leave tests no way to hold a reload open.

## Risks / Trade-offs

- [A components panel can't pin the header] → Checked with a shot of overflowing content and a manual scroll: the header stays (decision 5). The `html` fallback remains if a later Orca changes the panel container.
- [An instant reload makes the busy state invisible in use] → Acceptable until there is data. Tests assert the busy state with a pending loader.
- [The title isn't a heading element for screen readers] → The tab already names the panel. Revisit if screen-reader checks show a gap.
- [Generated `.orca/` types aren't in Git, so type-checking needs `orca plugin types .` or `orca plugin dev watch .` to run first] → Document the command in `CLAUDE.md` and the README.
- [`.gitattributes` with `* -text` turns off line-ending conversion for the whole repo] → Harmless here, since every file uses LF. It keeps plugin files byte-identical across platforms.
