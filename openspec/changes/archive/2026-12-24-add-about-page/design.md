# Design

## Context

What shapes the approach, from Orca 1.4.317's typings and docs and from trying things on 2026-12-23 (macOS, Claude Code 2.1.357). Task 1.1's trials were a throwaway plugin, installed from a folder, and this plugin's release 0.4.3, installed from its Git URL:

- **The panel** can read no file and start no program, and nothing in Orca's API tells it the plugin's own version. No component copies text to the clipboard. `Link` opens a URL in the browser, and Orca asks first for a site the plugin hasn't opened before.
- **The worker** runs with the person's access, and Orca's docs neither allow nor forbid starting programs from it. The trial's worker started `claude` and `orca` and reached GitHub with `fetch`. Its `PATH` was the person's, with the folders of common version managers added. Its other variables were few: `HOME`, `USER`, `LOGNAME`, `TMPDIR`, `SSH_AUTH_SOCK`, `GIT_TERMINAL_PROMPT`, `ORCA_USER_DATA_PATH` and `ORCA_APP_RESOURCES_PATH`, without `SHELL` or anything else that the person's shell files set.
- **`orca`** isn't on that `PATH`, and ran as `$ORCA_APP_RESOURCES_PATH/bin/orca`. `orca plugin list --json` takes 0.05 s and gives each plugin's key, version, `isDev` and `source`, whose `kind` is `git` for an install from a Git URL, `marketplace` for a catalog's and `local-path` for a folder's. A development copy has no `source`.
- **An installed copy** runs from `<user data>/plugins/<key>/<hash>/`.
- **`orca plugin update <key>`** moved release 0.4.3 to 0.4.4 in 2.3 s, kept its approval, and then answered that it is up to date. An update that asks for more access fails, by its help, with `approval_required`, exit code 3, and leaves the running version. `--approve <fingerprint>` would accept it. For a development copy it fails with `plugin_not_found`. Orca's docs describe updates without the person only for catalog plugins, every 6 hours.
- **A plugin that updates itself** got its new version, though Orca stopped the worker that had started the command: the command's end was never logged and the panel's request never answered. The panel opened anew on the new version, 0.25 s after the press for a folder's copy. A persisted atom set right before the request was lost, as Orca saves one only "shortly after" it changes. One set earlier was there.
- **`claude plugin`** was tried on a throwaway configuration folder, without a terminal:
  - `list --json` takes 0.7 s. A row has `id`, `version`, `scope`, `enabled` and, for one project's install, `projectPath`. `enabled` is false for that row in any other folder.
  - `install … --marketplace arigalil/orca-openspec-logbook --json` adds the marketplace and installs for the person, also where one project already has the hook.
  - `marketplace update openspec-logbook`, then `update openspec-timing@openspec-logbook --json`, moved 0.4.3 to 0.4.4. Without the first, `update` calls an old copy the latest (see the archived change `package-timing-hook`).
  - A failure exits with 1 and a JSON line with `message`.
- **Releases** give the plugin and the hook one version, tagged `v<version>`. `https://api.github.com/repos/arigalil/orca-openspec-logbook/releases/latest` answers without a login, 60 times an hour for an IP address, and leaves out drafts and pre-releases.

## Goals / Non-Goals

**Goals:**
- Opening the page and the daily check change nothing on the machine.
- What the panel shows doesn't wait for a program or the network: it draws what it knows and corrects it.
- The code that starts programs is in one folder, takes no text from the panel, and can be tested without starting any.

**Non-Goals:**
- No removing the hook, turning it on or off, or changing Claude Code's or Orca's automatic updates.
- No release notes on the page: the repository's link leads to them.
- No installs on another machine. For a remote worktree the page shows this machine's hook.
- No detection of a hook copied by hand into a project's settings, which keeps the installed one quiet there.

## Decisions

### The worker runs the commands

The person chose this over a terminal in Orca. The result shows on the page, no worktree has to be open, and no new capability is needed. `terminal.create` needs `terminal:send`, and an update that adds a capability isn't installed until the person approves it.

Since Orca doesn't ask again, the README and the release note must say what changed (see the proposal), and the page shows each command before it runs.

