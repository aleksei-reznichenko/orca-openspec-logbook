# Proposal

## Why

When a change is archived and committed in one turn, its `timing.jsonl` shows up as modified right after the commit: the timing hook logs the turn's stop to the archived change once the turn ends. It happened to 6 of the 22 archives logged in this repository. Four of those commits were amended for that one line, one line went in with the next change's commit, and one was never committed.

## What Changes

- The line that records the archive is the last in a change's log. What the turn does after it, such as the commit, counts towards the change it goes on to, or towards none.
- An archive that is already committed when the hook first sees it gets no line, as after a pull, after archiving by hand, or when one command archives and commits. So far the hook added a line to it, or gave it a log.
- An archive phase that starts while no change is being worked on is logged with the change it archives. So far it waited for the next change and started that one's log.
- Two mix-ups over names end:
  - `/openspec-archive-change archive it and commit` took the archive's folder for a change, and logged to `openspec/changes/archive/timing.jsonl`.
  - Dropping a change `view` logged an archive to an archived change whose name ends the same, such as `add-view`.

A change's time and cost no longer include what its last turn did after the archive. In the 22 logs that is 10 seconds in the median and 80 at most, 0.65% of all the time they record. Logs already written stay as they are, and the panel doesn't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timing-log`: where an archived change's log ends, that a committed archive stays as it is, and which change an archive is logged to.

## Impact

- Code: `claude-plugin/hooks/openspec-timing.mjs` and its tests.
- The hook runs Git, its first use of another program, and only when a change has gone to the archive. Without Git, or outside a repository, it logs the archive all the same.
- `README.md` and `CLAUDE.md`, and a patch changeset: people get a change to the hook only with a new version.
- The panel's worker, `pnpm run timing` and `pnpm run timing:rebuild` stay as they are. None of them needs the stop that used to follow an archive.
- The Orca plugin's manifest, worker and panel stay as they are, so there is nothing new to approve.
