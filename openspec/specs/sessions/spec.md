# sessions Specification

## Purpose
The Sessions footer at the bottom of the panel: the sessions of the worktree focused in Orca, open and closed, how each is doing, and the OpenSpec changes each worked on. It covers what the footer lists, how it is laid out, and how the panel keeps it current.

## Requirements

### Requirement: Sessions footer
The panel SHALL show a footer headed "Sessions" at its bottom, under the content of the Active, Archived and Specs tabs and of a change's page, while there is a session to list. It SHALL stay in place while the content above it scrolls. The About page and the component gallery SHALL have no footer.

#### Scenario: A long list
- **GIVEN** a session is open in the focused worktree, and the Active tab lists more changes than fit
- **WHEN** the person scrolls the list
- **THEN** the footer stays at the bottom of the panel
- **AND** the last change can be scrolled into view above it

#### Scenario: A change's page
- **GIVEN** the footer shows under the Active tab
- **WHEN** the person opens a change's page
- **THEN** the same footer shows under the page

#### Scenario: The About page
- **GIVEN** the footer shows under the Active tab
- **WHEN** the person opens the About page
- **THEN** no footer shows, and it is back once they leave that page

### Requirement: No sessions to list
With no open session and no earlier one to list, the panel SHALL show no footer, and the content above SHALL take its room. The same SHALL hold until the worktree's sessions were first read, and where there are no changes to read: with no worktree focused, in a worktree without an `openspec` folder, and in one on another machine.

#### Scenario: No session yet
- **GIVEN** a worktree where no session is open and none worked on a change
- **WHEN** the panel shows its changes
- **THEN** there is no footer, and the list reaches the bottom of the panel

#### Scenario: A remote worktree
- **GIVEN** a session is open in a worktree on another machine
- **WHEN** Orca focuses that worktree
- **THEN** there is no footer

### Requirement: Footer heading
The footer's heading SHALL read "Sessions" and end with the marks of the open sessions, the same as on their rows and in their order. It SHALL show the first six at most, and count the others after them, as "+2". The last mark SHALL stand over the middle of the buttons that end the open sessions' rows, while a count SHALL end at the right edge, as that of "Earlier" does. It SHALL be the same while the footer is collapsed. Without an open session it SHALL read "Sessions" alone.

#### Scenario: A session waits for an answer
- **GIVEN** two open sessions, one working and one waiting for the person to allow a command
- **WHEN** the footer shows
- **THEN** its heading ends with two yellow dots, of which the first pulses

#### Scenario: More sessions than marks
- **GIVEN** eight open sessions, none of which needs the person
- **WHEN** the footer shows
- **THEN** its heading ends with the marks of the first six and "+2"

#### Scenario: Marks over the buttons
- **GIVEN** two open sessions
- **WHEN** the footer shows
- **THEN** the heading's last mark and the buttons at the end of both rows are centered on one vertical line

#### Scenario: Only earlier sessions
- **GIVEN** no session is open, and a closed one worked on a change
- **WHEN** the footer shows
- **THEN** its heading reads "Sessions" alone

### Requirement: Open sessions
The footer SHALL list every session open in the focused worktree, of any coding agent, whether or not it worked on a change, each on a row of its own with its title, shortened with an ellipsis when it is too long. A session without a title SHALL show its agent's name. Sessions that need the person SHALL come first, then those working, then the idle ones, each kind with the latest to change its status first.

#### Scenario: A session without OpenSpec work
- **GIVEN** a session titled "Question about Biome" that worked on no change
- **WHEN** the footer shows
- **THEN** a row reads "Question about Biome", with nothing under it

#### Scenario: Order
- **GIVEN** an idle session, a working one and one that needs the person
- **WHEN** the footer shows
- **THEN** the one that needs the person is listed first, then the working one, then the idle one

#### Scenario: Another worktree's session
- **GIVEN** a session is open in the worktree "main"
- **WHEN** Orca focuses the worktree "active-sessions"
- **THEN** the footer doesn't list that session

