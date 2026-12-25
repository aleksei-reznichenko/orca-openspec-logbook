# Spec Delta

## MODIFIED Requirements

### Requirement: Width of the lines under a title
What the header shows under a title, the facts under the title row above the tabs, and a change's goal and facts (see `change-page`), SHALL start where the title's text starts and go on, under the header's buttons too, as far as the middle of the last one, half its width before the panel's right edge. It SHALL wrap where it doesn't fit.

#### Scenario: Facts of a worktree
- **GIVEN** a panel 280px wide and a worktree whose facts don't fit on one line
- **WHEN** the Active tab shows
- **THEN** the facts take two lines from the panel's left edge, both of which can run under the header's buttons, up to the middle of the last one
- **AND** the title, its badge and the header's buttons stay on the first line

#### Scenario: A change's page
- **GIVEN** the page of a change with a goal
- **WHEN** the page shows
- **THEN** the goal and the facts start under the change's name, not under the back button, and go on to under the middle of the header's last button
