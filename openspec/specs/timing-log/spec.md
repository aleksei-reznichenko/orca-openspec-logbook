# timing-log Specification

## Purpose
How a project gets the work on its OpenSpec changes logged in each change's `timing.jsonl`, which the panel's times and costs come from: the Claude Code plugin that installs the timing hook, the projects it logs, and how it keeps to one line per event. Also the one thing that plugin tells Claude: to write the goal of a change whose proposal it is about to write.

## Requirements

### Requirement: Installing the timing hook as a plugin
This repository SHALL offer the timing hook as a Claude Code plugin, `openspec-timing`, from a marketplace of its own, `openspec-logbook`. Naming the plugin and the repository in one install command SHALL be enough: the person copies no script and edits no settings or `.gitignore` in the project.

#### Scenario: Installing from a chat
- **GIVEN** a Claude Code session on a machine without the marketplace or the plugin
- **WHEN** the person sends `/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook`
- **THEN** Claude Code lists `openspec-timing` from `openspec-logbook` as installed and enabled

#### Scenario: Nothing added to the project
- **WHEN** the plugin is installed for the person's user
- **THEN** no file of the project they are in changes

### Requirement: Logging with the plugin
While the plugin is enabled, work on an OpenSpec change of the session's project SHALL be logged in that change's `timing.jsonl`, with the same lines that this repository's own hook writes, so that the panel and `pnpm run timing` read both alike.

#### Scenario: A task ticked
- **GIVEN** a project with an active change, the plugin enabled and no timing hook of its own
- **WHEN** a session applies the change, ticks its task 1.1 and ends its turn
- **THEN** the change's `timing.jsonl` holds the turn's prompt, the apply phase, task 1.1 ticked and the turn's stop, once each
- **AND** the panel shows a busy time for the change

#### Scenario: An interrupted turn
- **GIVEN** a session with the plugin enabled that works on a change
- **WHEN** the person interrupts its turn
- **THEN** the change's log gets the turn's stop

### Requirement: A session's work goes to its own change
A session's time and tokens SHALL be logged to the change that this session works on, whatever other sessions in the worktree do. That is the change it last named in an OpenSpec command or skill, created or edited, until that change is archived. The work of a session that works on no change SHALL NOT be logged, except for what waits for its change.

#### Scenario: Two sessions on two changes
- **GIVEN** two sessions in one worktree, each applying a change of its own, in turns that overlap
- **WHEN** each ticks a task of its change and ends its turn
- **THEN** each change's log holds its own session's prompt, apply phase, tick and stop, once each
- **AND** it holds no line of the other session

#### Scenario: A question on the side
- **GIVEN** a session that applies a change
- **WHEN** another session in the worktree answers a question, edits no change and ends its turn
- **THEN** no change's log holds a line of that other session

#### Scenario: A look at another change
- **GIVEN** a session that applies a change
- **WHEN** it runs `openspec status --change` with another change's name, and its turn ends
- **THEN** the turn's stop is in the log of the change it applies
- **AND** the other change's log gets no line

#### Scenario: A command corrected while it waits
- **GIVEN** a session in the middle of a turn on a change, to which the person has sent `/openspec-apply-change` with a second change's name
- **WHEN** the person takes that command back and sends it with a third change's name, and it gets its turn once the running one has ended
- **THEN** the third change's log holds the command's prompt and the apply phase
- **AND** the second change's log gets no line

#### Scenario: Two prompts that wait
- **GIVEN** a session in the middle of a turn on a change, to which the person has sent a question and then `/openspec-apply-change` with a second change's name
- **WHEN** each of them gets a turn of its own, one after the other
- **THEN** the second change's log holds the command's prompt, the apply phase and the stop of its turn
- **AND** the question's turn is in the first change's log

#### Scenario: A background task that ends while a command waits
- **GIVEN** a session in the middle of a turn on a change, to which the person has sent `/openspec-apply-change` with a second change's name
- **WHEN** a background task of the session ends, its notice gets a turn before the command does, and both turns end
- **THEN** the second change's log holds the command's prompt, the apply phase and the stop of its turn, and nothing of the notice's turn

#### Scenario: A search for a command
- **GIVEN** a session that applies a change
- **WHEN** it searches the project for the text `openspec new change` with another change's name after it, and its turn ends
- **THEN** the turn's stop is in the log of the change it applies
- **AND** the other change's log gets no line

