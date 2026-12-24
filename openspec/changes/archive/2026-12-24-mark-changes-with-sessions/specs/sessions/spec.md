# Spec Delta

## MODIFIED Requirements

### Requirement: Status of an open session
An open session's row SHALL start with a mark and end with its status in words: "working" with a blue dot while its agent works, "needs you" with an orange dot while it waits for the person, and "idle" with a gray dot once it is done with its turn. All three dots SHALL be filled. The first two move (see "Blinking mark" and "Pulsing mark"), and the gray one SHALL be as small as the blue one at its smallest.

#### Scenario: An agent finishes its turn
- **GIVEN** a session whose row ends with "working"
- **WHEN** its agent finishes its turn
- **THEN** the row ends with "idle", after a filled, small gray dot

#### Scenario: An agent asks for permission
- **GIVEN** a session whose row ends with "working"
- **WHEN** its agent asks the person to allow a command
- **THEN** the row ends with "needs you", after an orange dot

#### Scenario: Three sessions in the heading
- **GIVEN** three open sessions, one that needs the person, one working and one idle
- **WHEN** the footer shows
- **THEN** its heading ends with an orange dot, a blue one and a small gray one, their middles evenly spaced on one line

### Requirement: Pulsing mark
While a session's agent works, its blue mark SHALL pulse, on its row and in the heading alike: the full dot for a second, then a smaller one around the same middle for the next, in step with the marks that blink. Nothing around it SHALL move meanwhile. It SHALL stop as soon as the panel learns that the agent no longer works. An idle session's mark SHALL stay as it is.

#### Scenario: A session works
- **GIVEN** an open session whose agent works
- **WHEN** a few seconds pass
- **THEN** its blue dot, on its row and in the heading, shrinks and grows back, a second each
- **AND** its title stays where it starts

#### Scenario: The agent is done
- **GIVEN** a session's mark pulses
- **WHEN** its agent finishes its turn
- **THEN** its mark is a steady gray dot, as small as the blue one was at its smallest and around the same middle
