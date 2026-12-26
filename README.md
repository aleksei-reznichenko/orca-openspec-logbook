# OpenSpec Logbook

[![CI](https://github.com/arigalil/orca-openspec-logbook/actions/workflows/ci.yml/badge.svg)](https://github.com/arigalil/orca-openspec-logbook/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/arigalil/orca-openspec-logbook)](https://github.com/arigalil/orca-openspec-logbook/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

An [Orca](https://github.com/stablyai/orca) plugin that follows [OpenSpec](https://github.com/Fission-AI/OpenSpec) work in Orca's right sidebar. It shows the changes of the worktree you have focused, from proposal to archive: their artifacts, their tasks and how far along they are, and how much agent time and cost each one took.

<img src="images/panel.png" alt="Four views of the OpenSpec Logbook panel on its sample changes, with numbered callouts. The Todo list: the dashboard, with what is left in yellow and the button that hides the tasks, and a row for each change with its cost, its tasks done and the button that opens its page; two rows are expanded to the change's goal and the day it was created, and a yellow circle after a change's name means that a session is working on it. The Archived list with the tasks hidden: the busy time of the archive, a month divider, and rows that end with a muted count of tasks and the change's busy time with a bar, green for a finished change and yellow for any other; two are expanded to the change's goal and how many days it stayed open. A change's page on its tasks: its title with its goal and a few facts under it, its dashboard and progress, the switch between tasks, time spent and artifacts, the tasks grouped as in tasks.md with their costs, and at the bottom the Sessions footer: three open sessions, one that needs you, one working and one idle, with the changes that the working one worked on, and an earlier one. The same page on its time spent: a tree of the time per phase, artifact and task, then the models, the tokens and the wall time of the whole change, and the footer collapsed to its heading, with a circle for each open session." width="1157">

## Features

- **Active, Archived and Specs tabs.** Each tab has a dashboard that sums up the changes it shows. Press the selected Active tab to step through all changes, the ones with tasks left to do and the done ones. The Specs tab is a placeholder for now.
- **Change rows.** Each change takes one row, with how many of its tasks are done and a small progress bar (yellow while tasks are left). Expand a row to read what the change is for and when it was created, or press the button at its end to open the change's page. To compare what the changes took instead, press the (i) button after **Tasks**, "Hide tasks": each row then has a bar for its time or cost. On the Active tab, a circle after a change's name means that an open session is on it: the same circle as in the Sessions footer, for the change that the session logged on last. It comes from the logs that the [timing hook](#time-and-cost) writes, so a change without one may still have a session at work, such as one of another agent.
- **A page per change**, active or archived: its goal, its progress, its tasks grouped as in its `tasks.md`, the time and cost of each phase, and its artifacts. Under its name stand its creation day, how many of its artifacts are done and, once it's archived, how many days it stayed open.
- **Each change's proposal**, to review it without leaving the panel: press **Artifacts** on the change's page. Its sections fold, each capability has a row that says whether it is new or modified, and breaking changes stand out. It follows the agent's edits, and a button opens the file in an editor tab of Orca.
- **Each change's design**, next to its proposal: press **Design** under **Artifacts**. Its decisions show as a list of titles, so you see what was decided at a glance, and each one opens to its reasons and the alternatives it turned down. The specs don't show yet.
- **A goal for each change**: one sentence that says what the change does, under its name on its page and in its expanded row in the lists. The panel reads it from `goal` in the change's `.openspec.yaml`. The Claude Code plugin has Claude write it, and other agents can too (see [Goals](#goals)).
- **Your workspace's note** under its name, above the tabs: the first paragraph of the Notes field in the workspace's details in Orca, as you wrote it. Edit it there, and the panel follows within seconds. It shows at most 300 characters.
- **The archive by day**, newest first, with month dividers that add up time and cost.
- **Time and cost** for each change, phase, artifact and task, read from the change's `timing.jsonl` log (see [Time and cost](#time-and-cost)). The (i) button after **Spent** steps the rows through times, costs and neither. With the tasks hidden, a full bar is the longest time or the highest cost of all active changes, or of the archived ones, and it is green for a finished change and yellow for any other. "Show tasks" brings the counts back. A change without a log shows a rough span in days since it was created.
- **A Sessions footer** under the lists and a change's page: the sessions with coding agents in the worktree you focused, which of them need you, are working or are idle, and the changes each one worked on, with their progress. The footer collapses to one line, with a circle for each open session that shows how it is doing: it is yellow while the session works, yellow and pulsing while it needs you, and gray while it is idle. A button on each session shows it in Orca, and one on each change opens its page. Closed sessions that worked on a change are listed under "Earlier". The footer needs no hooks to list your open sessions, but it takes a session's changes from the logs that the [timing hook](#time-and-cost) writes.
- **Always current.** While the panel shows, it re-reads the changes every few seconds and redraws only when something changed. It follows the worktree you focus in Orca.
- **Remembers your view per worktree:** the tab, the open page, the rows you expanded, and what you opened on each change's page.
- **An About page**, behind the (i) button: which versions of the plugin and of its [timing hook](#time-and-cost) you have, and buttons that install and update them. The (i) button gets a yellow frame when a newer release is out.

## Install

You need Orca 1.4.260 or later and a worktree with an `openspec/` folder, as the OpenSpec CLI 2.x writes it.

In Orca, open **Settings → Plugins → Add plugin → From a Git URL…** and paste this URL:

```text
https://github.com/arigalil/orca-openspec-logbook
```

Add `#v<version>` to the URL to pin a [release](https://github.com/arigalil/orca-openspec-logbook/releases). From a terminal, `orca plugin install arigalil/orca-openspec-logbook` does the same (on Linux, Orca's command is `orca-ide`). Orca then shows what the plugin can access (see [Permissions](#permissions)). It runs only once you approve it.

Open the panel from its icon (layers) in the right sidebar's activity bar.

To update, press the (i) button at the top of the panel, then the plugin's **Update** button. From a terminal, `orca plugin update arigalil.openspec-logbook` does the same. An update moves you to the latest release, also when you pinned one in the URL. If the new version asks for more access, Orca keeps the one you have until you review the update in **Settings → Plugins**.

## Time and cost

The busy times and costs come from `openspec/changes/<name>/timing.jsonl`, a log that Claude Code hooks write as an agent works on a change. The log records the phases (explore, propose, apply, verify, archive), the artifacts written and the tasks ticked, with each step's working time and tokens. The panel prices the tokens at the API's list prices for the models in [`rates.ts`](src/shared/openspec/rates.ts). That is an estimate, not a bill.

The hooks are a Claude Code plugin of their own, `openspec-timing`, which this repository also holds. Orca doesn't install it along with the panel. They need Claude Code 2.1.335 or later and `node` on your `PATH`. To log your own projects, press the (i) button at the top of the panel, then **Install**, or send this in a Claude Code chat:

```text
/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook
```

Then run `/reload-plugins`, or start a new session. The plugin logs every project that has an `openspec/changes/` folder and writes nothing in the others. Commit each change's `timing.jsonl` along with the change. Archiving moves the log with it and ends it, so one prompt can archive a change and commit it. The plugin keeps its own files in `openspec/.local/timing/`, which Git ignores.

Each chat's time and cost go to its own change: the one it last named in an OpenSpec command, created or edited. When it goes on to another change, the time up to there stays with the first. So several chats can work in one folder at once, and a chat that works on no change isn't logged. What a chat explores before it has a change waits, for up to 30 days, for the change that it goes on to. A chat that you start with `/clear` takes over nothing: neither the change nor the time that was still waiting for one.

Claude Code doesn't update the plugin by itself, unless you turn on auto-update for the `openspec-logbook` marketplace in `/plugin`. The panel's About page tells you when it is outdated and has a button that updates it. To update it from a terminal instead, refresh the marketplace first, then start a new session:

```sh
claude plugin marketplace update openspec-logbook
claude plugin update openspec-timing@openspec-logbook
```

If you copied the hooks into a project by hand before there was a plugin, your copy goes on logging there and the plugin stays out of its way. To switch, remove the entries that run `openspec-timing.mjs` from the project's `.claude/settings.json`, then delete `openspec-timing.mjs` and `openspec-transcript.mjs` from its `.claude/hooks/`. The logs stay.

The About page looks for the hooks in Claude Code's default folder, `~/.claude`. If you set `CLAUDE_CONFIG_DIR` in your shell, use the commands above in place of its buttons.

Without the hooks, the panel shows everything but times, costs and which changes a session worked on.

## Goals

The same Claude Code plugin asks Claude for a change's goal. When Claude runs `openspec instructions proposal`, as OpenSpec's skills do before they write a proposal, the plugin tells it to set `goal` in the change's `.openspec.yaml` as well. That is the only thing it tells Claude, and it edits no change itself.

For another agent, or for Claude without the plugin, add this rule to the project's `openspec/config.yaml`. OpenSpec then gives it to every agent that asks how to write a proposal:

```yaml
rules:
  proposal:
    - >-
      When you write this proposal, also set `goal` in the change's `.openspec.yaml`:
      one sentence of at most 80 characters, in double quotes, that says what the
      change does, not the problem it solves. Leave a goal that still fits as it is, and
      update it when the proposal's scope changes.
```

You can also write a goal yourself, in that file or as you make the change: `openspec new change <name> --goal "<goal>"`. In the file, put it in quotes: without them, a colon in it is an error for OpenSpec, and a `#` after a space cuts it off. The panel shows at most 300 characters of a goal.

## Permissions

The plugin's worker ([`src/worker.ts`](src/worker.ts)) runs as a `trusted-worker`: Orca runs it in a separate Node.js process with your account's access, so it asks you to approve the plugin first. The plugin asks for four capabilities:

- `workspace:read`, to find the worktree you have focused.
- `workspace:write`, to show a session in Orca when you press its button in the Sessions footer, and to open a change's `proposal.md` or `design.md` in an editor tab when you press the button for it. Orca has no narrower capability for either: this one would also let a plugin rename workspaces, hide projects and run Orca's own actions, none of which this one does.
- `agent:read`, to list the sessions open in that worktree for the Sessions footer, and to hear when one starts working, needs you or is done.
- `history:read`, to list that worktree's closed sessions there too.

What it does with them, and with your account's access:

- Of a session, it reads what Orca lists: its title, agent, status, id and times. A title can be the start of the session's first message. It never reads a session's messages, and it writes nothing about your sessions to a file or a log.
- In your projects, the worker reads only that worktree's `openspec/` folder, and follows no links in it. It writes no files itself.
- To show the note of the workspace you have focused, the worker runs `orca worktree show --worktree <id> --json`, which changes nothing, every few seconds while the panel shows its tabs over your changes. Orca gives plugins a workspace's Notes field in no other way. The worker takes the note's first paragraph from the answer and passes over the rest, and it writes no note to a file or a log.
- Once a day while the panel shows, and each time the About page needs it, the worker looks up versions. It runs `claude plugin list --json` and `orca plugin list --json`, which change nothing, and sends GitHub one request for this repository's latest release. The request names neither you, nor your projects, nor the version you have.
- It installs or updates something only when you press a button on the About page, which shows the exact command first: `claude plugin install`, `claude plugin marketplace update` and `claude plugin update` for the hooks, and `orca plugin update` for the panel. It never approves more access for itself.
- It collects no data.
- Changes in remote worktrees can't be read yet.

## Develop

The panel is written in TSX and the worker in TypeScript. Orca transpiles them when it loads them, so there's no build step: edit, save, and the plugin reloads. `pnpm install` installs only the development tools pinned in `package.json` (TypeScript, Biome and Changesets). None of them ships with the plugin.

```sh
pnpm install
pnpm run types        # Orca's typings into .orca/types/ (run first)
pnpm run dev          # load into Orca and reload on save; the About page then switches to sample changes and a component gallery
pnpm run typecheck    # tsc
pnpm run lint         # Biome (lint:fix applies its fixes)
pnpm test             # *.test.ts(x) with orca/testing
pnpm run check        # render the panel in the states of src/panel.check.ts and report errors
pnpm run validate     # Orca's manifest checks
```

The first load asks you to approve the plugin, as an install does. Orca installs a development folder as `local.openspec-logbook`. Use `orca plugin logs local.openspec-logbook` for the worker's logs and `orca plugin shot local.openspec-logbook` for a PNG of the panel.

[`CLAUDE.md`](CLAUDE.md) describes the architecture, the tests and Orca's limits. The plugin is planned spec-first with OpenSpec: the current behavior is in [`openspec/specs/`](openspec/specs), and each change's proposal, design and tasks are in [`openspec/changes/archive/`](openspec/changes/archive).

## Release

Versions and [`CHANGELOG.md`](CHANGELOG.md) come from [Changesets](https://changesets.dev). In a pull request whose change belongs in the changelog, add a changeset with `pnpm changeset`. On `main`, the Release workflow gathers the changesets into a "Version Packages" pull request, which bumps `package.json`, `orca-plugin.json` and the Claude Code plugin's `plugin.json`. Merging it tags `v<version>` and creates a GitHub Release. CI lints, type-checks, tests and validates each pull request with Orca's Linux build.

Orca names the publisher after where the plugin is installed from: the repository owner for a Git URL, or `local` for a folder. See [Writing an Orca plugin](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md).

## License

[MIT](LICENSE)