#### Scenario: A change that gets another name
- **GIVEN** a session that applies a change
- **WHEN** a command of its gives the change's folder another name, and its turn ends
- **THEN** the log in the renamed folder holds the turn's stop

### Requirement: A turn that goes on to another change
When a session goes on to another change in the middle of a turn, the turn's time up to there SHALL count on the change so far if the turn did something on it, and on the other change if not. From there on the turn SHALL count on the other change.

#### Scenario: A new change in the middle of a turn
- **GIVEN** a session in the middle of a turn that has ticked a task of a change
- **WHEN** it works on for 10 minutes, creates another change with `openspec new change`, and ends its turn a minute later
- **THEN** the first change's log ends with a stop that counts the 10 minutes
- **AND** the panel shows a busy time of one minute for the new change

#### Scenario: An edit of another change
- **GIVEN** a session in the middle of a turn that has ticked a task of a change
- **WHEN** it works on for 10 minutes, edits the proposal of another change, and ends its turn a minute later
- **THEN** the first change's log ends with a stop that counts the 10 minutes
- **AND** the panel shows a busy time of one minute for the other change

#### Scenario: Nothing done on the change so far
- **GIVEN** a session that applied a change in an earlier turn
- **WHEN** the person asks it for something on another change without an OpenSpec command, and the session edits that change after 10 minutes and ends its turn
- **THEN** the panel shows those 10 minutes for the other change
- **AND** the first change's busy time stays as it was

#### Scenario: A skill started in the middle of a turn
- **GIVEN** a session in the middle of a turn that has logged work on a change
- **WHEN** it starts the propose skill by itself, creates another change, and its turn ends
- **THEN** the panel shows a busy time for the new change, from the start of the skill on
- **AND** what the turn did before that is in the first change's log

#### Scenario: A new change after an archive
- **GIVEN** a session that archives the change it works on, in the middle of a turn
- **WHEN** it creates another change with `openspec new change` later in that turn, and the turn ends before it writes a file of it
- **THEN** the new change's log holds the turn's stop, which counts the time since the archive
- **AND** the panel shows that time for the new change
- **AND** the archived change's log ends with the archive's line

### Requirement: Another change archived on the way
When a turn that did something on its session's change archives another change on the way, what it does after that SHALL count on its session's change again.

#### Scenario: With the archive skill
- **GIVEN** a session in the middle of a turn that has ticked a task of its change
- **WHEN** it archives a finished change with the archive skill, works on for 10 minutes and ends its turn
- **THEN** the archived change's log ends with the archive phase and the archive's line
- **AND** its own change's log ends with the turn's stop, which counts the 10 minutes

#### Scenario: Without the skill
- **GIVEN** a session in the middle of a turn that has ticked a task of its change
- **WHEN** it works on for 10 minutes, runs `openspec archive` with a finished change's name, and ends its turn
- **THEN** the finished change's log ends with the archive's line, which counts no time
- **AND** its own change's log ends with the turn's stop, which counts the 10 minutes

### Requirement: A prompt in each log
The log of a change that a session works on SHALL have a prompt, without which the panel shows no time. That SHALL hold too where a turn gets to the change halfway, or where a session goes on after its turn's stop.

#### Scenario: On after the stop
- **GIVEN** a session whose turn has stopped, and which another plugin's hook then has go on
- **WHEN** it creates a change and writes its proposal
- **THEN** the change's log starts with a prompt

### Requirement: A turn that ends without a stop
The end of a turn that got no stop, as after an API error or in a terminal that was closed, SHALL count on the change that this turn worked on, up to the last entry that the session's transcript has of it. It SHALL NOT count on another change that the session's next turn is for.

#### Scenario: Another change after an API error
- **GIVEN** a session whose turn on a change ended in an API error, 10 minutes after it ticked a task there
- **WHEN** the person sends `/openspec-apply-change` with another change's name an hour later, and that turn ends
- **THEN** the first change's log ends with a stop that counts the 10 minutes
- **AND** the other change's log counts nothing from before the command

### Requirement: Commands that name no change
An OpenSpec command or skill that names no change SHALL count on the change that its session works on. Where the session works on none, one for an existing change, such as apply, verify or archive, SHALL count on the change that the session's `openspec` calls name next with `--change`. One that makes a new change, such as propose, SHALL count on the new one, even while the session's earlier change is active.

