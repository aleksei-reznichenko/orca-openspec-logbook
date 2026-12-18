# Design

## Context

See `proposal.md` for the motivation. The code as it stands:
- `src/panel.tsx` (528 lines) holds the reads and the heartbeat, the route state (`shownTab`, `openChange`, `showGallery`), the data choice (`dataSource`), the header, and the layouts of the tabs, a change's page and the gallery, in one `Panel()`.
- `src/change-list.tsx` (703 lines) draws the lists, but it also serves as the kit of a change's details: `src/change-page.tsx` and `src/dashboard.tsx` import from it.
- `src/components/` already follows a package-like rule: its parts take plain values and import nothing outside the folder.
- The worker, `src/worker.ts`, reads with `src/scan.ts`. Both sides share the types in `src/changes.ts` and `src/protocol.ts`.
- 174 tests in 10 files. The tests of the views mount the whole panel and find elements by key.
- Two atoms are persisted under their names: `dataSource` and `shownTab`.

What Orca allows, from its bundled guide and its loader:
- There's no bundler and no file-system router. The panel imports only `orca`, `orca/*` and relative files, and imports that leave the plugin folder are refused.
- `./x` finds `x.tsx`, then `x.ts`, then `x/index.*`, so a folder's `index.ts` works, live and in tests. The loader also accepts imports starting with `/`, from the plugin root, but the guide documents only relative ones.
- `orca plugin test` runs every `*.test.ts(x)` under the folder, skipping `node_modules`, `.orca`, `dist` and dot-folders.
- The `orca` API has `derived()` for computed atoms, and nothing for routing.
- Each file is transpiled on its own, under a time budget.

The specs describe behavior and name no source files, so none of them changes.

## Goals / Non-Goals

**Goals:**
- Each view's code is in one folder, and a view that changes doesn't touch another's.
- A new view, kind of data or action has a known place, and the layout adds structure only as the code needs it.
- The move is proved by the existing tests, unchanged apart from their imports and their place.

**Non-Goals:**
- Any change on screen or in behavior, navigation included.
- Real packages, a bundler, path aliases.
- Every convention of full FSD (see "An adapted FSD").

## Decisions

### An adapted FSD: its binding rules, and its conventions only as folders grow

The layers, from the top: `app`, `pages`, `widgets`, `features`, `entities`, `shared`. Three rules bind:
- a file imports only from layers below its own;
- folders on the same layer ("slices") don't import each other;
- code outside a slice uses it only through its `index.ts`.

FSD's own conventions are taken up only as the code needs them:
- `features/` is added with the first action used in two places;
- a slice gets `ui/`, `model/` and `lib/` subfolders ("segments") once it has more than five source files, `index.ts` and tests aside;
- entities hold no UI (see "One widget draws changes, wherever they show").

Alternatives considered:
- **Route folders alone, as Next.js has them:** nothing says where code shared by two views goes, so it drifts into one folder again.
- **Screens first:** route folders plus one `changes/` folder for everything shared. It's simpler, but `changes/` becomes the next `change-list.tsx`.
- **Specs first:** one folder per OpenSpec capability. It traces each requirement to a folder, but spec boundaries aren't code boundaries: "Empty states" is a `sidebar-panel` requirement, drawn and tested with the list. Splitting a spec would also move a folder.
- **Full FSD, as its linter Steiger checks it:** segments in every slice, entities with their own UI, and features even with one user. Each adds folders or depth at this size, and entity UI would split the rows from `countThatFit()`.
- **A package per feature:** Orca refuses bare imports, and no feature here has a second user.
- **Atomic design** sorts UI by size and has no place for reads, state or the worker. **Clean architecture** is too much ceremony for 4,000 lines.

### The layout

