# Spec Delta

## ADDED Requirements

### Requirement: Footer of the Spent view
A change's Spent view SHALL end, under its phases, with a footer: a divider across the view, then the branches "Models", "Tokens" and "Wall time", in that order. Each SHALL be drawn as a phase is, its chevron in the phases' chevrons' column, named "Expand <branch>" or "Collapse <branch>", and its rows as items, each starting with a muted bullet. A branch SHALL be collapsed until the person opens it. Models and Tokens SHALL not show for a change whose log records no requests.

#### Scenario: Shown for the first time
- **GIVEN** a change whose log records requests, and whose Spent view never showed
- **WHEN** the person shows its Spent view
- **THEN** a divider across the view follows its last phase
- **AND** "Models", "Tokens" and "Wall time" follow the divider, in that order, all collapsed

#### Scenario: No requests recorded
- **GIVEN** a change whose log records no requests
- **WHEN** its Spent view shows
- **THEN** its footer holds "Wall time" alone

#### Scenario: Expanding every phase
- **GIVEN** a change's Spent view, its footer's branches collapsed
- **WHEN** the person presses "Expand all phases"
- **THEN** every phase with items is open, and the footer's branches are still collapsed

### Requirement: Remembered footer choices
The branches of a Spent view's footer that the person opened or collapsed SHALL be remembered for each change as its phases are (see "Remembered phase choices"): when the panel is hidden and shown again and after Orca restarts, separately for the sample changes and each worktree, shared by the change's row and its page, and forgotten with the change's other choices.

#### Scenario: Hidden and shown again
- **GIVEN** the person opened "Models" in a change's Spent view
- **WHEN** the panel is hidden and shown again
- **THEN** "Models" is still open, and "Tokens" and "Wall time" collapsed

#### Scenario: On the page
- **GIVEN** the person opened "Tokens" for "add-data-worker" in the list
- **WHEN** the person opens its page and shows its Spent view
- **THEN** "Tokens" is open there too

### Requirement: Models in the Spent view
"Models" SHALL hold a row for each model, effort and speed the change's requests ran on, the most output tokens first, then the most requests. A row SHALL show the model's family and version, its effort and, for fast mode, "fast", then, muted after a dot, how many requests.

#### Scenario: Two models
- **GIVEN** a change whose log records 40 requests on `claude-opus-5-5` at high effort, with 100,000 output tokens, and 223 on `claude-fable-5-2` at max effort, with 300,000
- **WHEN** the person opens "Models"
- **THEN** the first row under it reads "Fable 5.2 max · 223 requests" and the second "Opus 5.5 high · 40 requests"

#### Scenario: Fast mode
- **GIVEN** a change whose log records one request on `claude-opus-5-5` at high effort in fast mode
- **WHEN** the person opens "Models"
- **THEN** a row reads "Opus 5.5 high fast · 1 request"

#### Scenario: A model of another form
- **GIVEN** a change whose log records requests on a model named `local-model`, at no effort
- **WHEN** the person opens "Models"
- **THEN** its row starts with "local-model"

### Requirement: Models by output tokens
While a Spent view shows busy times (see "Spent view's measure"), which the log doesn't record by model, "Models" SHALL show output tokens in their place: "output tokens" after its name, muted after a dot, and the change's at its end, and each of its rows ending with its own, muted, and a line filled to its share of them, named "<share>% of the output tokens".

#### Scenario: Two models
- **GIVEN** rows show busy times, and a change with 300,000 output tokens on Fable at max effort and 100,000 on Opus at high effort
- **WHEN** "Models" is open
- **THEN** its row reads "Models · output tokens" and ends with "400k"
- **AND** the Fable row ends with "300k" and a line filled to 75%, and the Opus one with "100k" and a line filled to 25%

### Requirement: Models by cost
While a Spent view shows costs (see "Spent view's measure"), "Models" SHALL read alone, with nothing after it, and end with the cost of the change's requests that can be priced. Each of its rows SHALL end with its cost and a line filled to its share of that, named "<share>% of the cost", or with nothing when its requests can't be priced.

#### Scenario: One that can't be priced
- **GIVEN** rows show costs, and a change whose requests cost $12 on Fable at max effort and $2 on Opus at high effort, and ran on Opus in fast mode too
- **WHEN** "Models" is open
- **THEN** its row reads "Models" and ends with "$14"
- **AND** the Fable row ends with "$12" and a line filled to 86%, and the Opus one with "$2" and a line filled to 14%
- **AND** the fast mode row ends with nothing

