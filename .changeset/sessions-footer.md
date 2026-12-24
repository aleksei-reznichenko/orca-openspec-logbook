---
"openspec-logbook": minor
---

Add a Sessions footer: the sessions with coding agents in the focused worktree, which of them need you, are working or are idle, and the changes each one worked on. Closed sessions that worked on a change are listed under "Earlier". A button on each open session shows it in Orca.

Orca asks you to approve the plugin again, as the footer needs three more capabilities: `agent:read`, to list the open sessions and hear when their status changes, `history:read`, to list the closed ones, and `workspace:write`, to show a session in Orca when you press its button. The last one would also let a plugin rename workspaces, hide projects and run Orca's own actions, none of which this one does. The plugin reads a session's title, agent, status, id and times, never its messages. Until you approve it in **Settings → Plugins**, Orca runs the version you have.

The plugin now needs Orca 1.4.260 or later.