```
src/
  panel.tsx                entry named by the manifest: re-exports app/
  worker.ts                entry named by the manifest: answers the two requests
  worker.test.ts
  node.d.ts
  app/                     no slices: the shell, routing and the data lifecycle
    index.ts               Panel and setup
    panel.tsx              Panel(): the route's layout and page
    routes.ts              Route, the derived route, the route table
    navigation.ts          shownTab, openChange, showGallery; showTab, open, back, switchData, readShown()
    layouts.tsx            the tabs, change and bare layouts
    header.tsx             the title and the gallery, data and refresh buttons
    setup.ts               following the worktree, the heartbeat, worktreeName
    panel.test.tsx
    layouts.test.tsx       the tabs, and the header on a change's page
  pages/                   one slice per view
    active/                index.ts  page.tsx  page.test.tsx
    archived/              index.ts  page.tsx  page.test.tsx
    active-change/         index.ts  page.tsx  not-found.tsx  page.test.tsx
    archived-change/       index.ts  page.tsx  not-found.tsx  page.test.tsx
    specs/                 index.ts  page.tsx
    gallery/               index.ts  page.tsx  list-row-table.tsx  list-row-tree.tsx  page.test.tsx
  widgets/
    changes/               index.ts  list.tsx  details.tsx  page-parts.tsx  state.ts  (+ a test file for each of the first three)
  entities/
    change/                index.ts  keys.ts  progress.ts  labels.ts  data.ts  samples.ts  (+ tests)
  shared/
    ui/                    index.ts + today's src/components/
    openspec/              index.ts  change.ts  protocol.ts
    lib/                   index.ts  refresh.ts
  openspec-reader/         index.ts  scan.ts  scan.test.ts: the worker's reader, outside the layers
  testing/                 fixtures and mount helpers for tests, outside the layers
```

Where today's code goes:

| Today | Goes to |
| --- | --- |
| `panel.tsx`: `Panel`, the header, the layouts, `loadNothing` | `app/panel.tsx`, `app/header.tsx`, `app/layouts.tsx` |
| `panel.tsx`: `setup`, `worktreeName` | `app/setup.ts` |
| `panel.tsx`: `shownTab`, `openChange`, `showGallery`, `showTab`, `switchData`, `readShown`, the tabs' list | `app/navigation.ts` |
| `panel.tsx`: `dataSource`, `panelData`, `worktreeData`, `archiveData`, the reads, `forgetWorktree`, `dropReads`, `listState` | `entities/change/data.ts`, with `listState` split into `activeListState` and `archiveListState` |
| `panel.tsx`: `changesContent`, `emptyReasons` | `widgets/changes/list.tsx`, as the list's states (reading, failed, nowhere to read), with texts each page passes |
| `panel.tsx`: `tabDashboard`, `tabContent` | the list pages, `pages/specs`, and the route table |
| `change-list.tsx`: `changeList`, `changesToggle`, `countThatFit`, `showsDetails`, the empty state | `widgets/changes/list.tsx`; the empty state's texts and icon go to the list pages |
| `change-list.tsx`: `changeDetails`, `artifactStrip`, `groupsToggle` and their helpers | `widgets/changes/details.tsx` |
| `change-list.tsx`: `ChangeListState`, `changeListState` | `widgets/changes/state.ts` |
| `change-list.tsx`: `currentChange`, `currentGroup`, `shownGroups` | `entities/change/progress.ts` |
| `change-page.tsx` | `widgets/changes/page-parts.tsx`; each gone warning goes to its page's `not-found.tsx` |
| `dashboard.tsx`: `archiveDate`, `statusLabel` | `entities/change/labels.ts` |
| `dashboard.tsx`: `changesDashboard`, `changePageDashboard` | the two list pages and the two change pages, each building its own cells with `shared/ui`'s `dashboard` |
| `changes.ts`: the types, `splitArchiveName` | `shared/openspec/change.ts` |
| `changes.ts`: `changeKey`, `readChangeKey` | `entities/change/keys.ts` |
| `protocol.ts` | `shared/openspec/protocol.ts` |
| `scan.ts` | `openspec-reader/scan.ts` |
| `sample-changes.ts` | `entities/change/samples.ts` |
| `refresh.ts` | `shared/lib/refresh.ts` |
| `components/*` | `shared/ui/*` |
| `gallery.tsx`, `list-row-table.tsx`, `list-row-tree.tsx` | `pages/gallery/` |
| `worker.ts`, `node.d.ts` | stay |

`readShown()` sits in `navigation.ts`, not in `setup.ts`: `switchData` calls it, and `setup.ts` imports `navigation.ts`, so there it would close an import cycle, which `noImportCycles` refuses.

Within a slice, files import each other directly. Only code outside it uses its `index.ts`, so no slice loads itself through its own index.

### The route is derived from today's state

`app/routes.ts` computes the route with `derived()`, with the precedence `Panel()` has now: the gallery, then an open change, then the tab.

```ts
type Route =
  | { page: 'active' | 'archived' | 'specs' }
  | { page: 'active-change' | 'archived-change'; key: string }
  | { page: 'gallery' }
```

A change's page is chosen by its key: `readChangeKey(key).archived`. The route table pairs each page with its layout.

