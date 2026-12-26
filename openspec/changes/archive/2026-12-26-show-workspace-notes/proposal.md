# Proposal

## Why

Above the tabs, the panel names the workspace and gives facts about it, but not what the workspace is for. A name such as "OSLB-6" says little to someone who comes back to it later or works in several at once. Orca has a place for that, the Notes field in a workspace's details, but it shows there alone, while a change's page already says under the change's name what the change is for.

## What Changes

- Over the tabs, the first paragraph of the focused workspace's notes shows under its name, in full color, with the facts right after it in the same paragraph, muted, as a change's goal and its facts stand on the change's page.
- The paragraph, the text up to the first blank line, shows as it is written, with the signs of its Markdown, on as many lines as it needs. One of more than 300 characters is cut there with an ellipsis, as a goal is. The rest of the note shows in Orca's workspace details alone.
- A workspace without notes looks as it does today, and nothing takes the note's place. So does one whose notes can't be read: no warning shows, as the panel's changes don't depend on them.
- An edited note shows within a few seconds while the panel is visible, and at once on Refresh. When Orca focuses another workspace, the note of the one before goes with its name.
- The plugin gets the notes from Orca's own command, `orca worktree show`, as Orca gives plugins no other way to them. So the plugin now runs that command while the panel shows, where so far it ran programs for the About page alone. It only reads: it never changes a note.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`: a new requirement for the note under the workspace's name. "Facts under the title row" says that the facts come after it, "Width of the lines under a title" takes it in, and "Requested access" says what else the plugin's own code runs for.
- `panel-data`: new requirements for where a workspace's note comes from, what its first paragraph is, how long it may be, how it is kept current, and what holds when it can't be read.

## Impact

- `src/worker.ts` and `src/shared/openspec/protocol.ts`: a new request for the focused workspace's note, which runs Orca's command. The code that finds and runs that command is there already, in `src/installer/programs.ts`.
- `src/entities/` and `src/app/setup.ts`: the note's state, and its reads beside those of the changes.
- `src/app/layouts.tsx`: the note in the title row. `underTitle()` draws a bright text before muted facts already.
- Tests, `src/panel.check.ts`, `README.md`, `CLAUDE.md` and a changeset.
- The manifest asks for no new capability, and there is no new dependency.
- One more short-lived process every few seconds while the panel is visible: about 0.03 s for each run on the machine where this was tried.
- **Not covered:**
  - The rest of a note, drawing its Markdown, and editing it from the panel.
  - The note on a change's page, whose header is about the change.
  - The notes of workspaces on other machines, whose changes the panel can't read either.
  - A note for the sample changes, whose title names a project and no workspace.
  - Telling who wrote a note. Agents can write the same field, so it may hold an agent's status.