#### Scenario: Verify without a name
- **GIVEN** a session that applies one of two active changes, and another session that has worked on none
- **WHEN** the other one sends `/openspec-verify-change` without a name, runs `openspec status --change` with the second change's name and ends its turn
- **THEN** the second change's log holds that session's prompt, verify phase and stop
- **AND** the first change's log holds none of them

#### Scenario: Exploring next to another change
- **GIVEN** a session that explores an idea and has worked on no change
- **WHEN** it runs `openspec status --change` with an active change's name, and then creates a change for the idea
- **THEN** the new change's log starts with the session's prompt and explore phase
- **AND** the other change's log gets no line

#### Scenario: On to a new change
- **GIVEN** a session that worked on a change that is still active
- **WHEN** it sends `/openspec-propose` for another idea, creates a change for it and ends its turn
- **THEN** the new change's log starts with that turn's prompt and the propose phase
- **AND** the earlier change's log gets no line of that turn

#### Scenario: The CLI run with `npx`
- **GIVEN** a session that has worked on no change
- **WHEN** it sends `/openspec-verify-change` without a name, and runs `npx @fission-ai/openspec@latest status --change` with a change's name
- **THEN** the change's log holds the turn's prompt and the verify phase

#### Scenario: An option before the new change's name
- **GIVEN** a session that has sent `/openspec-propose` for an idea
- **WHEN** it runs `openspec new change --schema spec-driven` with a new change's name, and its turn ends
- **THEN** the new change's log holds the turn's prompt, the propose phase and the stop

### Requirement: Exploring waits for the session's own change
What a session spends from its first OpenSpec phase on, an archive phase aside, while it works on no change, SHALL wait for the change that this same session goes on to, and SHALL go to no other session's change. Once a skill that makes a new change has started, it SHALL NOT go along with an edit of a change that was there before. It SHALL still wait when the person resumes the session later. What waits SHALL be dropped 30 days after the session's last line.

#### Scenario: Two ideas explored at once
- **GIVEN** two sessions in one worktree, each of which explored an idea of its own and ended its turn
- **WHEN** the second one creates a change, and after it the first one creates another
- **THEN** each change's log starts with its own session's prompt and explore phase
- **AND** it holds no line of the other session

#### Scenario: An earlier session resumed
- **GIVEN** a session that explored an idea and was closed, and a newer one that has created a change since
- **WHEN** the person resumes the earlier one and it creates a change
- **THEN** that change's log starts with the earlier session's prompt and explore phase

#### Scenario: An idea left alone
- **GIVEN** a session whose last line, the end of a turn that explored an idea, is 31 days old
- **WHEN** the person sends it a prompt and it creates a change
- **THEN** the change's log starts with that turn's prompt and holds no explore phase

#### Scenario: A last tick before the new change
- **GIVEN** a session that has sent `/openspec-propose` for an idea
- **WHEN** it ticks a task of a change that was there before, and then creates one for the idea
- **THEN** the new change's log holds the turn's prompt and the propose phase
- **AND** the other change's log holds the tick and no propose phase

#### Scenario: An archive put off
- **GIVEN** a session whose explore phase waits, and which was then sent `/openspec-archive-change` with a change's name and ended that turn with a question
- **WHEN** the person sends `/openspec-apply-change` with the same name, and later with another change's name
- **THEN** the first change's log holds the explore phase
- **AND** the other change's log holds none

### Requirement: `/clear` starts from nothing
A session that starts with `/clear` SHALL take over nothing from the one before it: neither the time that one has waiting, nor the change it worked on.

#### Scenario: After exploring
- **GIVEN** a session that explored an idea, which the person then ended with `/clear`
- **WHEN** the new session explores and creates a change
- **THEN** the change's log starts with the new session's prompt
- **AND** it holds no line of the earlier session

#### Scenario: In the middle of a change
- **GIVEN** a session that applied a change, which the person then ended with `/clear`
- **WHEN** the new session answers what is left to do in one turn, and ticks a task of the change in the next
- **THEN** the change's log gets the new session's second turn, from its prompt to its stop
- **AND** it gets no line of the first

