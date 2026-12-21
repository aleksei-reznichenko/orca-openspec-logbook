---
"openspec-logbook": patch
---

Switching worktrees no longer loses the groups and details opened in the one left behind. Before, a read sent just before Orca focused another worktree could be answered for the new one, and the panel took that answer as the old worktree's.
