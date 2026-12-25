# Proposal

## Why

The panel shows a change by its folder's name alone. A name such as `refine-changes-view` says little to someone who didn't plan the change, or who comes back to it weeks later, and finding out more means opening its `proposal.md`. OpenSpec has a field for a short description, `goal` in a change's `.openspec.yaml`, but its CLI never shows it and its skills never write it: none of this repository's 37 archived changes has one.

## What Changes

- The panel shows a change's goal, one sentence that says what the change does, in two places: on the change's page under its name, with its facts after it, and in the lists as the first line under a change whose details show. It shows in full, on as many lines as it needs. A collapsed change's row stays as it is.
- What stands under a title in the header, a change's goal and facts and a worktree's facts, gets the panel's whole width. So far it had only the room beside the header's buttons.
- A change without a goal looks as it does today. Nothing takes the goal's place.
- The Claude Code plugin `openspec-timing` asks Claude to write the goal: when Claude asks OpenSpec how to write a proposal, the plugin adds that the change's `goal` is to be set, in one sentence of at most 80 characters. So far the plugin only logged and told Claude nothing. Its descriptions, the About page and the README say so.
- The README has a rule for a project's `openspec/config.yaml` that asks the same of any other agent.
- The 37 archived changes of this repository get a goal, each written from its proposal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-data`: a new requirement for where a change's goal comes from, and the forms in which it can be written.
- `change-list`: a new requirement for the goal under a change's row. "Change progress row" and "Changes without artifacts" say that the goal comes first.
- `change-page`: a new requirement for the goal under a change's name. "Facts under a change's name" says that the facts come after it.
- `sidebar-panel`: a new requirement for the width of the lines under a title in the header.
- `timing-log`: new requirements for what the plugin tells Claude, and that it tells nothing else.

## Impact

- `src/openspec-reader/scan.ts` and `src/shared/openspec/change.ts`: `goal` read from the `.openspec.yaml` that the worker reads already, so no further file read or request.
- `src/widgets/changes/`, `src/shared/ui/text.tsx`, `src/app/header.tsx` and `src/app/layouts.tsx`: the goal in both places, the header in two rows, and its part in the count that keeps a layout within Orca's size limit.
- `src/entities/change/samples.ts` and `src/panel.check.ts`: goals on some of the sample changes.
- `claude-plugin/`: the hook's script, its tests and the plugin's description, and the marketplace's. People get it with the next release, once they update the plugin.
- `src/pages/about/page.tsx`, `README.md` with its picture, `CLAUDE.md` and a changeset.
- `openspec/changes/archive/*/.openspec.yaml`: one line added to each.
- No new dependency, no change to what the Orca plugin may access, and no change to the requests between panel and worker but for the new field.
- **Not covered:**
  - The goal in the Sessions footer, and editing it from the panel.
  - A text taken from the proposal for a change without a goal. The first sentence of "Why" states the problem, not the change, and runs from 45 to 372 characters in this repository's archive.
  - Changes made with an OpenSpec preset, whose `.openspec.yaml` names a `preset` and no `schema`. The panel takes them for spec-driven ones, today as after this change. That needs a fix of its own.