Nothing below `app/` reads the route:
- pages get what they need as parameters and callbacks: the key, the shared list state, `onOpen`, `onBack`, and the press that shows the other list. This is how `changeList` and `changePageTitle` already work.
- `readShown()` and the heartbeat stay in `app/`, and still read the archive while `shownTab` is `archived`, including while an archived change's page is open.

The atoms keep their names, so the remembered tab and data choice survive the update.

Alternatives considered:
- **One `route` atom with a history:** Back would return to the previous view and a page could be remembered. Both are behavior changes and belong in a change of their own.
- **Route state in `shared/routes`:** only needed once code below `app/` navigates (see "How the layout grows").

### Pages fill a layout's slots

`app/layouts.tsx` draws the frame and its keys as `Panel()` draws them now:
- **the tabs layout:** `header`, `worktree-title`, `tabs`, and the body `<tab>-body`;
- **the change layout:** `header` and the body `change-page-body`;
- **the bare layout:** `header` and `gallery-body`.

Each layout keeps its rows in one array of children, as now.

A page returns the parts its layout leaves open:
- **a tab page:** the end of the tab row (its changes button), its dashboard rows and its body;
- **a change page:** its title row, its pinned rows (dashboard and artifacts) and its body;
- **the gallery:** its body.

Inside a page folder, the Next.js names apply where they fit:
- `page.tsx` is the page;
- `not-found.tsx` is a change page's warning for a change the last reload no longer found.

Next.js's `loading` and `error` states have twins here: "Reading changes" and "Couldn't read changes". Both list pages draw them, so they're the list states in `widgets/changes`, with texts each page passes.

Active and archived changes get a page each. They differ in their dashboard cells, in their not-found text and in which list they look in. A key with the `archive/` prefix can only match an archived change, so looking in one list finds what looking in both does now.

Alternatives considered:
- **One change page for both kinds:** it keeps the `archived` branches this change sets out to remove.
- **Nested route folders such as `archived/[name]`:** FSD keeps slices side by side and bans code sharing between them, and without a file-system router the brackets mean nothing.

### The Active and Archived branches move to their pages

| Branch today | Afterwards |
| --- | --- |
| which reading a list goes by (`listState(archived)`) | `activeListState()` and `archiveListState()` in `entities/change`, each called by its page |
| the list dashboard's cells (`changesDashboard`) | each list page builds its own |
| the empty state's icon and texts, and the reading and failed texts | each list page passes its own to `widgets/changes` |
| the change dashboard's cells (`changePageDashboard`) | each change page builds its own |
| the gone warning (`changePageContent`) | each change page's `not-found.tsx` |
| which list a change page looks in | each change page looks in its own |
| `readShown`, the heartbeat and `showTab` reading `shownTab` | stay in `app/` |

What stays is data, not a view's choice:
- `statusLabel` ("Partial" or "Ongoing") and `currentChange`, which read a change's own `archived` field;
- the dates and keys, read from the key's form.

The list widget keeps one plain value saying which kind of change it lists, for the "Opened:" line under it. That line shows for an opened change of the listed kind even when the change is no longer listed.

### One widget draws changes, wherever they show

`widgets/changes` holds the lists, a change's details, the parts of a change's page and `ChangeListState`. Four pages draw these details, and the change-page spec's "Choices shared with the Changes view" requirement makes the list and the page share one state. `app/` creates that state once and hands it to the four pages.

`countThatFit()` stays in `widgets/changes/list.tsx`, in the folder that draws what it counts (CLAUDE.md: keep its counts in step with how rows draw). Its comment names the parts in `details.tsx` it counts.

Alternatives considered:
- **`widgets/change-list` and `widgets/change-page`:** the page needs the list's details, and one widget may not import another.
- **The details in `entities/change`, as full FSD's entity UI:** the drawing and its count would sit two layers apart.

### Two runtimes, and the parts that could become packages

- **`shared/openspec`** holds the types that mirror the CLI's JSON, `splitArchiveName` and the protocol. It imports nothing, and both the panel and the worker use it. `changeKey()` and `readChangeKey()`, the panel's own key format, go to `entities/change`.
- **`openspec-reader/`** is the worker's reader. It imports only `node:*` and `shared/openspec`, and only `src/worker.ts` uses it. Its name isn't `worker/` because Orca resolves `./worker` to `worker.ts` before `worker/index.ts`, so a folder of that name next to the entry would be a trap.
- **`shared/ui`** keeps today's rule for `src/components/`: plain values, and no import outside the folder except `orca`.
- **No panel file imports `openspec-reader`.** An `index.ts` loads everything it re-exports, and `node:fs` would fail in the panel.

