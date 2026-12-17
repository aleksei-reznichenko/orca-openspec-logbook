# Design

## Context

See `proposal.md` for the motivation. The pieces this change builds on:
- `src/panel.tsx` reads the worktree's active changes through one worker request, `openspec.changes`. Each read is numbered, and only the newest one's answer lands. A one-second heartbeat in `setup` repeats the read.
- `src/change-list.tsx` draws the rows and their details. It keys every element, and every choice the person makes, by the change's folder name.
- `src/change-page.tsx` draws a change's page from the same state. The panel finds the change by its name.

What Orca 1.4.312 allows, read from its own code and tried with this list:
- **A panel's render** is refused past 5,000 nodes or 512 KiB, and Orca keeps showing the last one that passed. A closed row is about 12 nodes and an expanded change about 140, so expanding 40 changes like this repository's archived ones is already refused.
- **A worker's answer** is refused whole past 1 MiB or past 10,000 objects, where every task, group, artifact and list counts as one. The error reads "answered with more than 1 MiB" in both cases. This settles the open question of the previous design (`show-actual-changes`).
- **A `Link`** holds plain text only, and Orca draws it as a button. A truncating `Text` around it cuts it off in the middle of a letter, with no ellipsis.

What an archive looks like:
- The CLI names an archived folder `YYYY-MM-DD-<name>`. It adds no second date to a name that already starts with one, so an active and an archived change can be in folders of the same name.
- File times say nothing about age. A new worktree stamps every file with its checkout time: here, all six archived changes are within 8 ms of each other.
- This repository's six archived changes make an answer of 193 objects and 28 KB, so 100 like them make 3,200 objects and 480 KB. With 80 tasks each, 100 changes would pass 10,000 objects.
- Reading 150 archived changes takes about 15 ms.

## Goals / Non-Goals

**Goals:**
- An archived change is drawn by the code that draws an active one, in the list and on its page.
- Whatever the size or state of the archive, the active changes show and stay current as they do now.
- No archive, however long, makes Orca refuse the list as it opens.

**Non-Goals:**
- Guarding against the person expanding too many changes by hand (see Risks).
- An active change's open page following the change into the archive: it still says "No longer active".
- Making the active changes' own request respect Orca's answer limit: it stays as it is.

## Decisions

### Archived changes are a list of their own, beside the active ones

`changeList` takes an optional `archived`, left out while the Archive button is off:

```ts
archived?: {
  changes: readonly Change[]
  older: number     // how many more the archive holds
  note?: OrcaNode   // shown above the archived rows: the first read's spinner, or a warning
}
```

Everything that picks a change keeps looking at the active `changes` alone: the first incomplete change, the changes button's steps, the details shown at first. The same functions draw both kinds of row and their details. `Change` gains `archived?: true`, the field the CLI's JSON has.

The date alone tells archived rows apart. The request was for rows like the active ones, so no heading or divider comes between the two.

Alternatives considered:
- **One merged list, with a flag on each change:** every place that picks a change would have to filter it. Missing one would open an archived change as the work to do next.
- **A second `changeList` below the first:** it would bring its own empty state, "Opened" line and first incomplete change.

### A change's key is its folder's path under `openspec/changes`

`changeKey(change)` in `src/changes.ts` gives `archive/<name>` for an archived change and `<name>` for an active one. A folder name can't hold a slash, so the two never meet. The key replaces the name in three places:
- the elements' keys;
- the remembered choices: changes' details, groups, and tasks' details;
- the `openChange` atom, so the panel knows which list to look in, and which warning to show once the change is gone.

Prefixing only the elements' keys was rejected: the choices would still be shared, so showing the archived change's details would show the active one's too.

### The date is split off where it is drawn

`name` stays the whole folder name, as the CLI gives it. `splitArchiveName(name)` splits a leading `YYYY-MM-DD-` off it, for the row, the page's title and the order. A name without one comes back whole.

The date is `xs` muted text in a box that keeps its width, as a group's number is. It stays `xs` on the page too, next to the `md` name: at `md` it would take about a third of a narrow title row.

### A long name is cut off where its room ends

A name stays a link, so the list can't end it in an ellipsis (see Context). Active changes' names have been cut off all along, against what "Long names" in `change-list` asked for, so that scenario changes together with the archived rows' own. Dates, counts and progress lines keep their width. A page's title is a plain `Text` and still ends in an ellipsis.

A pressable `ListItem`, as in the artifact strip, can hold text that ends in one. It was rejected: the names would stop being links, fill on hover and start 8px further in.

### The Archive button is a text button before the changes button

It is a `Button` with `size="xs"`, 24px tall like the icon buttons. It is `ghost` while off and `solid` while on, as the data switch is, with `tooltip` for what a press does. It shows only in the Changes view's title row.

It comes before the changes button for two reasons: the expanders keep their column at the right edge, and since the changes button depends on the active changes alone, a press on "Archive" moves neither button.

`showArchive` is an `atom` with `persist: 'plugin'`, like `dataSource`, and one value serves both kinds of data. `persist: 'workspace'` was rejected for the same reason as there: the choice isn't per worktree.

An icon button was rejected: Orca has no archive icon, and the word needs no hover to be understood.

### "Expand all" leaves the archived changes closed

Opening them too would be refused by Orca at about 35 changes, and a refused render looks like a button that does nothing. So `changesToggle` steps the active changes alone, and only ever closes the archived ones:
- A press that shows every active change's details leaves the archived ones' as they are. With a single active change, showing the first incomplete one is such a press too, as its "Expand all" tooltip already says.
- Any other press closes them, whether they are listed at the time or not. As they start closed, it forgets the person's choices on them, which needs no list of them.

