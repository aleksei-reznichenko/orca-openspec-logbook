# Design

## Context

See proposal.md for why this change exists, and the delta specs for the behavior. This section covers the state of the working tree that the design builds on.

- **Already in the working tree:**
  - `src/panel.tsx` has the views row (one pressable `ListItem` per view, sharing the width equally) and a `panelData` atom with `changes`, `archive` and `specs`. That atom is where the data change will put what it loads.
  - The Changes view renders `linkList` (`src/link-list.tsx`). It draws 24px rows at 12px, each with a mark, a name `Link`, a count and an `xs` details `IconButton`. Its details are a placeholder line.
  - Archive renders `listRowTable` and Specs renders `listRowTree`. Both show their empty states, because `panelData` has nothing for them.
  - The header has a component-gallery switch, and `src/gallery.tsx` shows Orca's components next to the hand-built rows.
- **Row type:** `ListRowTableRow` (`key`, `name`, `done`, `total`, `updatedAt: number`) is shared by:
  - the Changes list;
  - the Archive table;
  - the gallery's Table sample, which sorts by `updatedAt` and shows it as a relative time.
- **CLI output (`openspec` 2.4.1):**
  - `openspec list --json` gives `changes: [{ name, completedTasks, totalTasks, lastModified (ISO string), status }]`. Archived changes have the same shape plus `archived: true`.
  - `openspec status --change <name> --json` gives `artifacts: [{ id, status, requires, missingDeps? }]` in schema order. `status` is one of `done`, `ready`, `blocked` or `skipped`.
  - `tasks.md` has `## <title>` groups of `- [ ] X.Y …` / `- [x] X.Y …` tasks. Tasks often run over several lines with nested bullets, and a group can hold only plain notes (for example "Workflow follow-up").
- **Orca constraints (typings from `orca plugin types`):**
  - A `Tree` item has only `label`, `description`, `icon`, `disabled` and `children`.
  - `Tree`, `Collapsible` and `ListItem` draw 16px icons. Only an `xs` `IconButton` draws a 12px icon.
  - Orca refuses a control inside a pressable `ListItem`.
  - `Box` supports `wrap`.

## Goals / Non-Goals

**Goals:**
- Sample data in the shape the worker will produce, so the data change only has to fill `panelData`.
- One visual language for every row in the Changes view: 24px rows, 12px text, 12px icons, and marks in a 24px slot. It matches the gallery's chevron-and-link tree.

**Non-Goals:**
- Arrow-key navigation between rows.
- Showing a task's full text, its nested bullets, or task-level details.
- Watching files for changes. The list changes only when `panelData` changes.
- Using the new details in the Archive view.

## Decisions

### 1. Grow `linkList` into a hand-built expandable change list

Move `src/link-list.tsx` to `src/change-list.tsx` as `changeList()`, since it no longer serves as a generic list, and keep its `<id>-…` key scheme. An expanded change adds rows under its own row, in this order:
1. the artifact strip;
2. one row per task group;
3. under an open group, one row per task.

```
[o] add-data-worker ............ 2/11 [^]   change row: mark slot, Link, count, details button
    proposal * specs * design * tasks o     artifact strip, indented past the mark slot
    [>] 1. Worker entry ........... 2/2     group row: xs chevron IconButton, title, count
    [v] 2. Load changes ........... 0/4
        o 2.1 Run list --json and parse …   task row: mark, number, first line of text
```

- **Group rows** copy the gallery's chevron-and-link folder rows: an `xs` `IconButton` with `next` or `expand` as the chevron, then the title in muted `Text`, then the count. Only the chevron is a control. The title is plain text rather than a `Link`, so a group row has a single control.
- **Task rows** are plain `Text`, with no controls and nothing to press. This is what makes the checklist read-only.
- **Indent:** each level indents by the 24px of a mark or chevron slot, so marks line up under names.
- **Why:**
  - Orca's `Tree` can't show the right-hand counts or the artifact strip.
  - `Tree` and `Collapsible` draw 16px chevrons next to 12px text, the mismatch the gallery was built to compare.
  - `linkList` already has the change row the spec asks for.
- **Alternatives:**
  - **Orca `Tree`** brings arrow keys and tree semantics. Counts would have to move into `description`, which is a second line, and the strip would not fit.
  - **One `Collapsible` per group** has a 16px chevron and a string-only title, so the count can't sit at the end.
  - **`listRowTree`** uses 14px text in 32px rows, so it would look different from the 24px change rows above it.

### 2. CLI-shaped data in `src/changes.ts`

New types replace `ListRowTableRow` wherever a change is drawn: the Changes list, the Archive table and the gallery.

