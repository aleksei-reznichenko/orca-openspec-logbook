# Tasks

## 1. Scaffold the plugin at the repository root

- [x] 1.1 Scaffold Orca's `components` template into a new temporary folder outside the repository with `orca plugin create <tmp> --template components --id openspec-tracker --name "OpenSpec" --json`. Verify that the command reports `"ok": true` and lists `orca-plugin.json`, `src/panel.tsx`, `src/panel.test.tsx` and `tsconfig.json`.
- [x] 1.2 Move `orca-plugin.json`, `src/`, `tsconfig.json`, `.gitignore` and `.gitattributes` into the repository root. Add the template README's development notes to the existing `README.md` instead of replacing it, then delete the temporary folder. Verify that `git status` shows only these additions and the `README.md` edit, and that `openspec/` and `CLAUDE.md` are untouched.
- [x] 1.3 Set the manifest as design decision 3 describes:
  - plugin `openspec-tracker` named "OpenSpec", version `0.1.0`, with a one-line description;
  - `engines.orca` `>=1.4.248` and no capabilities;
  - one panel `openspec` titled "OpenSpec", with icon `layers`, entry `src/panel.tsx` and `ui: "components"`.

  Verify that `orca plugin validate . --json` exits 0 and that `orca plugin inspect . --json` shows one panel and no capabilities.
- [x] 1.4 Generate the typings with `orca plugin types .`. Verify that `npx -p typescript tsc -p .` exits 0 and that `.orca/` stays out of `git status`.
- [x] 1.5 In `CLAUDE.md`, replace the note saying there is no application code with the plugin's commands:
  - `orca plugin types .`
  - `npx -p typescript tsc -p .`
  - `orca plugin test .`
  - `orca plugin check .`
  - `orca plugin validate .`
  - `orca plugin dev watch . --check --shot .orca/shots`

  Verify that every listed command except `dev watch` runs as written.

## 2. Load the plugin and pin the header

- [x] 2.1 Load the plugin for development with `orca plugin dev watch . --check --shot .orca/shots --json` in a background terminal. When it stops with `approval_required`, show the person what the approval would grant, and re-run with `--approve <fingerprint>` only after they agree. Verify that the approval lists no capabilities and that the watch prints `reloaded` with no `check` issues.
- [x] 2.2 Replace the template's counter panel and its test with the layout from design decision 5:
  - a root `Box direction="column" height="100%"`;
  - a header row holding the title, as `Text size="xs" weight="semibold"` reading "OpenSpec";
  - a `Separator`;
  - a body `Box grow scroll="y"` filled with temporary lines taller than the panel.

  Add a test that fails if the title moves inside the scrolling body. Verify that `orca plugin test . --json` passes.
- [x] 2.3 Check the pinned header in Orca. Verify that a panel shot (`orca plugin shot local.openspec-tracker --panel openspec --json`; panel shots take no `--height`) shows the header above a body that overflows the panel and is clipped at its own bottom edge, and that scrolling the panel in Orca keeps the header in place. If the header scrolls away, stop and re-plan the panel as an `html` panel (design decision 5) before starting group 3.

## 3. Header

- [x] 3.1 Add `IconButton icon="refresh" size="xs" label="Refresh"` inside a fixed 24x24 `Box` at the end of the header row. Extend the panel test to find a button labeled "Refresh" in the same row as the title. Verify that `orca plugin test . --json` passes with no errors and no warnings (warnings would mean props or components Orca drops).
- [x] 3.2 Compare the header with the Agents panel at the same sidebar width, in light and dark themes, using `orca plugin shot . --window` or the person's side-by-side look. Verify that the title text and the Refresh button are the same size as the Agents panel's (12px semibold, 24px).

## 4. Refresh

- [x] 4.1 Create `src/refresh.ts` as design decision 6 describes, exporting the `refreshing` atom and `refresh(load)`. Add `src/refresh.test.ts` with a loader the test settles by hand, covering three cases:
  - `refreshing` is true while the load is pending;
  - it returns to false after the load settles, including when the load rejects;
  - a second `refresh` call during a pending load doesn't call the loader again.

  Verify that `orca plugin test . --json` passes.
- [x] 4.2 Wire the header slot so that pressing Refresh calls `refresh` with a loader that resolves at once, and the slot shows `Spinner label="Refreshing" labelHidden` instead of the button while `refreshing` is true. Extend the panel test to cover two cases:
  - pressing Refresh reports no errors;
  - setting `refreshing` shows the spinner in place of the button.

  Verify that `orca plugin test . --json` passes.
- [x] 4.3 Note in `CLAUDE.md` that `src/refresh.ts` is where loading plugs in: the data change replaces the instant loader with a request to the plugin's worker. Verify that the note names the file and its `refresh(load)` entry point.

## 5. Empty state

- [x] 5.1 Replace the temporary lines in the body with `EmptyState title="Nothing to show yet" description="OpenSpec changes will show up here."`. Extend the panel test to find the empty state on first mount and again after pressing Refresh. Verify that `orca plugin test . --json` and `orca plugin check . --json` pass.

## 6. Integration check

- [x] 6.1 Run the full set of checks:
  - `npx -p typescript tsc -p .`
  - `orca plugin validate . --json`
  - `orca plugin test . --json`
  - `orca plugin check . --json`
  - `openspec validate add-openspec-panel --strict`

  Verify that every command exits 0.
- [x] 6.2 Walk the scenarios in `specs/sidebar-panel/spec.md` with the person in Orca:
  - the OpenSpec tab opens the panel, and its tooltip reads "OpenSpec";
  - the header, Refresh button and empty state look right in light and dark themes;
  - `orca plugin inspect . --json` lists no capabilities.

  Verify that every scenario has either been observed or is covered by a passing test.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once the person has reviewed the panel.