### Requirement: Tokens in the Spent view
"Tokens" SHALL split the cost of the change's requests that can be priced by kind of token: cache reads, cache writes, thinking, answers, which are the output but for the thinking, and input. It SHALL end with that cost, and hold a row for each kind, the most costly first: its name, its token count, muted after a dot, its cost, and a line filled to its share, named "<share>% of the cost". It SHALL show costs while rows show busy times too. A kind under 0.5% of the whole SHALL not show.

#### Scenario: Kinds by cost
- **GIVEN** rows show busy times, and a change whose requests, all on a model priced per million tokens at $20 for output, $0.20 for cache reads, $8 for cache writes and $4 for input, record 30,000 output tokens, 20,000 of them thinking, 1,000,000 read from the cache, 50,000 written to it and 400 of input
- **WHEN** the person opens "Tokens"
- **THEN** its row ends with "$1"
- **AND** its rows read "Cache writes · 50k", "Thinking · 20k", "Cache reads · 1M" and "Answers · 10k", and end with "$0.40", "$0.40", "$0.20" and "$0.20"
- **AND** no row shows for the input

#### Scenario: Nothing priced
- **GIVEN** a change none of whose requests can be priced, which record 60,000 tokens read from the cache, 10,000 written to it and 30,000 of output, 20,000 of them thinking
- **WHEN** the person opens "Tokens"
- **THEN** its row ends with "100k"
- **AND** its first row reads "Cache reads", with nothing after it, and ends with "60k" and a line filled to 60%, named "60% of the tokens"

### Requirement: Footer shares alone
While rows show nothing at their end, each row under the footer's branches SHALL end with its share in whole percent in place of its amount, then its line. "Models" SHALL then end with the model family and effort that ran most and "+<n>" for the n others, as "What a Spent row's requests ran on" says, "Tokens" with nothing, and "Wall time" with its time, as always.

#### Scenario: Shares
- **GIVEN** rows show nothing, and a change with 71% of its output tokens on Opus at high effort and the rest on two other models, each at max effort
- **WHEN** its Spent view shows, with "Models" open
- **THEN** the "Models" row ends with "Opus high +2"
- **AND** the first row under it ends with "71%" and a line filled to 71%