```ts
type ArtifactStatus = 'done' | 'ready' | 'blocked' | 'skipped'
type Task = { id: string; text: string; done: boolean }        // text: the task's full text
type TaskGroup = { title: string; tasks: readonly Task[] }    // title: the "## " heading text
type Change = {
  name: string                    // also the row key
  completedTasks: number
  totalTasks: number
  lastModified: string            // ISO, as `openspec list --json` gives it
  status: string
  artifacts: readonly { id: string; status: ArtifactStatus }[]
  taskGroups: readonly TaskGroup[]
}
```

- **Why:** the field names and types match `openspec list` and `openspec status` exactly, so the worker passes them through without mapping. The Archive table and the gallery read `completedTasks`, `totalTasks` and `Date.parse(lastModified)` instead of `done`, `total` and `updatedAt`.
- **Display rules belong to the list, not the data.**
  - The list shows the first line of `text` with backticks removed.
  - It hides groups that have no tasks.
  - It derives the current group from the data.

  This keeps the worker a plain parser and lets tests check each display rule.
- **Alternative:** keep `ListRowTableRow` and map the CLI output in the worker. That adds a translation layer whose only job is renaming fields.

### 3. Open groups: derived default plus recorded choices

```
groupChoices: Atom<Readonly<Record<string, boolean>>>    key: `${change}\n${group title}`

currentGroup(change) = first group with an unchecked task, or none
isOpen(change, group) = key in groupChoices ? groupChoices[key]
                                            : group.title === currentGroup(change)?.title
press chevron         -> groupChoices[key] = !isOpen(change, group)
```

- **Why:**
  - The default is computed on each render, so when a reload moves the current group, every group the person hasn't touched follows it without any reload hook.
  - A recorded choice wins, so a reload never reopens a group the person closed or closes one they opened.
  - Hiding a change's details doesn't clear its choices.
- **Keys** use the group's title, not its position. If a group is inserted, a position key would move the person's choices onto the wrong group. A renamed group simply loses its choice.
- **Unkeyed atom:** like `refreshing`, it resets when Orca reloads the panel, but not when the person presses Refresh.
- **Alternative:** store the full set of open groups and recompute it on each reload. That needs a hook in the load path and loses the line between "the person chose this" and "the default".

### 4. Marks

| Where | done | ready | blocked | skipped | unchecked task / tasks left |
|---|---|---|---|---|---|
| change row, task row | `●` success | | | | `○` muted |
| artifact strip | `●` success | `○` | `·` muted | `–` muted | |

- The labels of blocked and skipped artifacts are muted too.
- The strip is a single `Box direction="row" wrap`, so on a narrow panel it wraps onto a second line instead of being cut off.

### 5. Sample changes

`src/sample-changes.ts` holds four changes, each covering one case in the spec:

- **`add-data-worker`**, mid-apply: proposal, specs and design done, tasks done, 2/11 tasks checked. Group 1 is complete, group 2 has unchecked tasks, and group 3 hasn't started. The tasks use the length of real `tasks.md` text, with multi-line text and backticks.
- **`add-openspec-panel`**, complete: 16/16. Its groups and tasks are copied from the archived change's real `tasks.md`, including the notes-only "Workflow follow-up" group, which must stay hidden.
- **`add-view-switcher`**, planning: proposal done, specs and design ready, tasks blocked, no task groups. It shows "No tasks yet."
- **`update-readme`**: specs skipped, 0/2 tasks checked, with one group.

`lastModified` stays relative to load time, as it is today, so the gallery's relative times keep aging.

### 6. Temporary parts left as they are

- The component gallery and its header switch stay. The gallery's Table and list-row samples move to the new types.
- Pressing a change's name still reports "Opened: <name>" under the list.

Neither is specified. Each is a placeholder that a later change replaces: one removes the gallery, and another defines what opening a change does.

## Risks / Trade-offs

- [Hand-built rows have no arrow-key navigation] → Tab still reaches every details and chevron button, each with an accessible name from the spec. Revisit if Orca's `Tree` gains custom row content.
- [Screen readers read glyph marks by their names ("black circle")] → The counts are text, and every control has a name. Artifact states have no text equivalent yet. Revisit if accessibility checks show a gap.
- [A large current group still makes an expanded change tall] → At most one group opens by default, and the person can collapse it. Accepted.
- [The sample changes look real in a running Orca] → The plugin stays unpublished until the data change replaces them. `add-change-list` itself becomes the first real change the panel will show.
- [`openspec` JSON shapes may change in a later 2.x] → The types mirror 2.4.1 and are defined in one file. The data change pins and checks them at the worker boundary.
- [The gallery and "Opened:" are behavior no spec covers, so verification may flag them] → Decision 6 records both as accepted placeholders.

## Open Questions

- What pressing a change's name should do: open `proposal.md` in Orca's editor, or something else. That probably needs an Orca capability, so it belongs in a later change.
- Whether the Archive view should reuse the expandable details. A later change can decide, once archived changes load.