While archived rows show, the tooltip says "Expand all active", so the button promises no more than it does.

Listing only as many archived changes as could be expanded together, about 30, was rejected: it would hide most of an archive to make one button work.

### A second request reads the archive

`src/protocol.ts` declares it beside the first:

```ts
'openspec.archive': { output:
  | { kind: 'changes'; changes: Change[]; older: number }
  | Exclude<ChangesAnswer, { kind: 'changes' }> }   // no-worktree, no-openspec, remote
```

Both handlers in `src/worker.ts` share the lookup of the focused worktree's `openspec` folder. With a request of its own, the archive can be slow, fail or fill its answer without touching the active changes.

Alternatives considered:
- **One request, with a flag for the archive:** a long archive would push the whole answer past the limit, and the active changes would go with it.
- **Summaries first, and a change's tasks when it is expanded:** that needs a request, a busy state and a failure state per change, in the list and on the page, to save an amount of data that the next decision already limits.

### The newest 100, within Orca's limits

`readArchive(changesDir)` in `src/scan.ts`:
1. Checks `changes`, then `changes/archive`, for a link, and reads neither through one. Checking `archive` alone would follow a linked `changes`.
2. Lists the folders whose names don't start with a dot and sorts them by name alone: newest date first, then by name, and those without a date last. No file is opened for this.
3. Reads the newest 100 with the function that reads an active change.
4. Keeps them, newest first, while the answer stays under 1,000,000 bytes and 9,500 objects, counted as Orca counts them.
5. Returns those, and as `older` how many folders it left out.

A hundred closed rows take about 1,700 of the 5,000 nodes, which leaves room for about 25 expanded changes. A higher cap was rejected: it would leave room for fewer, and about 290 closed rows fill the limit alone. So was a "Show more" row: it would only move the limit to a later press.

### The archive is read when the active changes are, with a state of its own

| When | Active changes | Archived changes, while the button is on |
|---|---|---|
| The panel opens on the worktree's changes, the data switch is pressed, or another worktree is focused | first read | first read |
| "Archive" is pressed | no read | read at once |
| Refresh | read | read; Refresh's spinner waits for both |
| Heartbeat | read | read, unless the last read still runs |

- **State:** `archiveData` holds the archive's last answer and error, and its reads have a number of their own. Whether one is running is a plain variable, like `newestRead`, since nothing draws it. `panelData.archive` holds the changes, as `panelData.changes` does the active ones.
- **Turning the button off** starts no more reads but keeps what the last one found, so the next press shows it at once while a new read runs.
- **Focusing another worktree and the data switch** forget both lists and drop both reads.
- **The sample data** puts `sampleArchivedChanges` in `panelData.archive`, and the button then reads nothing.

Reading the archive on a slower beat was rejected. A change archived while the person watches would leave the active rows and then take that long to show below them. At about 15 ms for 150 changes, the shared beat costs little.

### What the Changes view shows while the button is on

| Active changes | Archived changes | The view |
|---|---|---|
| first read running | any | "Reading changes" alone, as now |
| nowhere to read from | any | the empty state with its reason, as now |
| read | first read running | the active rows, then "Reading archived changes" |
| read | read | the active rows, the archived rows, then the line for older ones; "No archived changes yet." without archived ones; the empty state without either |
| read | failed | the active rows, the warning, then the archived rows of the last read that worked |
| failed | any | "Couldn't read changes", then the active changes of the last read that worked, and the archive as above: its spinner, its rows or its own warning |

`note` carries the spinner and the warning, drawn as the active changes' are. The empty state shows only when there are no rows and no note.

### The overall row and the Archive tab go

- **The overall row:** `changeList` no longer draws it, and the `label` option of `progressRow` and `progressLine`, which only it used, goes too. The space under a top progress line stays, for the change's page.
- **The Archive tab:** `View` loses `archive`, and the panel its table state. `src/list-row-table.tsx` stays, because the component gallery shows it.

### The archived sample changes cover the cases that differ

Three changes, with dates in their names: one with every task checked, one archived with tasks unchecked, and one without tasks. They are listed newest first, as the worker would list them.

## Risks / Trade-offs

- [Expanding about 25 archived changes by hand, with 100 listed, reaches Orca's render limit, and the next press seems to do nothing] → Accepted. Collapsing another change, or "Collapse all", brings the panel back under it.
- [A later Orca counts differently, and an answer within the budget is refused] → The budget keeps 5% below both limits. If it still happens, the archive's own warning shows, and the active changes stay.
- [The two requests don't see the folder at the same moment, so a change being archived can show in both lists, or in neither] → The next read, 5 seconds later, settles it.
- [A long archive is sent again every 5 seconds, up to 1 MB] → Only while the button is on and the panel is visible. If it ever shows, the worker can answer that nothing changed, without changing the specs.
- [Changes archived on the same day are listed by name, not by time] → The folder's name holds only the date, and file times can't be trusted.
- [Orca's `Button` has no pressed state for screen readers] → Its tooltip names what a press does, so it says which way the button stands.
- [An archived change's open page says "No longer in the archive" when newer ones push it past the 100th place] → Accepted: it takes an archive that long and the oldest page in it.

## Migration Plan

The manifest stays as it is, so the access already approved covers the second request. `orca plugin dev watch` reloads the plugin on save.

Rolling back means reverting the change. The `showArchive` value then stays in the plugin's persisted state, and the reverted code ignores it.
