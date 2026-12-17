# Spec Delta

## ADDED Requirements

### Requirement: Changes without artifacts
A change without artifacts to show, such as one on a schema other than spec-driven, SHALL show no artifact strip, in the list or on its page. Its details SHALL start with its progress row, or with "No tasks yet." when it has no tasks.

#### Scenario: A change on another schema
- **GIVEN** a change on a schema other than spec-driven, with 1 of its 3 tasks checked
- **WHEN** the person shows its details
- **THEN** no artifact strip shows
- **AND** its details start with its progress row, reading "1/3 · 33%"

#### Scenario: On its page
- **GIVEN** a change on a schema other than spec-driven
- **WHEN** the person opens its page
- **THEN** no artifact strip shows under the title row

#### Scenario: Without tasks either
- **GIVEN** a change on a schema other than spec-driven, without tasks
- **WHEN** the person shows its details
- **THEN** its details show only "No tasks yet."