These become real packages only when a second program needs one. Orca refuses bare imports, so that would mean copying their files in, or a bundle step.

### The entries stay where the manifest points

`src/panel.tsx` becomes `export { default, setup } from './app'`, and `src/worker.ts` stays the worker, importing the reader. The manifest and the approved access don't change.

The re-exported default is checked first, with `orca plugin check .` and a live load. If Orca refuses it, `Panel` and `setup` stay in `src/panel.tsx` as the root of `app/`.

### Tests move with their code; their helpers sit outside the layers

Tests keep mounting the whole panel (CLAUDE.md), so they import the entry, and test files are exempt from the layer rules.

`src/testing/` holds the fixtures and mount helpers that `change-list.test.tsx` and `change-page.test.tsx` each define today: `task`, `group`, `artifacts`, `change`, `archived`, `worker`, `mountWith`, `reload`, `nodes`, `boxes`, `text` and others. They import the panel entry, which a folder inside `shared/` couldn't.

Test files first move as they are. Then `change-list.test.tsx` (56 tests) and `change-page.test.tsx` (19) are split among the code they cover, with the count and every assertion unchanged: the pages, the widget (`list.test.tsx`, `details.test.tsx`, `page-parts.test.tsx`) and, for the tests of the tabs and of the header on a change's page, which `src/app/layouts.tsx` draws, `src/app/layouts.test.tsx`. A test that covers both list pages sits with the Active page's, and one that covers both change pages with the active change's. A helper that more than one of the new files needs moves to `src/testing/` too.

### Lint checks the rules

Biome checks every rule, with no other linter or script. What follows was tried on Biome 2.6.11, on a model of this layout with a violation of each rule planted in it.

The preset, Biome's recommended rules, stays as it is. The rules that would clash with Orca or the layout are off in it:
- `noBarrelFile` would flag the `index.ts` files;
- `noDefaultExport` would flag the entries, whose default exports Orca loads;
- `useImportExtensions` would ask for extensions, which Orca's imports go without;
- `noUndeclaredDependencies` and `noUnresolvedImports` would flag `orca`, which resolves through `.orca/types`, not `node_modules`.

`biome.json` turns on two rules, which today's code passes:
- `suspicious/noImportCycles`: a cycle can leave a module's atom undefined when the panel loads. It lints today's 29 files in 36 ms.
- `performance/noReExportAll`: each `index.ts` names what it exports, so it can't load a whole folder, Node code included.

The layer rules go in `biome.layers.json`, which `biome.json` extends after the preset. Each entry of its `overrides` gives `style/noRestrictedImports` an allow-list for a set of files, test files left out, and a message saying what those files may import:

| Files, in this order | May import |
| --- | --- |
| `src/panel.tsx` | `./app` |
| `src/worker.ts` | `node:*` and `node:*/*`, `orca/worker`, `./openspec-reader`, `./shared/openspec` |
| `src/app/**` | `./**`, `../<layer>/*` for every layer below it, `orca` |
| `src/<layer>/*/*`: a slice's files | `./**`, `../../<lower layer>/*`, `orca` |
| `src/<layer>/*/*/**`: the files in a slice's subfolders | `./**`, `../<subfolder>/**` in the same slice, `../../../<lower layer>/*`, `orca` |
| `src/shared/**` | `./**`, `orca` |
| `src/shared/openspec/**` | `./**` |
| `src/openspec-reader/**` | `./**`, `node:*` and `node:*/*`, `../shared/openspec` |

`<layer>` is each of `pages`, `widgets`, `features` and `entities`. Its lower layers are the ones after it in that list, and `shared`.

Anything not listed is an error. One path segment after a layer's name reaches only a slice's `index.ts`, so the same lists forbid imports from a higher layer, from a sibling slice and past an index. They also keep Orca's limits:
- no package, since nothing bundles it;
- no `node:*` in panel code;
- `orca/testing` only in tests;
- `orca/worker` only in the worker.

Test files and `src/testing/` have no entry.

The entries cover `features/`, a slice's subfolders and new folders in `shared/` before they exist. A slice with subfolders keeps only its `index.ts` at its root, as in FSD: files in its subfolders can't import other files there. `app/` stays flat. A file in a subfolder of it fails lint as soon as it imports from outside that subfolder.