### Requirement: A session logs its own edits
An artifact written, a task ticked or a change archived SHALL be logged once, by the session that did it, even when the hook runs for another session or for another call of the same session first, and also when the call that did it fails. In the change that the session works on, that SHALL hold for a command that doesn't name the change too. A file that can't be read SHALL keep nothing else from being logged. The exceptions are in "Edits that the hook can't tell apart".

#### Scenario: Another session's hook runs first
- **GIVEN** two sessions in one worktree, each applying a change of its own
- **WHEN** the first ticks a task 60 seconds into its turn, and the hook runs for a call of the second before it runs for that tick
- **THEN** the first change's log holds the tick once, as a line of the first session that counts those 60 seconds
- **AND** the second session's stop is in the second change's log

#### Scenario: Two sessions on one change
- **GIVEN** two sessions that apply the same change, each in the middle of a turn
- **WHEN** the first ticks task 1.1 in `tasks.md`, and the hook runs for a call of the second before it runs for that tick
- **THEN** the change's log holds the tick of 1.1 once, as a line of the first session

#### Scenario: A script that doesn't name the change
- **GIVEN** a session that applies a change, and another one in the middle of a turn on a second change
- **WHEN** the first ticks a task with a script whose command names no change
- **THEN** the first change's log holds the tick as a line of the first session

#### Scenario: A merged change archived while another session works
- **GIVEN** a merge that brought a change, and another session that has been in the middle of a turn since
- **WHEN** a session sends `/openspec-archive-change` with that change's name and archives it
- **THEN** the change's log holds the turn's prompt, the archive phase and the archive's line, and nothing else

#### Scenario: A command that waited for its turn
- **GIVEN** a session in the middle of a turn, to which the person has sent `/openspec-apply-change` with a change's name, and another session at work on a second change
- **WHEN** the turn ends, the command's own turn starts by ticking a task, and the hook runs for the other session before it runs for that tick
- **THEN** the change's log holds the command's prompt, the apply phase, the tick and the stop, as lines of the first session

#### Scenario: A command that fails
- **GIVEN** a session that has sent `/openspec-propose` for an idea
- **WHEN** a command of its writes a new change's files by their paths and then fails, and its turn ends
- **THEN** the change's log holds the turn's prompt, the propose phase, a line for each of the files and the stop

#### Scenario: Two calls at once
- **GIVEN** a session in the middle of a turn that has worked on no change
- **WHEN** it makes two calls at once, one of which ticks a task of a change by its path, and the hook runs for the other one first
- **THEN** the change's log holds the turn's prompt and the tick, once each

#### Scenario: From the change's folder
- **GIVEN** a session that has worked on no change
- **WHEN** one command of its goes to a change's folder, and the next one ticks a task there and names only `tasks.md`
- **THEN** the change's log holds the tick as a line of the session

#### Scenario: Two changes in one command
- **GIVEN** a session that applies a change
- **WHEN** one command of its ticks a task there with a script that names no change, and edits a file of another change by its path
- **THEN** each of the two changes' logs holds its own edit
- **AND** the turn's stop is in the log of the change that the session applies

#### Scenario: Archived in a loop
- **GIVEN** two finished changes, and a session that has worked on neither
- **WHEN** it sends `/openspec-bulk-archive-change` and archives both with one command that loops over their names
- **THEN** each change's log ends with the archive's line

#### Scenario: Ticked by a script and then archived
- **GIVEN** two sessions that apply the same change, each in the middle of a turn
- **WHEN** one of them ticks a task with a script whose command names no change, and then archives the change
- **THEN** the change's log holds the tick once, and ends with the archive's line

#### Scenario: A file that can't be read
- **GIVEN** a change with a file that the hook can't read
- **WHEN** a session applies the change, ticks a task and ends its turn
- **THEN** the change's log holds the turn's prompt, the apply phase, the tick and the stop

### Requirement: Edits that no session made
An edit that no session made, as when a merge brings a change or the person edits one by hand, SHALL NOT change which change a session works on, also where one command of a session makes the merge and reads what it brought. In a change that no session works on, it SHALL NOT be logged, neither then nor once a session starts to work on that change. The exceptions are in "Edits that the hook can't tell apart".

#### Scenario: A merge brings a change
- **GIVEN** a session that applies a change in a Git repository
- **WHEN** it merges a branch that brings another active change, and its turn ends
- **THEN** the turn's stop is in the log of the change it applies
- **AND** `git status` lists nothing in the folder of the other one

