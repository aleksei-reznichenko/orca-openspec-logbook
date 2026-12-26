# openspec-logbook

## 0.15.0

### Minor Changes

- a2b38a9: The panel shows the note of the workspace you have focused, under its name above the tabs: the first paragraph of the Notes field in the workspace's details in Orca, as you wrote it. Orca gives plugins that field in no other way, so the plugin runs `orca worktree show` for it every few seconds while the tabs show. It changes nothing and asks for no new access.

### Patch Changes

- 834b3f4: On a change's page, the goal under its name shows in full color, so it stands out from the muted facts after it. What is under a title has a little space above it now, and in the lists a change's goal comes right under its name.

## 0.14.1

### Patch Changes

- 144f6ef: On Linux, the About page now finds Orca's command, so it can update the plugin. It looked for `orca`, which is GNOME's screen reader there, and could start that one. Orca's own command on Linux is `orca-ide`, and the page now runs and shows that.
- 1eb05d2: A change with a very long task list no longer stops its page. Orca draws a panel only up to a certain size, about 370 tasks with every group open, or fewer with times and sessions, and past it the page stopped updating and didn't open again. Now the page shows as many tasks as fit, the group at work first, and says under a group how many it leaves out: "13 tasks aren't shown. Collapse other groups to make room." Its Spent view does the same with the items of a phase.

## 0.14.0

### Minor Changes

- 6ebf49c: A change's design shows in the panel, next to its proposal: press **Artifacts** on the change's page, then **Design**. Each decision under "Decisions" is a row with its whole title, so together they say what was decided, and a press opens one to read its reasons and the alternatives. The button at the end of the tabs steps through the sections alone, everything open and everything closed.

  The view follows the agent's edits to `design.md`, the panel remembers what you opened, and a button opens the file in an editor tab of Orca.

### Patch Changes

- 6ebf49c: A proposal's italics, numbered lists and code blocks show in the size of its other text, no longer in Orca's larger one. A code block is colored by the language it names, and its long lines scroll sideways. A numbered step right after a bullet keeps a row of its own, where it used to join the bullet's text.

## 0.13.0

### Minor Changes

- 52cedf9: The lists can show what each change took instead of its progress. A new button after "Tasks" in the dashboard, "Hide tasks", turns each row around: its count of tasks is muted, and its busy time or cost, whichever "Spent" is set to, shows with a bar of its own, green for a finished change and yellow for any other. A full bar is the longest time or the highest cost of the active changes, or of the archived ones, so the changes that took the most stand out.

  "Show tasks" brings the counts back. The changes in the Sessions footer follow the lists, a change's page stays as it is, and the panel remembers the choice.

## 0.12.0

### Minor Changes

- 72d93d6: The lists are shorter. An expanded row says what the change is for and when it was created, and for an archived one how many days it stayed open. Its tasks, time, artifacts and proposal show on the change's page alone, as before. The button that opens the page is now at the end of every row, expanded or not.

  The button at the end of the tabs has two steps, "Expand all" and "Collapse all", and expands many more changes at once.

  In the dashboards, the number of changes or tasks left, such as "+7", is yellow, as the count before it, and no longer red. The text under a title ends under the middle of the buttons above it.

## 0.11.0

### Minor Changes

- d28460d: A change's proposal shows in the panel, so you can review it before work starts: press **Artifacts** under a change, in a list or on its page. Its sections fold, one by one or all at once, and stay as you leave them, each capability has a row with a "New" or "Modified" badge, and "BREAKING" stands out in red. The view follows the agent's edits to `proposal.md`, and a button at the end of the row opens the file in an editor tab of Orca. The specs and the design don't show yet.

  The names of rows that open, such as changes, task groups, phases and sessions, are a bit bolder, and the bullets in the Spent view and the Sessions footer a bit larger. What a change's tabs show starts a little further under them.

## 0.10.0

### Minor Changes

- 9639aa4: A change shows its goal, one sentence that says what it does: under its name on its page, and at the top of its details in the lists. The panel reads it from `goal` in the change's `.openspec.yaml`. A change without one shows nothing in its place.

  What stands under a title at the top of the panel, a change's goal and facts and a worktree's facts, now uses the panel's whole width.

  The Claude Code plugin now asks Claude to write that goal along with a change's proposal. For other agents, the README has a rule to add to `openspec/config.yaml`.

## 0.9.0

### Minor Changes

- fb86434: The circle of a session shows that it needs you by pulsing, and nothing else moves. It is yellow while the session works, yellow and pulsing while it needs you, and gray while it is idle, all three of the same size. The pulsing one shrinks and grows back, where it used to go out every other second. That goes for the Sessions footer and for the circle after a change's name alike.

  While your sessions only work, the panel no longer redraws every second.

## 0.8.1

### Patch Changes

- ffb6693: The progress lines are thinner: 5px tall instead of 8px.

  A change's line, and a group's, is now orange while tasks are left, as the count beside it.

## 0.8.0

### Minor Changes

- 85e87a2: The Active tab now shows which changes have a session on them: a circle after the change's name, the same as the session's in the Sessions footer. It pulses in blue while the session works, blinks in orange while it needs you, and is gray while it is idle. A session counts for the change it logged on last, and with several on one change, the most urgent shows. It takes the timing hook, as the footer's changes do.

  The gray circle of an idle session is smaller, in the footer too.

## 0.7.1

### Patch Changes

- 8623045: In the Sessions footer, the circle of a working session is now blue and pulses, and that of an idle one is filled with gray instead of hollow. The circles at the end of the heading line up with the buttons under them.

## 0.7.0

### Minor Changes

