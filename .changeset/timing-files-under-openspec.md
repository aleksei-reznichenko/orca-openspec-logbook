---
"openspec-logbook": patch
---

The hook that logs time and cost keeps its own files in `openspec/.local/timing/`, the OpenSpec CLI's folder for what belongs to one machine, so it no longer makes an `.orca/` folder in projects that never open in Orca. Its first run in a project moves the files it had there: a turn under way and time that waits for its change still reach the log.
