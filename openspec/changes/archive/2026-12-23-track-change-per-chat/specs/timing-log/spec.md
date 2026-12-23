# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