#### Scenario: A merge and a look in one command
- **GIVEN** a session that applies a change in a Git repository
- **WHEN** one command of its merges a branch that brings another active change and prints a file of that change, and its turn ends
- **THEN** the turn's stop is in the log of the change it applies
- **AND** the other change's log gets no line

#### Scenario: A commit, a pull and a look in one command
- **GIVEN** a session that applies a change in a Git repository
- **WHEN** one command of its commits its work, pulls a commit that brings another active change and prints a file of that change, and its turn ends
- **THEN** the turn's stop is in the log of the change it applies
- **AND** the other change's log gets no line

#### Scenario: A pull and an edit in one command
- **GIVEN** a session that has worked on no change, in a Git repository
- **WHEN** one command of its pulls a commit that brings an active change and edits the proposal of that change by its path, and its turn ends
- **THEN** the change's log holds the turn's prompt, a line for `proposal.md` and the stop, and nothing else

#### Scenario: Edited by hand
- **GIVEN** a session that applies a change, in the middle of a turn
- **WHEN** the person ticks a task of another change in an editor, and the turn goes on and ends
- **THEN** the other change's log gets no line
- **AND** the turn's stop is in the log of the change that the session applies

#### Scenario: Edited by hand, then applied
- **GIVEN** a session in the middle of a turn
- **WHEN** the person ticks task 1.2 of a change that no session works on, and the session then starts the apply skill for that change by itself, ticks task 1.1 and ends its turn
- **THEN** the change's log holds the apply phase, the tick of 1.1 and the stop, and no tick of 1.2

#### Scenario: Edited by hand before another change is applied
- **GIVEN** a session that applied a change and ended its turn
- **WHEN** the person ticks a task of that change in an editor and sends `/openspec-apply-change` with another change's name, and the session first prints the `tasks.md` of the one before
- **THEN** the other change's log holds the command's prompt, the apply phase and the turn's stop
- **AND** the log of the one before gets no line

#### Scenario: Merged after an API error
- **GIVEN** a session whose last turn ended in an API error
- **WHEN** the person merges a branch that brings a change with task 1.2 ticked, and sends `/openspec-apply-change` with that change's name, and the session ticks task 1.1 and ends its turn
- **THEN** the change's log holds the turn's prompt, the apply phase, the tick of 1.1 and the stop, and nothing else

#### Scenario: Applied after the merge
- **GIVEN** a merge that brought a change with task 1.2 ticked, made by one session while another was in the middle of a turn
- **WHEN** a session then sends `/openspec-apply-change` with that change's name, ticks task 1.1 and ends its turn
- **THEN** the change's log holds the turn's prompt, the apply phase, the tick of 1.1 and the stop, and nothing else

### Requirement: Edits that the hook can't tell apart
The hook goes by the change that each session works on and by what a call names. Where that doesn't tell who made an edit, such as in the scenarios below, it MAY log the edit as another session's, or not at all. It SHALL log it once at most, and each line SHALL count the time of its own session alone.

#### Scenario: A script in a change that two sessions share
- **GIVEN** two sessions that apply the same change, each in the middle of a turn
- **WHEN** one of them ticks a task with a script whose command names no change, and both turns end
- **THEN** the change's log holds the tick once at most, as a line of either session

#### Scenario: The first edit in a change that another session works on
- **GIVEN** a session that applies a change, in the middle of a turn, and another one that works on none
- **WHEN** the other one ticks a task of that change, and the hook runs for the first one before it runs for that tick
- **THEN** the change's log holds the tick once, as a line of either session

#### Scenario: An edit that another session's command names
- **GIVEN** two sessions, each applying a change of its own in the middle of a turn
- **WHEN** the first ticks a task, and a command of the second that names the same file ends before the hook runs for the tick
- **THEN** the change's log holds the tick once, as a line of either session

#### Scenario: An edit by hand that a command names next
- **GIVEN** a session in the middle of a turn
- **WHEN** the person ticks a task of a change that no session works on, and the session's next command names that file
- **THEN** the change's log holds the tick once at most

#### Scenario: An edit by hand next to a command for another change
- **GIVEN** a session that applies a change, in the middle of a turn
- **WHEN** the person ticks a task of that change in an editor, and the session's next command edits a file of another change by its path
- **THEN** each of the two edits is logged once at most
- **AND** the turn's stop is in the log of one of the two changes

