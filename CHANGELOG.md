# openspec-logbook

## 0.1.1

### Patch Changes

- 800eac1: Reads that find nothing new are cheap: the worker remembers what it read and answers "unchanged" in a few bytes, and the panel draws nothing for them. Rough spans and archive times still update after midnight or a change of time zone.

## 0.1.0

### Minor Changes

- First release: an OpenSpec panel in Orca's right sidebar for the worktree focused in Orca.
  - Active, Archived and Specs tabs, each with a dashboard that sums up the changes shown; the Active tab steps through all, to-do and done changes.
  - Each change's tasks grouped as in its `tasks.md`, its artifacts, and its progress; a page per change, active or archived.
  - Time and cost per change, phase, artifact and task from the `timing.jsonl` logs the repository's Claude Code hooks write, in a Spent view and at the end of rows.
  - The archive listed by day, newest first, with month dividers.
  - The panel remembers, per worktree, the tab, the open page and the groups and details opened.
