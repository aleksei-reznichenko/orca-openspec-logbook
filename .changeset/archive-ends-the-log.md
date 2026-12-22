---
"openspec-logbook": patch
---

The hook that logs time and cost ends a change's log when the change is archived, so one prompt can archive a change and commit it, and its `timing.jsonl` no longer shows up as modified right after. What the turn does after the archive counts towards the change it goes on to, if any. An archive that is already committed when the hook first sees it, as after a pull, stays as it is. An archive started before any change was worked on is logged with the change it archives, and no longer with the next one.