### Requirement: Status of an open session
An open session's row SHALL start with a mark and end with its status in words: "working" with a yellow dot while its agent works, "needs you" with a yellow dot that pulses while it waits for the person, and "idle" with a gray dot once it is done with its turn. All three dots SHALL be filled and of the same size, the pulsing one at its largest. Only that one moves (see "Pulsing mark").

#### Scenario: An agent finishes its turn
- **GIVEN** a session whose row ends with "working"
- **WHEN** its agent finishes its turn
- **THEN** the row ends with "idle", after a filled gray dot, as large as the yellow one was

#### Scenario: An agent asks for permission
- **GIVEN** a session whose row ends with "working"
- **WHEN** its agent asks the person to allow a command
- **THEN** the row ends with "needs you", after a yellow dot that pulses

#### Scenario: Three sessions in the heading
- **GIVEN** three open sessions, one that needs the person, one working and one idle
- **WHEN** the footer shows
- **THEN** its heading ends with a yellow dot that pulses, a yellow one that doesn't and a gray one, their middles evenly spaced on one line

#### Scenario: Light and dark
- **GIVEN** a session that needs the person and one whose agent works
- **WHEN** Orca switches between its light theme and its dark one
- **THEN** both dots take the yellow that the task counts of unfinished changes have in that theme

### Requirement: Pulsing mark
While an open session needs the person, its yellow mark SHALL pulse, on its row and in the heading alike: the full dot for a second, then a smaller one around the same middle for the next. It SHALL never go out. Nothing around it SHALL move meanwhile. It SHALL stop as soon as the panel learns that the session no longer needs the person. The marks of working and idle sessions SHALL stay as they are.

#### Scenario: A session waits
- **GIVEN** the footer is collapsed, and an open session waits for the person to allow a command
- **WHEN** a few seconds pass
- **THEN** its mark in the heading, a filled yellow dot, shrinks and grows back, a second each
- **AND** it shows at every moment

#### Scenario: The person answers
- **GIVEN** a session's mark pulses
- **WHEN** the person answers and its agent works on
- **THEN** its mark is a yellow dot of full size, which doesn't move

#### Scenario: A session works
- **GIVEN** open sessions whose agents work, and none that needs the person
- **WHEN** a few seconds pass
- **THEN** no mark in the panel moves

#### Scenario: The agent is done
- **GIVEN** a session whose mark is a yellow dot
- **WHEN** its agent finishes its turn
- **THEN** its mark is a gray dot, as large as the yellow one and around the same middle
- **AND** its title stays where it starts

### Requirement: Changes of a session
Under a session's row, the footer SHALL show a row for each change whose timing log has a line of that session, the one it logged on last first. The row SHALL show the change's name, without the date an archived one's folder starts with, then its task count and progress line as the lists show them, or "archived", muted, for an archived change. It SHALL start with a muted bullet.

#### Scenario: A change in progress
- **GIVEN** a session that ticked 4 of the 12 tasks of "add-session-footer"
- **WHEN** the footer shows
- **THEN** a row under the session reads "add-session-footer" and ends with "4/12" and its progress line

#### Scenario: Two changes
- **GIVEN** a session that archived "add-about-page" and then started "add-session-footer"
- **WHEN** the footer shows
- **THEN** the rows under the session read "add-session-footer", with its count, then "add-about-page", with "archived"

#### Scenario: A change just created
- **GIVEN** a session that explored an idea and worked on no change yet
- **WHEN** its agent creates the change "add-session-footer"
- **THEN** within 5 seconds a row under the session reads "add-session-footer"

#### Scenario: Without the timing hook
- **GIVEN** the timing hook isn't installed, or the session is with an agent other than Claude Code
- **WHEN** the footer shows
- **THEN** the session's row shows with its title and status, and no change under it

### Requirement: Time and cost of a session's change
While the lists' rows show their tasks, and busy times or costs, as the button in the "Spent" cell sets, a session's change that isn't archived SHALL show its own before its task count, as its row in the list does: the whole change's, not the session's share. A change without a timing log's time or cost SHALL show its count alone.