- 4c914e4: A change's page follows its change into the archive. When a change is archived while its page is open, the page now shows the archived change, with its groups, view and other choices as you left them, in place of the "No longer active" warning. That also works for a change archived while the panel was hidden or another worktree was focused, and the other way round when an archive is undone. The tab you were on stays, so the back button takes you where you were.

## 0.6.1

### Patch Changes

- c5b733d: The Sessions footer no longer ends with a divider when there are no earlier sessions.

## 0.6.0

### Minor Changes

- 11b846c: Add a Sessions footer: the sessions with coding agents in the focused worktree, which of them need you, are working or are idle, and the changes each one worked on. Closed sessions that worked on a change are listed under "Earlier". A button on each open session shows it in Orca.

  Orca asks you to approve the plugin again, as the footer needs three more capabilities: `agent:read`, to list the open sessions and hear when their status changes, `history:read`, to list the closed ones, and `workspace:write`, to show a session in Orca when you press its button. The last one would also let a plugin rename workspaces, hide projects and run Orca's own actions, none of which this one does. The plugin reads a session's title, agent, status, id and times, never its messages. Until you approve it in **Settings → Plugins**, Orca runs the version you have.

  The plugin now needs Orca 1.4.260 or later.

## 0.5.0

### Minor Changes

- c0ce012: The (i) button at the top of the panel opens an About page: which versions of the plugin and of the hook that logs time and cost you have, with buttons that install the hook and update both. The button gets a yellow frame when a newer release is out. For this, the plugin now does more than read your `openspec` folder, and Orca doesn't ask you to approve it again: once a day while the panel shows, and as you open the page, it asks `claude` and `orca` which plugins are installed and GitHub for the latest release, and it runs an install or update command only when you press its button.

## 0.4.4

### Patch Changes

- 5ff4f85: The hook that logs time and cost keeps chats apart, so several can work in one project at once. Each chat's time goes to its own change: the one it last named in an OpenSpec command, created or edited. When a chat goes on from one change to another in the middle of a turn, each gets its part of that turn. A chat that works on no change is no longer logged, so a question on the side doesn't count on the change in progress. What a chat explores waits for that chat's own change, for up to 30 days, and a chat that starts with `/clear` takes over nothing. A merge or an edit by hand no longer moves a chat to another change. What a command wrote before it failed is logged too, and a prompt sent in the first seconds of a turn no longer has that turn's start logged twice. After the update, a chat that is still open may count again only once it names or edits its change.

## 0.4.3

### Patch Changes

- f8a9ac8: The hook that logs time and cost ends a change's log when the change is archived, so one prompt can archive a change and commit it, and its `timing.jsonl` no longer shows up as modified right after. What the turn does after the archive counts towards the change it goes on to, if any. An archive that is already committed when the hook first sees it, as after a pull, stays as it is. An archive started before any change was worked on is logged with the change it archives, and no longer with the next one.

## 0.4.2

### Patch Changes

- e5a9035: The hook that logs time and cost keeps its own files in `openspec/.local/timing/`, the OpenSpec CLI's folder for what belongs to one machine, so it no longer makes an `.orca/` folder in projects that never open in Orca. Its first run in a project moves the files it had there: a turn under way and time that waits for its change still reach the log.

## 0.4.1

### Patch Changes

- f032128: The panel starts with the name of the worktree or change it shows, with Refresh at the end of that line. The row above it that read "OpenSpec Logbook" is gone, so everything under the name moves up.

## 0.4.0

### Minor Changes

- cd71bea: The hook that logs time and cost is a Claude Code plugin: `/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook` logs your own projects, with no files to copy and no settings to edit. It keeps its own files out of Git.

## 0.3.2

### Patch Changes

- 5ad6fb0: Changes worked on with Claude Sonnet 5.6, 5.5, 5 and 4.6, Opus 5, 4.8, 4.7 and 4.6, Fable 5.1 and 5, or Haiku 4.5 show their cost.

## 0.3.1

### Patch Changes

- 04a3889: Changes worked on with Claude Opus 5.6 show their cost.

## 0.3.0

### Minor Changes

- ac80bf2: A change's Spent view ends with a footer about the whole change, under a divider, in three branches that open: "Models", each model and effort its requests ran on, with their number and their output tokens or cost; "Tokens", the cost by kind of token, cache reads, cache writes, thinking and answers; and "Wall time", now with how much of it was busy, split by phase. A file's row in a phase starts with a bullet in place of "+" or "~": the text after its name says whether it was created or edited.

## 0.2.1

### Patch Changes

- 351af6f: The plugin is licensed under MIT, and its manifest names the license and the repository, which Orca's plugin directory needs to list it.

## 0.2.0

### Minor Changes

- bc8c609: The title under the header names the kind of page in a badge, "Workspace", "Active" or "Archived", on one line with the name, which is shortened with an ellipsis when too long. Under it, a muted line of facts the dashboard doesn't show: the worktree's branch and how many changes are active and archived, or a change's creation day, how many days it stayed open before it was archived and how many of its artifacts are done, ending with when the panel last synced the changes, or loaded the sample ones.

## 0.1.3

### Patch Changes

- b92646a: The panel is titled "OpenSpec Logbook", in its sidebar tab's tooltip and in its header, which now shows the name alone, with no " · Sample", " · Worktree" or " · Changes" after it.

## 0.1.2

### Patch Changes

- be6d388: Switching worktrees no longer loses the groups and details opened in the one left behind. Before, a read sent just before Orca focused another worktree could be answered for the new one, and the panel took that answer as the old worktree's.
- 2439a48: Keeping the Archived tab current costs the worker about half the CPU it did: the reader's file calls are synchronous and fewer. A folder named like `tasks.md`, `.openspec.yaml` or `timing.jsonl` inside a change now counts as a missing file instead of failing the read.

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
