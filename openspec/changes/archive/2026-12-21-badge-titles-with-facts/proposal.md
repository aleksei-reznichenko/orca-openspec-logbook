# Proposal

## Why

The row under the header names the worktree, the sample changes or a change, but not what kind of page shows: a list of a worktree's changes, an active change or an archived one. It says nothing about that worktree or change that the dashboard under it doesn't, and nothing tells the person how fresh what they see is, as the panel reads quietly every 5 seconds.

This behavior already shipped on this branch, in commit bc8c609, without a change. This change records it in the specs and design, and brings `CLAUDE.md` in line with it.

## What Changes

- The title row ends with a badge naming the page's kind: "Workspace" on the tabs, for the worktree's changes and the sample ones alike, "Active" on an active change's page and "Archived" on an archived one's. The name and the badge stay on one line, and a long name is shortened with an ellipsis, the badge kept in view after it.
- Under the name and its badge, a muted line of facts that the dashboard doesn't show:
  - on the tabs: the focused worktree's branch where the title shows another name, how many changes are active, how many archived once the archive has been read, and when the panel last synced them ("synced 14:32");
  - on a change's page: the day it was created, for an archived change how many days it stayed open before it was archived, how many of its artifacts are done, and when its list was last synced;
  - for the sample changes, which are never read: the counts, and when they were loaded ("loaded 14:32"): as the panel showed them, on a switch to them, and on Refresh.
- The sync time is the time of the last read that worked, a read that found nothing new too, to the minute, with the day before it when it isn't today. Keeping it current, a read that finds nothing new draws the panel again once in each new minute, where it drew nothing before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sidebar-panel`: a requirement for the title row above the tabs, its badge and its facts line, which no spec covers today: only `panel-data`'s "Marking the sample changes" names the row.
- `change-page`: the title row ("Change page title row") ends with the change's badge and has a facts line under the name.
- `panel-data`: when the changes that show were last synced, or the sample changes loaded, which the facts lines end with.

## Impact

- Already in place, in commit bc8c609: `src/shared/ui/text.tsx` (`badgedTitle()`), `src/app/layouts.tsx` (`workspaceFacts()`), `src/widgets/changes/page-parts.tsx` (`changePageTitle()`), `src/entities/change/labels.ts` (`changeFacts()`, `factsLine()`, `timeFact()`), `src/entities/change/data.ts` (`syncedAt`, `samplesLoadedAt`), `src/app/setup.ts`, `src/app/navigation.ts` and `src/app/header.tsx`, with their tests.
- Left to do: `CLAUDE.md`'s Reading note, which says a read that learns nothing sets no atom and draws nothing, and has no word on the sync time or the title rows.
- No manifest change, no new capability to approve, no dependency, no worker change.
- **Not covered:** a sync time that counts up ("2m ago"), which would draw the panel every minute while nothing is read; a badge or facts on the component gallery, which has no title row.
