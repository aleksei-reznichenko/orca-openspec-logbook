# OpenSpec Logbook

An [Orca](https://github.com/stablyai/orca) plugin that shows OpenSpec work in Orca's right sidebar. Its plans live in `openspec/`.

The panel opens on sample changes. The database button in its header switches it to the changes in the `openspec` folder of the worktree focused in Orca. Under its title, tabs show the active changes, the archived ones or the specs, which are a placeholder for now, and a dashboard under them sums up the changes shown. The panel keeps the changes current while it shows. The plugin's worker, `src/worker.ts`, reads that folder. Orca runs a worker in a separate Node.js process with your account's access, so it asks you to approve the plugin first. The approval also lists the plugin's one capability, reading your projects and workspaces, which the worker uses to find the focused worktree. The worker changes no file, and reads no file outside that folder: it follows no link in it.

## Develop

The panel is written in TSX and the worker in TypeScript. Orca transpiles `src/panel.tsx` and `src/worker.ts` when it loads them, so there is no build step and no build folder: edit, save, and the plugin reloads. `pnpm install` installs the tools used while developing, which `package.json` pins: TypeScript, Biome and Changesets. None of them reaches the plugin. `pnpm run types` (`orca plugin types .`, also run by `orca plugin dev watch`) writes the editor typings to `.orca/types/`, which `tsconfig.json` extends, and `pnpm run typecheck` type-checks with the pinned TypeScript. `pnpm run lint` checks formatting and lint rules with Biome, using the recommended preset of `@dvashim/biome-config`, and `pnpm run lint:fix` applies its fixes. `pnpm test` runs the `*.test.ts(x)` files in Node with `orca/testing`, and `pnpm run check` renders the panel once and reports errors with file:line. Import only `orca` and relative files.

```sh
pnpm install
pnpm run validate
orca plugin dev watch .    # loads this folder into Orca and prints its logs and reloads; Ctrl-C unloads it
```

## Release

Versions and `CHANGELOG.md` come from [Changesets](https://changesets.dev): add a changeset with `pnpm changeset` in a pull request whose change belongs in the changelog. On `main`, the Release workflow gathers them into a "Version Packages" pull request, which bumps `package.json` and `orca-plugin.json`; merging it tags `v<version>` and creates a GitHub Release. The CI workflow lints, type-checks, tests and validates each pull request with Orca's Linux build.

Orca names the publisher after where the plugin is installed from: the GitHub or GitLab owner of its repository, or `local` for a folder. See https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md.
