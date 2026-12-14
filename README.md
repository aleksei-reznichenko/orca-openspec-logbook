# orca-openspec-trail

An [Orca](https://github.com/stablyai/orca) plugin that shows OpenSpec work in Orca's right sidebar. Its plans live in `openspec/`.

## Develop

The panel is written in TSX. Orca transpiles `src/panel.tsx` when the panel loads, so there is no build step and no build folder: edit, save, and the panel reloads. `orca plugin types .` (also run by `orca plugin dev watch`) writes the editor typings to `.orca/types/`, which `tsconfig.json` extends; run `npx -p typescript tsc -p .` to type-check (a bare `npx tsc` fetches the outdated `tsc` package instead of TypeScript). `orca plugin test .` runs the `*.test.ts(x)` files in Node with `orca/testing`, and `orca plugin check .` renders the panel once and reports errors with file:line. Import only `orca` and relative files.

```sh
orca plugin validate .
orca plugin dev watch .    # loads this folder into Orca and prints its logs and reloads; Ctrl-C unloads it
```

Orca names the publisher after where the plugin is installed from: the GitHub or GitLab owner of its repository, or `local` for a folder. See https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md.