#### Scenario: Rows show costs
- **GIVEN** a session worked on "add-session-footer", which cost $19 so far and has 11 of 15 tasks done
- **WHEN** the person has the rows show costs
- **THEN** the change's row under the session ends with "$19 · 11/15" and its progress line

#### Scenario: Rows show neither
- **WHEN** the person has the rows show neither times nor costs
- **THEN** the change's row under the session ends with "11/15" and its progress line

### Requirement: A session's change while tasks are hidden
While the rows of the Active tab hide their tasks (see change-list's "Rows while tasks are hidden"), a session's change that isn't archived SHALL end as its row there does: its task count, muted, then a dot, its busy time or cost and a bar, in the same colors and filled as far. While that tab's list, on the state it is on, keeps its tasks (see change-list's "Lists that keep their tasks"), the session's change SHALL keep its own too. An archived change SHALL still end with "archived".

#### Scenario: Tasks hidden
- **GIVEN** a session worked on "add-session-footer", which took 31 minutes so far and has 11 of 15 tasks done, and the longest active change took 2 hours 4 minutes
- **WHEN** the person hides the lists' tasks while rows show busy times
- **THEN** the change's row under the session ends with "11/15 · 31m" and a bar filled to 25%, "11/15" muted and the rest in the warning color, as its row on the Active tab does

#### Scenario: Under another view
- **GIVEN** the lists' tasks are hidden, and the footer lists a session on "add-session-footer"
- **WHEN** the person shows the Archived tab, and then a change's page
- **THEN** the change's row under the session stays the same

#### Scenario: No times on the Active tab
- **GIVEN** the person hid the tasks on the Archived tab, and no active change has a timing log
- **WHEN** the footer shows a session's change with 4 of its 12 tasks checked
- **THEN** its row ends with "4/12" in the warning color and its progress line

#### Scenario: No costs on the Active tab
- **GIVEN** the person hid the tasks, rows show costs, and no active change has a cost
- **WHEN** the footer shows a session's change with 4 of its 12 tasks checked
- **THEN** its row ends with "4/12" in the warning color and its progress line

### Requirement: Opening a session's change
A change's row in the footer SHALL end with an icon-only button that opens the change's page, its tooltip "Open" and its accessible name "Open <name>", with the change's whole folder name. While that page shows, the button SHALL be disabled. Going back from an archived change opened so SHALL show the Archived tab.

#### Scenario: Opening an active change
- **GIVEN** the Archived tab shows, and a session in the footer worked on the active change "add-session-footer"
- **WHEN** the person presses that row's button
- **THEN** the page of "add-session-footer" shows, with the footer under it
- **AND** that row's button is disabled

#### Scenario: Opening an archived change
- **GIVEN** the Active tab shows, and a session in the footer worked on the archived change "add-about-page"
- **WHEN** the person presses that row's button
- **THEN** the page of "add-about-page" shows, after a busy indicator where the archive wasn't read yet
- **AND** going back shows the Archived tab

### Requirement: Going to a session
An open session's row SHALL end with a button that shows the session in Orca, as clicking its terminal does. It SHALL be disabled where Orca knows no terminal for the session. A closed session SHALL have none, as nothing in the footer starts a session again. Where Orca can't show the session, the footer SHALL say "Couldn't open the session" with the reason, muted, under its heading, until its sessions change or the person goes to another.

#### Scenario: Another terminal in front
- **GIVEN** two sessions are open in the focused worktree, and the first one's terminal is in front
- **WHEN** the person presses the button on the second one's row
- **THEN** Orca shows the second session's terminal, ready to type in
- **AND** neither session is sent anything

#### Scenario: The session closed meanwhile
- **GIVEN** a session's terminal closed after the footer last read the sessions
- **WHEN** the person presses the button on its row
- **THEN** its row goes, and the footer says that it couldn't open the session, and why

### Requirement: Earlier sessions
Sessions of the focused worktree that are closed and worked on a change SHALL be listed under a row "Earlier" after the open ones, which ends with their count and is collapsed until the person opens it. The latest active SHALL come first. Each SHALL show its title and end with how long ago it was last active, with its changes under it as an open session's. Without such sessions there SHALL be no "Earlier" row.

#### Scenario: Closing a session
- **GIVEN** an open session that worked on "add-session-footer"
- **WHEN** the person closes its terminal
- **THEN** its row goes from the open sessions, and "Earlier" counts one more

#### Scenario: A closed session without a change
- **GIVEN** an open session that worked on no change
- **WHEN** the person closes its terminal
- **THEN** its row goes, and "Earlier" doesn't count it

#### Scenario: A log merged from another worktree
- **GIVEN** the archive holds a change that a session worked on in another worktree, merged since
- **WHEN** the footer shows
- **THEN** "Earlier" doesn't list that session

#### Scenario: A session opened again
- **GIVEN** a session listed under "Earlier"
- **WHEN** the person resumes it in the focused worktree
- **THEN** it is listed among the open sessions, and no longer under "Earlier"

### Requirement: Longest lists
The footer SHALL list at most 10 open sessions and 10 earlier ones, and at most 3 changes under each, the first in their order. Where it leaves some out, a muted line in their place SHALL count them, as "4 more". The heading's "+2" and the count of "Earlier" SHALL take in those too.

#### Scenario: Many earlier sessions
- **GIVEN** 14 closed sessions that worked on a change
- **WHEN** the person opens "Earlier"
- **THEN** the 10 latest active show, then a muted line reads "4 more"
- **AND** the "Earlier" row ends with "14"

### Requirement: Collapsing the footer
The heading SHALL start with a button that hides all that is under it, the open sessions and "Earlier", and shows it again, and "Earlier" with one for the earlier sessions alone. Hiding all SHALL change nothing in what "Earlier" shows next. The footer SHALL start expanded, with the earlier sessions hidden. What the person chose for each SHALL be kept across panel reloads, Orca restarts and worktrees.

#### Scenario: Collapsed
- **GIVEN** the footer lists two open sessions, one of which needs the person, and an earlier one
- **WHEN** the person collapses the heading
- **THEN** only the heading shows, and it still ends with both sessions' marks

#### Scenario: Expanded again
- **GIVEN** the person opened "Earlier", then collapsed the heading
- **WHEN** they expand the heading
- **THEN** the open sessions show, and "Earlier" with its sessions

#### Scenario: After a restart
- **GIVEN** the person collapsed the heading
- **WHEN** Orca restarts and the panel shows again
- **THEN** only the heading shows

### Requirement: Collapsing a session
A session's row SHALL start with a button, before its mark, that hides the changes under it and shows them again. The changes SHALL start shown. What the person chose for a session SHALL be kept across panel reloads and Orca restarts, also as the session moves between the open ones and "Earlier". The button of a session without changes SHALL be disabled.

#### Scenario: One session collapsed
- **GIVEN** two open sessions, each with a change
- **WHEN** the person collapses the first
- **THEN** its change goes, its row still ends with its status, and the second one's change still shows

#### Scenario: A collapsed session closes
- **GIVEN** the person collapsed a session that worked on a change
- **WHEN** the session is closed and the person opens "Earlier"
- **THEN** the session shows there without its change

### Requirement: Footer as a tree
Under a divider and some space, the footer SHALL be drawn as two branches of the trees above it, one after the other from the left edge: the heading with the open sessions, and "Earlier" with the earlier ones. Each session SHALL be a branch in turn, with its changes. A branch's children SHALL be indented beside a line from its button down to a divider, which its last session SHALL share. A collapsed or empty branch SHALL show neither, and the heading's no divider without "Earlier" after it.

#### Scenario: Open and earlier sessions
- **GIVEN** the footer shows one open session and one earlier one
- **WHEN** the person opens "Earlier"
- **THEN** the open session stands beside the heading's line, and the earlier session beside that of "Earlier"
- **AND** each session's changes stand beside a line of the session's own
- **AND** a divider that starts at the branch's line comes after each of the two branches

#### Scenario: Only earlier sessions
- **WHEN** no session is open, and there are earlier ones
- **THEN** "Earlier" stands right under the heading, with no divider between them
- **AND** the heading's button hides "Earlier" and shows it again

#### Scenario: No earlier sessions
- **WHEN** a session is open, and there are no earlier ones
- **THEN** the open session stands beside the heading's line, with no divider under it

### Requirement: Footer height
The footer SHALL be as tall as what it lists needs, up to 40% of the panel's height. Past that, its rows SHALL scroll inside it, with its heading in place.

#### Scenario: More sessions than fit
- **GIVEN** the footer's rows need more than 40% of the panel's height
- **WHEN** the person scrolls inside the footer
- **THEN** its rows move, and its heading and the content above the footer stay in place

### Requirement: Keeping the footer current
While the panel is visible and the worktree's changes show, the footer SHALL follow a session's new status within a second, and any other difference in what Orca lists, such as a new title, a new change or a closed session, within 5 seconds. Refresh SHALL read the sessions again too. The panel SHALL read no sessions while it is hidden, and SHALL read them within a second of becoming visible.

#### Scenario: A status changes
- **GIVEN** the panel is visible, and a session's row ends with "idle"
- **WHEN** the person sends that session a prompt
- **THEN** within a second its row ends with "working"

#### Scenario: A session closed right after its start
- **GIVEN** a session that started less than 30 seconds ago and worked on a change
- **WHEN** the person closes it
- **THEN** its row goes from the open sessions within 5 seconds
- **AND** it shows under "Earlier" once Orca's history lists it, within 35 seconds

#### Scenario: A hidden panel
- **GIVEN** the panel is hidden
- **WHEN** a session's status changes
- **THEN** the panel reads nothing until it becomes visible

### Requirement: Sessions of the newly focused worktree
When Orca focuses another worktree, the footer SHALL drop the sessions it lists at once and show those of the newly focused worktree once they are read. A read answered for a worktree other than the one the panel follows SHALL change nothing in the footer.

#### Scenario: Another worktree focused
- **GIVEN** the footer lists the sessions of "show-actual-changes"
- **WHEN** Orca focuses "main"
- **THEN** no session of "show-actual-changes" shows any more
- **AND** once they are read, the footer lists the sessions of "main"

#### Scenario: A late answer
- **GIVEN** a read of the sessions of "show-actual-changes" is still running
- **WHEN** Orca focuses "main" and that read finishes after that
- **THEN** the footer lists no session of "show-actual-changes"

### Requirement: Failed reads of sessions
When a read of the sessions fails, the footer SHALL keep what the last read that worked found, and "Couldn't read sessions" SHALL show under its heading, muted, with the reason, until a read works again. The changes above SHALL show as ever.

#### Scenario: A failed read
- **GIVEN** the footer lists two open sessions
- **WHEN** the next read of the sessions fails
- **THEN** both still show, under a line that starts with "Couldn't read sessions"
- **AND** the list of changes shows no warning for it

#### Scenario: The first read fails
- **GIVEN** the panel has just opened
- **WHEN** its first read of the sessions fails
- **THEN** the footer shows its heading, without marks, and that line

### Requirement: Sample sessions
While the sample changes show, the footer SHALL list sample sessions that worked on sample changes: one working, one that needs the person, an idle one without a change, and an earlier one. The panel SHALL then read no sessions.

#### Scenario: Switching to the sample changes
- **GIVEN** the footer lists the worktree's sessions
- **WHEN** the person switches to the sample changes on the About page and leaves that page
- **THEN** the footer lists the sample sessions, and none of the worktree's

### Requirement: What is read of a session
Of a session, the plugin SHALL read only what Orca lists of it: its title, agent, status, id and times. It SHALL never read a session's messages. What it reads SHALL stay on the person's machine, and the plugin SHALL write none of it to a file of the project.

#### Scenario: A session's messages
- **GIVEN** a session in the focused worktree with a long conversation
- **WHEN** the panel reads the worktree's sessions
- **THEN** no file outside the worktree's `openspec` folder is read, the session's saved transcript included
- **AND** no file in the worktree changes