### Requirement: An archived change's log is closed
Once a change is archived, the line that records the archive SHALL be the last in its `timing.jsonl`, so that a commit made after it, in the same turn or later, holds the log as it stays. What the turn does after that line SHALL count towards the change it goes on to, or towards none.

#### Scenario: Archived and committed in one turn
- **GIVEN** a change in a Git repository
- **WHEN** a session archives the change, then commits everything, and its turn ends
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: A prompt sent while the archive's turn runs
- **GIVEN** a turn that archives a change, and a prompt to commit that the person sends before the turn ends
- **WHEN** the turn ends, and the next one commits everything and ends too
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: Another session in the same worktree
- **GIVEN** two sessions in one worktree, each in the middle of a turn
- **WHEN** one archives the change they work on and commits everything, and the other's turn ends after that
- **THEN** the change's log ends with the archive's line
- **AND** `git status` doesn't list the log

#### Scenario: The next change in the same session
- **GIVEN** a session that archived a change and spent another 30 seconds on the commit before its turn ended
- **WHEN** its next turn applies another change
- **THEN** the other change's log counts nothing of those 30 seconds

#### Scenario: Another change is being worked on
- **GIVEN** a session that applies a change, in a turn that archives another change on the way
- **WHEN** the turn goes on for 30 seconds after the archive, then ends
- **THEN** the applied change's log ends with the turn's stop, which counts those 30 seconds
- **AND** the archived change's log ends with the archive's line

#### Scenario: Archived again
- **GIVEN** an archived change that was moved back to `openspec/changes/` and worked on
- **WHEN** a session archives it again
- **THEN** its log holds the lines of that work after the first archive's line, and ends with the second archive's line

### Requirement: A committed archive stays as it is
Where a change's archive is already committed when the timing hook first finds the change archived, the hook SHALL write nothing to it, whoever archived it and wherever.

#### Scenario: A pull brings the archive
- **GIVEN** a checkout in which a change is active, and a commit made elsewhere that archives it
- **WHEN** a session pulls that commit and its turn ends
- **THEN** `git status` lists nothing in the archived change's folder

#### Scenario: Archived by hand
- **GIVEN** a change that a session worked on
- **WHEN** the person archives and commits it in a terminal, and the session then runs a turn that edits files elsewhere
- **THEN** `git status` lists nothing in the archived change's folder

#### Scenario: One command archives and commits
- **WHEN** a session starts the archive phase of a change, then archives the change and commits everything in one command
- **THEN** the change's log holds the archive phase
- **AND** `git status` doesn't list the log

#### Scenario: A project whose changes aren't in Git
- **GIVEN** a project outside Git, or one whose `.gitignore` lists `openspec/`
- **WHEN** a session archives a change
- **THEN** the change's log ends with the archive's line

### Requirement: An archive phase waits for no later change
An archive phase that a session starts while it works on no change SHALL be logged with the change that the session names next with `--change` or archives in that turn, or not at all. It SHALL NOT go to a change worked on later, nor to one that another session works on.

#### Scenario: A change no session has worked on
- **GIVEN** a worktree in which no session has worked on a change since the hook first ran there
- **WHEN** a session sends `/openspec-archive-change` without a name, archives an active change and ends its turn, and then works on another change
- **THEN** the archived change's log ends with the turn's prompt, the archive phase and the archive's line
- **AND** the other change's log holds none of them

#### Scenario: Another session at work
- **GIVEN** a session that applies a change, in the middle of a turn, and another session that has worked on none
- **WHEN** the other one sends `/openspec-archive-change` without a name and archives a second change
- **THEN** the second change's log ends with that turn's prompt, the archive phase and the archive's line
- **AND** the first change's log holds none of them

#### Scenario: A question before the archive
- **GIVEN** a session that has worked on no change
- **WHEN** it is sent `/openspec-archive-change` without a name, runs `openspec status --change` with a change's name and ends its turn with a question, and archives that change in its next turn
- **THEN** the change's log ends with the first turn's prompt, the archive phase and its stop, then the next turn's prompt and the archive's line

#### Scenario: A last tick before the archive
- **GIVEN** a session whose explore phase waits for its change
- **WHEN** it is sent `/openspec-archive-change` without a name, ticks the last task of another change, and then runs `openspec status --change` with that change's name
- **THEN** that change's log holds the turn's prompt, the tick and the archive phase, and no explore phase

