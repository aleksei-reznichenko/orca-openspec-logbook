# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Time and cost of a session's change
While the lists' rows show their tasks, and busy times or costs, as the button in the "Spent" cell sets, a session's change that isn't archived SHALL show its own before its task count, as its row in the list does: the whole change's, not the session's share. A change without a timing log's time or cost SHALL show its count alone.

#### Scenario: Rows show costs
- **GIVEN** a session worked on "add-session-footer", which cost $19 so far and has 11 of 15 tasks done
- **WHEN** the person has the rows show costs
- **THEN** the change's row under the session ends with "$19 · 11/15" and its progress line

#### Scenario: Rows show neither
- **WHEN** the person has the rows show neither times nor costs
- **THEN** the change's row under the session ends with "11/15" and its progress line