How the patterns match:
- A pattern matches the whole specifier as written. `*` is one path segment and `**` any number; a trailing `/**` needs at least one.
- `!` allows again, and the last pattern that matches wins. Between two entries that match a file, the later one wins, which is why `shared/openspec` comes after `shared/`.
- `*` also matches `..`. In a slice's subfolder, `../*/**` would let `../../<sibling slice>` through. So those entries forbid `../../**` again right after it, then allow the lower layers.
- Character classes such as `[!.]` are refused.

The entry for a page's files:

```json
{
  "includes": ["src/pages/*/*", "!**/*.test.ts", "!**/*.test.tsx"],
  "linter": { "rules": { "style": { "noRestrictedImports": { "level": "error", "options": { "patterns": [{
    "group": ["**", "!./**", "!../../widgets/*", "!../../features/*", "!../../entities/*", "!../../shared/*", "!orca"],
    "message": "A page imports its own files, the index.ts of a slice in a lower layer, and orca."
  }] } } } } }
}
```

Alternatives considered:
- **`noPrivateImports` with package visibility by default:** it stops imports past an index, but every export of an `index.ts` would need a `@public` tag, and it knows nothing of layers or sibling slices.
- **Steiger, FSD's linter:** its default rules ask for segments in every slice and flag slices with one user, which this layout leaves out on purpose.
- **A script that checks import specifiers:** Biome expresses every rule, so there's nothing left for one to do.

### How the layout grows

These rules go into CLAUDE.md:
1. **A new view** is a new page slice and one entry in the route table: a spec's page for `/specs/<id>`, say, or an artifact's view.
2. **Code starts in the page that uses it.** When a second page needs it, it moves down: a UI block to `widgets/`, data or domain logic to `entities/`, plain parts to `shared/`.
3. **A new kind of data** gets an entity slice, such as `entities/spec` once the Specs tab reads specs.
4. **`features/`** is created for the first action used in two places, such as opening an artifact, archiving a change or checking a task.
5. **A slice with more than five source files** gets `ui/`, `model/` and `lib/`.
6. **The package-ready parts** keep their narrow imports, and become packages only for a second program.
7. **Code below `app/` that must navigate** takes a callback. If that spreads, the route atoms move to `shared/routes`.

None of these steps changes the lint config: its entries already cover new slices, `features/`, a slice's subfolders and new folders in `shared/`.

## Risks / Trade-offs

- [A moved function draws a different key, or a persisted atom gets another name] → The tests find elements by key and mount with persisted choices. The names `dataSource` and `shownTab` are fixed above.
- [Orca refuses a re-exported default in the panel's entry] → Checked first. The fallback keeps `Panel` and `setup` in `src/panel.tsx`.
- [An import cycle through `index.ts` files leaves an atom undefined at load] → `noImportCycles` is on before the first move. A slice never imports its own index, and `orca plugin check .` after each step loads the panel as Orca does.
- [A panel file pulls in Node code through an index] → The reader lives outside `shared/`. The layer rules forbid importing it, or `node:*`, from panel code, and `noReExportAll` keeps each index to the names it lists.
- [A pattern lets through more than it seems to, as `*` matching `..` did in a slice's subfolder] → Those entries forbid `../../**` again. A task plants a violation of each rule, a sibling import from a subfolder included, and checks that lint fails on it. That check is worth repeating after a Biome update.
- [Splitting files loses their line history in `git blame`] → Files that move whole move in a commit of their own, so `git log --follow` traces them. Split ones keep a pointer in their commit message.
- [The worker behaves differently on Orca's runtime than in the tests] → `orca plugin dev request` checks both requests after the move.
- [Imports get longer, `../../` and at most three levels, since Orca documents only relative imports] → Accepted.
- [More, smaller files to transpile when the panel loads] → Accepted. Each file is transpiled on its own, and smaller files stay further within the time budget.

## Migration Plan

This starts once the `add-space` branch has landed, on a branch from `main`. Each step leaves the tests and lint passing and the panel loading, and updates `CLAUDE.md` for what it changes:
1. `noImportCycles` and `noReExportAll`, which today's code passes.
2. Moves of whole files.
3. The splits.
4. The pages, the route table and the layouts.
5. The branches moved into the pages.
6. The tests split and their helpers.
7. The layer rules. They come last because until then some files break them on purpose. For example, `shared/openspec/protocol.ts` imports the old `src/changes.ts` until that file is split.

Nothing persisted changes, so rolling back means reverting the commits.