#### Scenario: Two changes archived in one turn
- **GIVEN** two finished changes, one of them worked on last
- **WHEN** a session archives that one and then the other in one turn, and starts the archive skill for each without naming it
- **THEN** each change's log ends with an archive phase and the archive's line

#### Scenario: Another idea explored first
- **GIVEN** a session whose explore phase waits for its change
- **WHEN** the session archives a finished change in its next turn, and proposes the idea in the one after
- **THEN** the new change's log starts with the explore phase and holds no archive phase
- **AND** the archived change's log holds no explore phase

#### Scenario: Archived and committed while an idea waits
- **GIVEN** a session in a Git repository whose explore phase waits for its change
- **WHEN** one command of its next turn archives a finished change and commits everything, and the session proposes the idea in the turn after
- **THEN** the new change's log starts with the explore phase
- **AND** it counts nothing of the archive's turn

### Requirement: Names that aren't a change's
The timing hook SHALL NOT take `openspec/changes/archive/` for a change, nor an archived change for another whose name only ends the same.

#### Scenario: "archive" as the first word
- **GIVEN** a session that worked on a change
- **WHEN** the person sends `/openspec-archive-change archive it and commit` and the session does so
- **THEN** the change's log ends with the turn's prompt, the archive phase and the archive's line
- **AND** `openspec/changes/archive/` holds no `timing.jsonl` of its own

#### Scenario: A dropped change
- **GIVEN** an archived change `add-view` and an active change `view`
- **WHEN** a session deletes the folder of `view`
- **THEN** nothing in the folder of `add-view` changes

### Requirement: Projects without OpenSpec
In a project without an `openspec/changes` folder, the plugin SHALL write nothing, so that it can stay enabled for every project of the person's.

#### Scenario: A project without OpenSpec
- **GIVEN** the plugin is enabled and the session's project has no `openspec/changes` folder
- **WHEN** the session runs a turn that edits files
- **THEN** the plugin adds no file or folder to the project

### Requirement: A project that runs its own copy of the hook
Where the hooks in a project's `.claude/settings.json` or `.claude/settings.local.json` already run the timing hook, the plugin SHALL log nothing, so that each event gets one line. Naming the hook elsewhere in those files, as in a permission, SHALL NOT count.

#### Scenario: Both in one project
- **GIVEN** a project whose settings run its own copy of the hook, and the plugin enabled
- **WHEN** a session applies a change for one turn
- **THEN** the change's log holds that turn's prompt, phase and stop once each

#### Scenario: The copy's hooks removed
- **GIVEN** a project whose settings ran its own copy, and the plugin enabled
- **WHEN** the person removes those hooks from the settings and a session works on a change
- **THEN** the plugin logs the session's work in the change's log, after the lines already there

#### Scenario: Only a permission names the hook
- **GIVEN** a project whose settings allow a command that names the hook's script but have no hook that runs it, and the plugin enabled
- **WHEN** a session works on a change
- **THEN** the plugin logs the session's work

#### Scenario: Settings that can't be read
- **GIVEN** a project whose `.claude/settings.json` isn't valid JSON, and the plugin enabled
- **WHEN** a session works on a change
- **THEN** the plugin logs the session's work

### Requirement: The hook's files stay under `openspec/`
The timing hook SHALL keep everything it writes in a project under `openspec/`: the changes' logs in the changes' folders, and its own files in `openspec/.local/timing/`, inside the folder where the OpenSpec CLI keeps state that belongs to one machine.

#### Scenario: A project that never opened in Orca
- **GIVEN** a project with an active change and no `.orca/` folder, and the plugin enabled
- **WHEN** a session works on the change
- **THEN** the change's log gets the session's work
- **AND** the project still has no `.orca/` folder

#### Scenario: The CLI's list of changes
- **GIVEN** a project where the hook has logged work
- **WHEN** the person runs `openspec list`
- **THEN** it lists the project's changes and nothing of the hook's

### Requirement: The hook's state stays out of Git
The files that the timing hook keeps for itself in a project, unlike the changes' logs, SHALL NOT show up in Git as untracked, whatever the project's `.gitignore` says.

#### Scenario: A project that ignores nothing
- **GIVEN** a Git repository without a `.gitignore`
- **WHEN** the hook logs work on a change
- **THEN** `git status` lists the change's `timing.jsonl` as untracked
- **AND** it lists nothing under `openspec/.local/`

