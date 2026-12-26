# Spec Delta

## ADDED Requirements

### Requirement: A workspace's note
A workspace's note SHALL be the first paragraph of its Notes field in Orca: the text up to the first blank line, without blank lines before it. It SHALL show as it is written, with any signs of Markdown. Its line breaks and runs of spaces SHALL read as one space. A field that is empty or holds only blank lines SHALL give no note.

#### Scenario: One line
- **GIVEN** the Notes field reads "Payment retries"
- **WHEN** the panel shows the workspace
- **THEN** its note is "Payment retries"

#### Scenario: Several paragraphs
- **GIVEN** the Notes field holds a paragraph of two lines, "Retry failed payments" and "with a growing delay", a blank line, and "Use the mock bank."
- **WHEN** the panel shows the workspace
- **THEN** its note is "Retry failed payments with a growing delay"

#### Scenario: Markdown as it is written
- **GIVEN** the Notes field reads "Retry **failed** payments, see [the issue](https://example.com/12)"
- **WHEN** the panel shows the workspace
- **THEN** its note is that text, with its asterisks, brackets and address

#### Scenario: A heading first
- **GIVEN** the Notes field holds "# Payment bug", a blank line, and "Retry failed payments."
- **WHEN** the panel shows the workspace
- **THEN** its note is "# Payment bug"

#### Scenario: A list first
- **GIVEN** the Notes field holds the lines "- [ ] Retry failed payments" and "- [ ] Log each retry"
- **WHEN** the panel shows the workspace
- **THEN** its note is "- [ ] Retry failed payments - [ ] Log each retry"

#### Scenario: Nothing to show
- **GIVEN** the Notes field is empty, or holds only blank lines
- **WHEN** the panel shows the workspace
- **THEN** the workspace has no note

### Requirement: Length of a note
The panel SHALL show a note of up to 300 characters whole, and a longer one cut to 300, the last of them an ellipsis. A Notes field of any length SHALL not keep the panel from updating.

#### Scenario: A long first paragraph
- **GIVEN** the first paragraph of the Notes field has 20,000 characters
- **WHEN** the panel shows the workspace
- **THEN** its note is the first 299 characters or, where a space comes last, one fewer, and "…"
- **AND** the panel goes on updating

### Requirement: Keeping a note current
While the worktree's changes show and the tabs with them, the panel SHALL read the focused workspace's note when it opens, within a second of becoming visible or of a change's page closing, on Refresh, and every 5 seconds after that, showing no busy indicator for it but Refresh's own, which SHALL wait for it for 2 seconds at most. It SHALL not read it while the panel is hidden, while the sample changes show, or while no tabs show.

#### Scenario: A note edited while the panel shows
- **GIVEN** the Active tab shows a workspace with the note "Payment retries"
- **WHEN** the person changes the Notes field to "Payment retries, done" and 5 seconds pass
- **THEN** the header shows "Payment retries, done"
- **AND** neither the Refresh button nor the list was replaced by a busy indicator meanwhile

#### Scenario: A note cleared
- **GIVEN** the Active tab shows a workspace with a note
- **WHEN** the person empties the Notes field and 5 seconds pass
- **THEN** the note is gone, and the facts show right under the workspace's name

#### Scenario: Refresh
- **GIVEN** the person changed the Notes field a second ago, and Orca gives the note at once
- **WHEN** they press Refresh
- **THEN** the header shows the new note once the reload finishes

#### Scenario: Refresh while Orca is slow
- **GIVEN** Orca takes 5 seconds to give the note, and the changes are read at once
- **WHEN** the person presses Refresh
- **THEN** the Refresh button is back 2 seconds later
- **AND** the new note shows once Orca has given it

#### Scenario: A hidden panel
- **GIVEN** the panel is hidden
- **WHEN** 5 seconds pass
- **THEN** the panel doesn't read the note

#### Scenario: Shown soon after it opened hidden
- **GIVEN** the panel opened hidden
- **WHEN** it shows for the first time, however soon
- **THEN** the note shows within a second or as soon as Orca gives it

#### Scenario: Back from a change's page
- **GIVEN** a change's page shows, and the Notes field changed since it opened
- **WHEN** the person goes back to the tabs
- **THEN** the note last read shows at once, and the new one within a second or as soon as Orca gives it

### Requirement: Another workspace's note
The panel SHALL show only the note of the workspace whose name it shows. When Orca focuses another workspace, the note of the one before SHALL go with its name, and an answer that comes late, or for a workspace other than the one the panel follows, SHALL change nothing it shows.

#### Scenario: Another workspace focused
- **GIVEN** the header shows "OSLB-6" with the note "Payment retries"
- **WHEN** Orca focuses the workspace "main", which has no note
- **THEN** the header shows "main" with its facts, and "Payment retries" at no time under it

#### Scenario: A late answer
- **GIVEN** a read of the note of "OSLB-6" is running
- **WHEN** Orca focuses "main" and the read finishes after that
- **THEN** the note of "OSLB-6" doesn't show under "main"

#### Scenario: Another branch in the same workspace
- **GIVEN** the header shows "OSLB-6" with the note "Payment retries"
- **WHEN** the person switches that workspace to another branch, or renames it
- **THEN** "Payment retries" stays under its name, also where the next read of it fails

### Requirement: A note that can't be read
When a read of a workspace's note fails, the panel SHALL keep the note it last read of that workspace, or show none where it has read none. It SHALL show no warning, and nothing else that it shows SHALL wait for the note or change. It SHALL ask for no note of a workspace on another machine.

#### Scenario: No way to read it
- **GIVEN** Orca's own command can't be found, or knows no notes
- **WHEN** the Active tab shows
- **THEN** the workspace's name, its facts and its changes show as for a workspace without a note, with no warning

#### Scenario: One failed read
- **GIVEN** the header shows the note "Payment retries"
- **WHEN** the next read of it fails
- **THEN** "Payment retries" still shows

#### Scenario: A slow read
- **GIVEN** Orca takes several seconds to give the note
- **WHEN** the panel opens
- **THEN** the changes show as soon as they are read, and the note comes under the name once it is there

#### Scenario: A workspace on another machine
- **GIVEN** Orca focuses a workspace on another machine, such as one reached over SSH
- **WHEN** the Active tab shows
- **THEN** its name shows without a note