### Requirement: Wall time by phase
"Wall time" SHALL hold a row for each phase of the change's time breakdown, in its order: the phase's name, its busy time and "busy", muted after a dot, then its wall time (see panel-data's "A phase's wall time"), muted, and a line filled to its share of the change's wall time, named "<share>% of the wall time".

#### Scenario: Three phases
- **GIVEN** rows show busy times, and a change with a wall time of 59 minutes, whose explore phase has 5 minutes of busy time and 26 of wall time, apply 24 and 28, and verify 3 and 5
- **WHEN** the person opens "Wall time"
- **THEN** its rows read "Explore · 5m busy", "Apply · 24m busy" and "Verify · 3m busy"
- **AND** they end with "26m", "28m" and "5m", and lines filled to 44%, 47% and 8%

### Requirement: Token counts in words
A count of tokens SHALL read in at most three digits: whole under a thousand, in whole thousands with "k" under a million, and from a million on in millions with "M", with one decimal under ten million unless it is 0.

#### Scenario: Counts
- **GIVEN** counts of 940, 34,259, 999,600, 1,492,100, 2,000,000 and 12,345,678 tokens
- **WHEN** the panel shows them
- **THEN** they read "940", "34k", "1M", "1.5M", "2M" and "12M"

## MODIFIED Requirements

### Requirement: Spent view
A change's Spent view SHALL show, under its artifact strip, a row for each phase of the change's time breakdown (see panel-data's "A change's time breakdown"), in its order, then its footer (see "Footer of the Spent view"). An open phase SHALL list its items under its row. The rows SHALL be drawn as the task groups and tasks are: a phase like a group, with a chevron and a guide while open, and an item like a task, its mark where its phase's name starts.

#### Scenario: Phases in order
- **GIVEN** a change whose log started explore, then apply, then verify
- **WHEN** the person shows its Spent view
- **THEN** rows for "Explore", "Apply" and "Verify" show first, in that order, then the footer

#### Scenario: An open phase
- **GIVEN** a change whose apply phase holds tasks 1.1 and 1.2, and whose apply phase is open
- **WHEN** its Spent view shows
- **THEN** rows for tasks 1.1 and 1.2 show under the "Apply" row
- **AND** a guide runs under the phase's chevron to the end of task 1.2's row
- **AND** each task's mark starts where "Apply" starts

#### Scenario: Lines before the first phase
- **GIVEN** a change whose log holds lines before its first phase started
- **WHEN** its Spent view shows
- **THEN** a phase row "Before a phase" shows first

### Requirement: Spent items
An item that ticks a task SHALL show the done mark, the task's number, muted, and its text's first line, as a task row does. An item that writes an artifact SHALL show a muted bullet, its file and, muted after a dot, how it was written. A phase with time left after its last item SHALL end with "After the last of these", muted, without a mark. A task ticked in the same edit as the one before it SHALL show "with <number>", muted, in place of its amount and line.

#### Scenario: A task item
- **GIVEN** an apply phase whose item ticks task 2.1, "Add the Spent view's rows", done
- **WHEN** the phase is open
- **THEN** its row shows a filled dot in the success color, "2.1", muted, and "Add the Spent view's rows"

#### Scenario: An artifact item
- **GIVEN** an explore phase whose first item created `proposal.md` and whose second edited `design.md`
- **WHEN** the phase is open
- **THEN** its first row shows a muted bullet, "proposal.md" and "created", muted
- **AND** its second row shows a muted bullet, "design.md" and "edited", muted

#### Scenario: Time after the last item
- **GIVEN** an apply phase with 1 minute 11 seconds of busy time after its last task was ticked, and rows showing busy times
- **WHEN** the phase is open
- **THEN** its last row reads "After the last of these", muted, and ends with "1m"

#### Scenario: Ticked in the same edit
- **GIVEN** an apply phase whose tasks 1.2 and 1.3 were ticked in one edit, and rows showing busy times
- **WHEN** the phase is open
- **THEN** task 1.2's row ends with its amount and line
- **AND** task 1.3's row ends with "with 1.2", muted, and no line

### Requirement: Dividers under open groups and phases
An open group, and an open phase or footer branch of a Spent view, SHALL end with a divider, as a change's details do (see "Details divider"), with the same space around it. Where another divider follows it, it SHALL draw none, so two dividers never stand together: an open group or "Wall time" that is the last of a change's details, which end with the change's own, and an open phase that is the last, which the footer's divider follows.

#### Scenario: An open group
- **GIVEN** a change whose details show two groups, the first one open
- **WHEN** the list is shown
- **THEN** a divider follows the first group's last task, before the second group's row

#### Scenario: The last group
- **GIVEN** a change whose details show two groups, the second one open
- **WHEN** the list is shown
- **THEN** one divider follows the second group's last task: the one that ends the change's details

#### Scenario: An open phase
- **GIVEN** a change's Spent view, its apply phase open and followed by verify
- **WHEN** it shows
- **THEN** a divider follows apply's last item

#### Scenario: The last phase
- **GIVEN** a change's Spent view, its last phase open
- **WHEN** it shows
- **THEN** one divider follows that phase's last item: the footer's

#### Scenario: The wall time open in the list
- **GIVEN** a change's Spent view in the list, "Wall time" open in its footer
- **WHEN** it shows
- **THEN** one divider follows the last phase's row under "Wall time": the one that ends the change's details

### Requirement: Wall time in the Spent view
A change's Spent view SHALL end with a row for its wall time (see panel-data's "A change's wall time"), a branch of its footer (see "Footer of the Spent view"): "Wall time", then, muted after a dot, its busy time's share of it in whole percent and "busy", and at its end the time, muted, with no line, whatever rows show at their end. The share SHALL pass 100% when sessions that worked at once add up to more. A wall time of nothing SHALL show no share.

#### Scenario: The last row
- **GIVEN** a change whose log's first and last lines are 59 minutes apart, with 32 minutes of busy time, its phases and its footer's branches all collapsed
- **WHEN** its Spent view shows
- **THEN** its last row reads "Wall time · 54% busy" and ends with "59m"

#### Scenario: Sessions at once
- **GIVEN** a change with a wall time of 60 minutes and 90 minutes of busy time
- **WHEN** its Spent view shows
- **THEN** its wall time's row reads "Wall time · 150% busy" and ends with "1h 00m"

#### Scenario: A log of one moment
- **GIVEN** a change whose log's lines all have the same time
- **WHEN** its Spent view shows
- **THEN** its wall time's row reads "Wall time" and ends with "0m"

## REMOVED Requirements

### Requirement: Artifact item marks
**Reason**: The mark repeated what the row says in words, "created" or "edited", after the file's name, and "+", "~" and "◇" had to be learned.
**Migration**: None. Every artifact item starts with a muted bullet (see "Spent items"), and how it was written still follows its name.
