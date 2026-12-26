/**
 * The `design.md` of each sample change whose design is done, by the change's key. Among them they hold each way a
 * design's parts draw: `add-openspec-panel` numbers its decisions, as its tasks name them, with a table, a numbered
 * list and alternatives in italics; `add-data-worker` has a decision whose title takes two lines, a code block and a
 * list that holds one; and `update-readme` has no decision of its own, so its section shows its text.
 */
export const sampleDesigns: Readonly<Record<string, string>> = {
  'add-openspec-panel': `# Design

## Context

- A plugin is a folder with \`orca-plugin.json\` at its root. Each panel it declares becomes a tab in Orca's right sidebar.
- Orca draws no header over a plugin's panel: the plugin gets the whole area.
- The look to match is the Agents panel's: a 12px title, small ghost buttons, and a line under them.

## Goals / Non-Goals

**Goals:**

- The header looks like the Agents panel's, and stays in place.
- One place where a later change plugs in loading.

**Non-Goals:**

- Reading any file.

## Decisions

### 1. A components panel at the lowest execution level

The plugin declares \`sandboxed-ui\` and one panel with \`"ui": "components"\`. Its controls follow Orca's theme without any styling of ours, and \`orca/testing\` can drive them in tests.

- *Alternative:* an \`html\` panel. It gives full control of the layout, but every control would have to be styled again with Orca's design tokens.

### 2. Plugin at the repository root

\`orca-plugin.json\` sits beside \`openspec/\`, as Orca's guide recommends one plugin for each repository. Orca creates a plugin only in an empty folder, so:

1. Create it from the template in a temporary folder.
2. Move its files into the repository:
   - keep the repository's own \`README.md\`;
   - take the template's \`.gitignore\` as it is.
3. Delete the temporary folder.

### 3. Manifest

- \`id\` is \`openspec-tracker\`, and \`name\` is "OpenSpec".
- \`engines.orca\` is \`>=1.4.248\`, the first Orca with \`Box\`, which the layout needs (decision 5).
- One panel, with the icon \`layers\`, and no capabilities.

### 4. Header built to match the Agents panel

| Agents panel | Plugin |
| --- | --- |
| 12px semibold title | \`Text\`, \`xs\` and \`semibold\` |
| 24px ghost button | \`IconButton\`, \`xs\` |
| Line under the header | \`Separator\` |

- *Alternative:* \`Heading\` for the title. Screen readers would find it, but its smallest size is larger than the Agents panel's.

### 5. Fixed header layout

The root is a \`Box\` as tall as the panel. It holds the header, the line and a body that scrolls on its own, so the header stays still.

### 6. Refresh logic in its own module

\`src/refresh.ts\` holds the busy state and one function that takes what loads the changes. Tests pass in a loader that they control.

## Risks / Trade-offs

- [An instant reload makes the busy state invisible] → Fine until there is data to load. The tests hold a reload open.
- [The title is no heading for screen readers] → The tab already names the panel.
`,
  'add-data-worker': `# Design

## Context

An Orca panel can't read files or start programs. A worker can: it runs in a Node.js process of its own, with the person's access, and answers the panel's requests.

- \`openspec list --json\` gives the changes, and \`openspec status\` the artifacts of one.
- Neither gives the tasks, which are in \`tasks.md\` alone.

## Goals / Non-Goals

**Goals:**

- The panel shows the focused worktree's changes, and why when it can't.

**Non-Goals:**

- Watching the files: the person presses Refresh.

## Decisions

### The worker runs the CLI for the changes and reads only the tasks itself

The CLI knows the rules for what a change is and how far its artifacts are, so the panel says what \`openspec\` says. The tasks' texts come from \`tasks.md\`, read as the CLI counts them.

- *Alternative:* reading everything from the files. It needs no CLI, but *every* rule would be written twice.

### One request with all the changes

The panel asks once and gets the whole list:

\`\`\`ts
type Answer =
  | { kind: 'changes'; changes: Change[] }
  | { kind: 'no-worktree' }
  | { kind: 'no-openspec' }

const answer: Answer = await plugin.request('openspec.changes')
\`\`\`

- *Alternative:* a request for each change. A list of forty would need forty answers before it stands still.

### A failure is an answer

What went wrong shows in place of the list, in words that the person can act on:

- **No \`openspec\`** on the path: the message names the command that installs it.

  \`\`\`bash
  npm install -g @fission-ai/openspec
  \`\`\`

- **No worktree** focused, or one without an \`openspec\` folder: the panel says so, and nothing is an error.

### The sample changes go

They would show for a moment before each first read. An empty list with a spinner says what is going on.

## Risks / Trade-offs

- [The plugin now needs the person's approval] → The change says so as **BREAKING**, and the watch shows what is granted.
- [Starting the CLI takes a moment for each change] → Accepted for now. The answer comes in one piece, and the old list stays until then.

## Open Questions

- Should a change's artifacts be read only once it is opened?
`,
  'show-change-time': `# Design

## Context

The timing hook writes a line to the change's \`timing.jsonl\` when a turn starts, when a tool changes a file and when the turn ends. The report behind \`pnpm run timing\` adds those turns up.

## Goals / Non-Goals

**Goals:**

- One definition of the busy time, so that the panel and the report never disagree.

**Non-Goals:**

- A breakdown by phase or task in the panel.

## Decisions

### The busy time lives in one module, which the worker and the report share

\`src/shared/openspec/timing.ts\` reads a log and adds up its turns. It imports nothing, so Node runs it for the report as it is.

- *Alternative:* a copy in the worker, and a test that the two agree. That is two places to edit, and a test to keep.

### The panel works out the rough span itself

A change without a log shows the days since it was created, and "today" is the panel's to know:

\`\`\`
a busy time         -> show it
no creation date    -> show nothing
archived            -> days up to the folder's date
anything else       -> days up to today
\`\`\`

- *Alternative:* the worker sends the finished text. An answer kept overnight would then say yesterday's.

## Risks / Trade-offs

- [A log that started late gives too low a time] → Accepted: the turns before it can be rebuilt from the session's transcript.
- [A busy time and a rough span read as one measure] → "~" and "<" mark the span, and it counts days.
`,
  'update-readme': `# Design

## Context

The README says that the panel's body is empty. It now shows the changes.

## Decisions

- The screenshot shows the sample changes, so it tells nothing about anybody's work.
- It is taken in the dark theme, 320px wide, as the sidebar opens.
- *Not now:* a picture of each view, as they still change every week.

## Risks / Trade-offs

- [The picture gets old] → It is taken again with each release.
`,
  'archive/2026-12-11-pin-header-and-scroll-body': `# Design

## Context

Orca puts a panel in one container that scrolls as a whole, so with more changes than fit, the header goes out of view.

## Decisions

### The root fills the panel, and only the body scrolls

The root \`Box\` is as tall as Orca's container, so there is nothing left for that one to scroll. The body grows into the room under the header and scrolls on its own.

- *Alternative:* a sticky header, which only an \`html\` panel can have.

### The body keeps its place by the changes' keys

Each row is keyed by its change's name, so a reload that brings a new change moves no row to another's place.

## Risks / Trade-offs

- [A later Orca may size the container otherwise] → A test fails if the header moves inside the body.
`,
  'archive/2026-12-10-show-archive-dates': `# Design

## Context

OpenSpec names an archived change's folder \`YYYY-MM-DD-<name>\`. The date is the local day of archiving.

## Decisions

### The date is read from the folder's name

It is there for every archived change, and says the same in every checkout, where a file's own time is that of the checkout.

- *Alternative:* the time of the folder's last change, which each new worktree sets anew.

### A folder without a real date keeps its whole name

\`2026-13-01-try\` names no day, so nothing is cut from it.

## Risks / Trade-offs

- [A date without its year may be misread] → The year shows as soon as it isn't the current one.
`,
  'archive/2026-12-09-try-html-panel': `# Design

## Context

Orca draws a panel from its own components or from HTML in a frame. The question is whether the second can look like the rest of Orca.

## Decisions

### Both panels draw the same sample changes

Only then do two pictures side by side say something about the panels, and not about their data.

### The components panel stays

1. The HTML panel looked the same in one theme, after an hour of copying colors.
2. It kept the old colors when the theme changed, until it was loaded again.
3. Its buttons had none of Orca's tooltips.

## Risks / Trade-offs

- [Components can't draw everything] → Nothing in the change list needed more.
`,
}
