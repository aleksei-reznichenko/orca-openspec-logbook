# Spec Delta

## ADDED Requirements

### Requirement: Session's dot on a change's row
While an open session of the focused worktree is on an active change, that change's row on the Active tab SHALL show the session's dot: the one that starts its row in the Sessions footer, blue, orange or gray, moving in step with it. The dot SHALL show whether or not the footer is collapsed, and SHALL change and go when the footer's does. An archived change's row SHALL show none.

#### Scenario: An agent works
- **GIVEN** the Active tab lists "add-session-footer" and "tidy-up", and an open session whose agent works is on "add-session-footer"
- **WHEN** a few seconds pass
- **THEN** the row of "add-session-footer" shows a blue dot that shrinks and grows back, a second each, in step with the session's in the footer
- **AND** the row of "tidy-up" shows none

#### Scenario: An agent asks for permission
- **GIVEN** a change's row shows a blue dot
- **WHEN** that session's agent asks the person to allow a command
- **THEN** within a second the row's dot is orange and blinks

#### Scenario: An agent finishes its turn
- **GIVEN** a change's row shows a blue dot
- **WHEN** that session's agent finishes its turn
- **THEN** within a second the row shows a small gray dot, which doesn't move

#### Scenario: The footer is collapsed
- **GIVEN** a change's row shows a session's dot
- **WHEN** the person collapses the Sessions footer
- **THEN** the row still shows the dot

#### Scenario: The session is closed
- **GIVEN** a change's row shows the dot of the only session on it
- **WHEN** the person closes that session's terminal
- **THEN** within 5 seconds the row shows no dot

#### Scenario: Another worktree focused
- **GIVEN** a change's row shows a session's dot
- **WHEN** Orca focuses another worktree
- **THEN** no row shows a dot until the sessions of that worktree are read

#### Scenario: The Archived tab
- **GIVEN** an open session just archived the change "tidy-up"
- **WHEN** the person shows the Archived tab
- **THEN** the row of "tidy-up" shows no dot

#### Scenario: Sample changes
- **WHEN** the sample changes show
- **THEN** the dots of the sample sessions stand on the rows of the sample changes they are on

### Requirement: The change a session is on
A session SHALL count as being on one change at most: the one whose timing log it wrote to last. The other changes it worked on SHALL show no dot for it, though the footer lists them under it. A session that wrote last to an archived change's log, or to none, SHALL be on no active change.

#### Scenario: A session that moved on
- **GIVEN** a session that worked on "add-about-page" and then started on "add-session-footer", both active
- **WHEN** the Active tab shows
- **THEN** the row of "add-session-footer" shows its dot, and that of "add-about-page" none

#### Scenario: A session that archived its change
- **GIVEN** a session that worked on "tidy-up", went on to "add-about-page" and archived that one
- **WHEN** the Active tab shows
- **THEN** no row shows a dot for that session, that of "tidy-up" neither

#### Scenario: A session without a logged change
- **GIVEN** an open session that explores an idea with no change yet, and one of an agent other than Claude Code
- **WHEN** the Active tab shows
- **THEN** no row shows a dot for either

### Requirement: Several sessions on one change
With several open sessions on one change, its row SHALL show one dot: that of a session that needs the person, or without one, of a session whose agent works, or else of an idle one.

#### Scenario: One works and one waits
- **GIVEN** two open sessions on "add-session-footer", one working and one waiting for the person to allow a command
- **WHEN** the Active tab shows
- **THEN** its row shows one dot, orange and blinking

#### Scenario: The person answers
- **GIVEN** that orange dot
- **WHEN** the person answers and that session's agent works on
- **THEN** the row's dot is blue

### Requirement: Place of a session's dot
The dot SHALL stand right after the change's name. Names SHALL start at the same place with a dot and without one. A name too long for its row SHALL end in an ellipsis before the dot, and the dot, the amount, the count and its progress line SHALL keep their full width. Nothing in the row SHALL move as the dot pulses or blinks, or as its session's status changes.

#### Scenario: A short name
- **GIVEN** two changes, one with a session on it, whose names fit in their rows
- **WHEN** the Active tab shows
- **THEN** both names start at the same place, and the dot stands right after the name it belongs to
- **AND** both counts' progress lines still line up at the right edge

#### Scenario: A long name in a narrow panel
- **GIVEN** a panel 220 px wide, and a session on a change whose name is longer than its row has room for
- **WHEN** the Active tab shows
- **THEN** the name ends in an ellipsis, then come the dot and the change's whole count with its progress line

#### Scenario: From one status to the next
- **GIVEN** a change whose name ends in an ellipsis before a session's dot
- **WHEN** the session's agent finishes its turn, and later starts its next one
- **THEN** the name is shortened at the same place throughout