*Alternatives:* a terminal (above); only showing the commands (the panel can't copy them, so people would retype them).

### Two requests, with fixed commands

| Request | Input | Answer |
|---|---|---|
| `openspec.versions` | none | where the plugin's copy comes from, the hook's state, the latest release or that the check failed |
| `openspec.install` | `'plugin'` or `'hook'` | done, needs approval, or failed with the command's reason |

The panel names only which of the two to install. The worker looks up the state again and builds the arguments itself, so no text from the panel, or from GitHub, reaches a command. Programs start with `execFile` and an argument list, not through a shell. The release's tag has to be a plain `v1.2.3`, or the check counts as failed.

`openspec.mode` also answers with the plugin's own version, which the worker reads from `orca-plugin.json` once. The panel asks for it as it opens, so it knows at once that it was updated.

`openspec.install` gets Orca's longest timeout, 120 s, and its program is stopped before that. A panel that closes meanwhile doesn't stop it. The worker runs one install at a time and refuses a second.

*Alternative:* one request for everything (opening the panel would start two programs each time).

### Finding `claude` and `orca`

- **`claude`:** the first `claude` along the worker's `PATH`, `claude.exe` on Windows.
- **`orca`:** in the app's own resources, `$ORCA_APP_RESOURCES_PATH/bin/orca`, else along the same `PATH`.

Both are looked up each time they are needed, so one installed meanwhile is found. `claude` runs in the focused worktree's folder when that is on this machine, so a hook installed for that project counts, and otherwise in the home folder.

*Alternative:* asking a login shell for its environment, as this design did before the trial (Orca already gives the worker the person's `PATH`, and a shell would run the person's startup files; it would only add `CLAUDE_CONFIG_DIR`, see Risks).

### What counts as the hook and as the plugin

- **The hook:** the row `openspec-timing@openspec-logbook` that is enabled, else the one with scope `user`, which is then turned off, else none. An update passes that row's scope. Copies loaded with `--plugin-dir` have another id and don't count.
- **The plugin:** the row whose key is the folder the worker runs in: Orca keeps an installed copy at `plugins/<key>/<hash>/`. `isDev`, or a worker outside such a folder, is a development copy. A `source.kind` of `marketplace` is a catalog's. A `git` one gets the button and the warning, and no other does.

*Alternative:* reading Claude Code's `installed_plugins.json` and Orca's `plugins.lock.json` (faster, but neither format is documented).

### The check and the warning

The panel keeps the last answer and when it asked, persisted (`persist: 'plugin'`), so the warning is there from its first draw. `setup`'s heartbeat asks when the panel is visible and the last check is a day old. A failed check counts as that day's too, so the plugin asks at most once a day by itself. Opening the page and Refresh there ask at once. So does a focus on another worktree while the page shows: the hook may be installed for one project alone, and the command on the page must be the one that a press runs. For the same reason the buttons wait while a check runs.

The warning isn't kept but worked out: the plugin's own version from `openspec.mode`, and the hook's from the last answer, each against the latest release. So right after the plugin updates itself, the hook shows as outdated without another check.

The request goes to GitHub's API with the plain client name `openspec-logbook`, which GitHub requires, and no version.

*Alternatives:* checking only when the page opens (nobody would see the warning; the person chose the daily check); the repository's `orca-plugin.json` on `main` (ahead of its tag for a moment); comparing the hook with the panel's version alone (never notices that the plugin is old).

### The update that replaces its own worker

`orca plugin update` asks the running app to do the work, so the update finishes even as Orca stops the worker and the command. The panel gets no answer then, and what it saves at the press may be lost.

So the panel notes the running version in a persisted atom as the About page opens, and clears the note as the page closes. As the panel opens and learns its version from `openspec.mode`, a note of another version means that the plugin was updated under the open page: the panel opens the page again. A note of the same version is from a panel that was hidden, and is cleared.

*Alternative:* a note at the press, with a time after which it no longer counts (lost in the trial).

`--approve` appears nowhere in the code. Exit code 3 becomes the line that points to Settings → Plugins.

### Where the code goes

```text
src/app/header.tsx, navigation.ts, routes.ts, layouts.tsx, setup.ts   the button, the route, the heartbeat
src/pages/about/                 the page: page.tsx, index.ts
src/entities/release/            the versions, their state, what is outdated, the two requests
src/shared/openspec/protocol.ts  the two requests' types
src/installer/                   the worker's side: finding and running programs, asking GitHub
```

- The About route comes after the gallery's and before a change's page. It isn't persisted, like the gallery's: Orca unloads a hidden panel, which then opens on what was under it. The developer tools are drawn on this page alone, as the person asked, so the gallery has no switch of its own: the (i) button leads from it to this page, and from there to what was under both. The data switch leaves the page open, as its fill shows the choice.
- `bareLayout()` takes a title and a body key, and draws both the gallery and this page. The title is `badgedTitle()` with "About" alone. The page's body has two parts of the same shape, the plugin's and the hook's: a name with its version in a badge, a sentence, the state, and what can be done about it.
- The name, the sentence and the URL are constants in `entities/release`, compared with `orca-plugin.json` by a test, so the page draws before the worker answers.
- `src/installer/` is outside the layers, next to `openspec-reader/`, and needs an entry in `biome.layers.json`. Its functions take the program runner, `fetch` and the environment as arguments, so tests start no program and use no network.

### The page follows Orca's guide to panels

The person asked for this. From `docs/reference/plugin-declarative-ui.md` and `plugin-authoring.md` in Orca's repository:

- **Headings:** each part starts with a `Heading`, so the page's outline can be read by a screen reader and shows in the summary of `orca plugin check`. It is of the second level, as Orca draws the third in capitals.
- **Commands:** a `CodeView` with `wrap` shows each command whole, where a `Code` block cuts it off at the panel's edge.
- **Callouts:** "Use a `Callout` for anything the person has to read or act on". An available update, a hook that isn't installed, a failure, an update that waits for a review, `/reload-plugins` and a failed check are callouts, the first two with their command and button inside. What needs nothing from the person, such as "Up to date.", stays a muted line.
- **Nothing moves the link:** Orca opens a link only when it has stood still for half a second before the press. So what comes and goes is drawn under it.
- **Tooltips:** both buttons can read "Update to 0.5.1", so their tooltips name the plugin or the hook.
- **Check scenarios:** `src/panel.check.ts` names the page's states, so `orca plugin check` draws each of them, and `orca plugin shot . --scenario <name>` takes its picture. They answer the requests themselves and start no program.

*Alternatives:* a `Card` for each part (a second border around the callouts, in a narrow panel); `KeyValue` rows for the versions (the person asked for the version beside the name).

## Risks / Trade-offs

- [The plugin's access grows without Orca asking again] → No program that changes anything starts without a press. The command shows first. The README's Permissions and the changeset say it plainly.
- [A person who sets `CLAUDE_CONFIG_DIR` in their shell files keeps Claude Code's plugins elsewhere, and the worker doesn't see that variable] → The page then shows and changes the hook of the default folder, `~/.claude`. The README names the commands to run in a terminal instead.
- [The output of `claude` or `orca` changes] → A row or an answer the worker can't read counts as unknown: the page says so, with no button and no warning.
- [The person updates the hook elsewhere] → The warning can stay for up to a day. Opening the page checks again and clears it.
- [Orca 1.4.317 draws a button of the warning tone as a plain one, though its docs say it tints it, and neither the tests nor `orca plugin check` see that] → A `Box` around the button has a frame in the warning tone. While the page shows, the fill is the `Box`'s too, as the button's own would cover the frame. The button keeps the tone for the release that draws it.
- [Colour alone marks the warning] → The tooltip and the accessible name say it in words.
- [An update started by a press unpins someone who installed a chosen `#v<version>`] → The button names the version it moves to. The README says that an update leaves the pin.
- [Many people behind one IP address reach GitHub's limit] → The check fails quietly, and the last known release stays.
- [Windows and Linux were not tried] → What can't be found shows as not found, with the command to run by hand.

## Migration Plan

1. The release that brings this page reaches people as before: by hand for a Git install. From then on the panel tells them.
2. It adds no capability, so it needs no new approval.
3. To roll back, revert it. The persisted atoms it leaves are ignored.
