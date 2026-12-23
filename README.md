# OpenSpec Logbook

[![CI](https://github.com/arigalil/orca-openspec-logbook/actions/workflows/ci.yml/badge.svg)](https://github.com/arigalil/orca-openspec-logbook/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/arigalil/orca-openspec-logbook)](https://github.com/arigalil/orca-openspec-logbook/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

An [Orca](https://github.com/stablyai/orca) plugin that follows [OpenSpec](https://github.com/Fission-AI/OpenSpec) work in Orca's right sidebar. It shows the changes of the worktree you have focused, from proposal to archive: their artifacts, their tasks and how far along they are, and how much agent time and cost each one took.

<img src="images/panel.png" alt="Three views of the OpenSpec Logbook panel on its sample changes, with numbered callouts. The Todo list: the dashboard, each change's progress, busy time and cost, the switch between tasks, time spent and artifacts, and tasks grouped as in tasks.md with their costs. A change's page: its title, its dashboard and progress, and its Spent tree of time per phase, artifact and task. The Archived list: the busy time and cost of the archive, month dividers, each archived change's progress, and the Spent tree as shares by model and effort." width="1157">

## Features

- **Active, Archived and Specs tabs.** Each tab has a dashboard that sums up the changes it shows. Press the selected Active tab to step through all changes, the ones with tasks left to do and the done ones. The Specs tab is a placeholder for now.
- **Change rows.** Each change shows its progress bar, its tasks grouped as in its `tasks.md`, and its artifacts: proposal, specs, design and tasks.
- **A page per change**, active or archived, with its creation day, how many of its artifacts are done and, once it's archived, how many days it stayed open.
- **The archive by day**, newest first, with month dividers that add up time and cost.
- **Time and cost** for each change, phase, artifact and task, read from the change's `timing.jsonl` log (see [Time and cost](#time-and-cost)). A change without a log shows a rough span in days since it was created.
- **Always current.** While the panel shows, it re-reads the changes every few seconds and redraws only when something changed. It follows the worktree you focus in Orca.
- **Remembers your view per worktree:** the tab, the open page, and the groups and details you opened.

## Install

You need Orca 1.4.248 or later and a worktree with an `openspec/` folder, as the OpenSpec CLI 2.x writes it.

In Orca, open **Settings → Plugins → Add plugin → From a Git URL…** and paste this URL:

```text
https://github.com/arigalil/orca-openspec-logbook
```

Add `#v<version>` to the URL to pin a [release](https://github.com/arigalil/orca-openspec-logbook/releases). From a terminal, `orca plugin install arigalil/orca-openspec-logbook` does the same. Orca then shows what the plugin can access (see [Permissions](#permissions)). It runs only once you approve it.

Open the panel from its icon (layers) in the right sidebar's activity bar.

## Time and cost

The busy times and costs come from `openspec/changes/<name>/timing.jsonl`, a log that Claude Code hooks write as an agent works on a change. The log records the phases (explore, propose, apply, verify, archive), the artifacts written and the tasks ticked, with each step's working time and tokens. The panel prices the tokens at the API's list prices for the models in [`rates.ts`](src/shared/openspec/rates.ts). That is an estimate, not a bill.

The hooks are a Claude Code plugin of their own, `openspec-timing`, which this repository also holds. Orca doesn't install it. To log your own projects, send this in a Claude Code chat (2.1.335 or later, with `node` on your `PATH`):

```text
/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook
```

Then run `/reload-plugins`, or start a new session. The plugin logs every project that has an `openspec/changes/` folder and writes nothing in the others. Commit each change's `timing.jsonl` along with the change. Archiving moves the log with it and ends it, so one prompt can archive a change and commit it. The plugin keeps its own files in `openspec/.local/timing/`, which Git ignores.

Each chat's time and cost go to its own change: the one it last named in an OpenSpec command, created or edited. When it goes on to another change, the time up to there stays with the first. So several chats can work in one folder at once, and a chat that works on no change isn't logged. What a chat explores before it has a change waits, for up to 30 days, for the change that it goes on to. A chat that you start with `/clear` takes over nothing: neither the change nor the time that was still waiting for one.

Claude Code doesn't update the plugin by itself, unless you turn on auto-update for the `openspec-logbook` marketplace in `/plugin`. To update it from a terminal, refresh the marketplace first, then start a new session:

```sh
claude plugin marketplace update openspec-logbook
claude plugin update openspec-timing@openspec-logbook
```

If you copied the hooks into a project by hand before there was a plugin, your copy goes on logging there and the plugin stays out of its way. To switch, remove the entries that run `openspec-timing.mjs` from the project's `.claude/settings.json`, then delete `openspec-timing.mjs` and `openspec-transcript.mjs` from its `.claude/hooks/`. The logs stay.

Without the hooks, the panel shows everything but times and costs.

## Permissions

The plugin's worker ([`src/worker.ts`](src/worker.ts)) runs as a `trusted-worker`: Orca runs it in a separate Node.js process with your account's access, so it asks you to approve the plugin first. The plugin asks for one capability, `workspace:read`, which the worker uses to find the worktree you have focused.

- The worker reads only that worktree's `openspec/` folder, and follows no links in it.
- It writes no files, makes no network requests and collects no data.
- Changes in remote worktrees can't be read yet.

## Develop

The panel is written in TSX and the worker in TypeScript. Orca transpiles them when it loads them, so there's no build step: edit, save, and the plugin reloads. `pnpm install` installs only the development tools pinned in `package.json` (TypeScript, Biome and Changesets). None of them ships with the plugin.

```sh
pnpm install
pnpm run types        # Orca's typings into .orca/types/ (run first)
pnpm run dev          # load into Orca and reload on save, with sample changes and a component gallery
pnpm run typecheck    # tsc
pnpm run lint         # Biome (lint:fix applies its fixes)
pnpm test             # *.test.ts(x) with orca/testing
pnpm run check        # render the panel once and report errors
pnpm run validate     # Orca's manifest checks
```

The first load asks you to approve the plugin, as an install does. Orca installs a development folder as `local.openspec-logbook`. Use `orca plugin logs local.openspec-logbook` for the worker's logs and `orca plugin shot local.openspec-logbook` for a PNG of the panel.

[`CLAUDE.md`](CLAUDE.md) describes the architecture, the tests and Orca's limits. The plugin is planned spec-first with OpenSpec: the current behavior is in [`openspec/specs/`](openspec/specs), and each change's proposal, design and tasks are in [`openspec/changes/archive/`](openspec/changes/archive).

## Release

Versions and [`CHANGELOG.md`](CHANGELOG.md) come from [Changesets](https://changesets.dev). In a pull request whose change belongs in the changelog, add a changeset with `pnpm changeset`. On `main`, the Release workflow gathers the changesets into a "Version Packages" pull request, which bumps `package.json`, `orca-plugin.json` and the Claude Code plugin's `plugin.json`. Merging it tags `v<version>` and creates a GitHub Release. CI lints, type-checks, tests and validates each pull request with Orca's Linux build.

Orca names the publisher after where the plugin is installed from: the repository owner for a Git URL, or `local` for a folder. See [Writing an Orca plugin](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md).

## License

[MIT](LICENSE)