### Requirement: Updating from a version that kept its files elsewhere
Where a project holds the files of an earlier version of the hook, in `.orca/openspec-timing/`, the hook SHALL take them over on its first run there, so that an update loses no work that still waits to be logged. It SHALL leave everything else in `.orca/` as it is, and remove `.orca/` itself only when nothing is left in it.

#### Scenario: Exploring during an update
- **GIVEN** a session whose explore phase, kept by the earlier version, waits for a change
- **WHEN** the hook is updated and the session then creates its change
- **THEN** the change's log starts with the session's prompt and its explore phase

#### Scenario: A turn under way during an update
- **GIVEN** a turn that works on a change and started with the earlier version
- **WHEN** the hook is updated and the turn then ends
- **THEN** the change's log gets the turn's stop, with the time and tokens that the session spent since its previous line

#### Scenario: Orca's files in the same folder
- **GIVEN** a project whose `.orca/` also holds files of Orca's
- **WHEN** the hook takes its own files over
- **THEN** Orca's files are as they were

#### Scenario: Nothing else in the folder
- **GIVEN** a project whose `.orca/` holds only the hook's files
- **WHEN** the hook takes them over
- **THEN** the project has no `.orca/` folder

#### Scenario: Files that can't be moved
- **GIVEN** a project where the earlier version's files can't be moved
- **WHEN** a session works on a change
- **THEN** the change's log gets the session's work
- **AND** the earlier version's files are as they were

### Requirement: The timing plugin's version
Each release SHALL give the `openspec-timing` plugin the same version as the Orca plugin, so that Claude Code offers the release as an update.

#### Scenario: A release
- **GIVEN** both plugins at one version
- **WHEN** a release raises the Orca plugin's version
- **THEN** the `openspec-timing` plugin of that release has the new version too

#### Scenario: Versions that differ
- **WHEN** the two plugins' versions differ in a pull request
- **THEN** its checks fail and name the file that is behind

### Requirement: Asking for a change's goal
When Claude runs `openspec instructions proposal` in a project that the plugin logs, the plugin SHALL tell Claude, along with the command's output, to set `goal` in the change's `.openspec.yaml`: one sentence of at most 80 characters, in double quotes, that says what the change does, not the problem it solves. It SHALL also say to leave a goal that still fits as it is.

#### Scenario: A proposal under way
- **GIVEN** a project with an `openspec/changes` folder, the plugin enabled and no rule about goals in its `openspec/config.yaml`
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode --json`
- **THEN** Claude gets the command's output and, with it, the plugin's text on the goal
- **AND** the change's `.openspec.yaml` is as it was: only Claude writes the goal

#### Scenario: A goal that is there already
- **GIVEN** a change made with `openspec new change add-dark-mode --goal "Add a dark theme"`
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode`
- **THEN** the plugin's text says to keep a goal that still fits

#### Scenario: A command that failed
- **WHEN** Claude runs `openspec instructions proposal --change no-such-change` and the command fails
- **THEN** the plugin tells Claude nothing

#### Scenario: The log goes on
- **GIVEN** a session in which the plugin told Claude about the goal
- **WHEN** Claude writes the proposal and its turn ends
- **THEN** the change's `timing.jsonl` holds the turn's lines with their working time and tokens, as without that text

### Requirement: Nothing else told to Claude
The plugin SHALL tell Claude nothing on any other command, tool call, prompt or end of a turn. It SHALL tell Claude nothing in a project where it logs nothing: one without an `openspec/changes` folder, and one whose own settings run a copy of the hook.

#### Scenario: Another artifact
- **WHEN** Claude runs `openspec instructions design --change add-dark-mode`, or reads a `proposal.md`
- **THEN** the plugin tells Claude nothing

#### Scenario: A project without OpenSpec
- **GIVEN** the plugin is enabled and the project has no `openspec/changes` folder
- **WHEN** Claude runs any command there
- **THEN** the plugin tells Claude nothing

#### Scenario: A project with its own copy of the hook
- **GIVEN** a project whose settings run its own copy of the hook, and the plugin enabled
- **WHEN** Claude runs `openspec instructions proposal --change add-dark-mode`
- **THEN** the plugin tells Claude nothing, so that Claude is told at most once
