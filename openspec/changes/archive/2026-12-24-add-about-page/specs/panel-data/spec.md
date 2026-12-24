# Spec Delta

## MODIFIED Requirements

### Requirement: Data switch
Among the developer tools (see "Developer tools"), the header SHALL show an icon-only data switch right before the Refresh button. Pressing it SHALL switch the Changes view, under the About page, which stays, between the sample changes and the focused worktree's. The switch SHALL be filled while the worktree's changes are the ones that show. Its tooltip and accessible name SHALL say which changes a press shows.

#### Scenario: Switching to the worktree's changes
- **GIVEN** the sample changes show
- **WHEN** the person presses the data switch
- **THEN** the data switch is filled, and the About page stays
- **AND** once the person leaves that page, the Changes view shows the focused worktree's changes

#### Scenario: Switching back
- **GIVEN** the worktree's changes show
- **WHEN** the person presses the data switch
- **THEN** the data switch is no longer filled
- **AND** once the person leaves the About page, the Changes view lists the sample changes

#### Scenario: The switch's name
- **GIVEN** the sample changes show
- **WHEN** the person points at or focuses the data switch
- **THEN** its tooltip and accessible name read "Show this worktree's changes"
- **AND** once the person presses it, they read "Show sample changes"

#### Scenario: Next to Refresh
- **WHEN** the header shows the data switch
- **THEN** the data switch comes directly before the Refresh button, or before the busy indicator that takes the button's place during a reload

### Requirement: Developer tools
While the plugin runs under `pnpm run dev`, and only then, the panel SHALL have its developer tools: the data switch and the component gallery's switch, in the header of the About page and of no other. While that page is visible, the tools SHALL appear or go within a few seconds of that command starting or ending.

#### Scenario: Under `pnpm run dev`
- **GIVEN** `pnpm run dev` runs
- **WHEN** the About page shows (see `about-page`)
- **THEN** the header shows the component gallery's switch and the data switch, before the Refresh button

#### Scenario: Off the About page
- **GIVEN** `pnpm run dev` runs
- **WHEN** a tab, a change's page or the component gallery shows
- **THEN** the header shows neither switch

#### Scenario: Without `pnpm run dev`
- **GIVEN** the plugin was installed in Orca, or loaded without `pnpm run dev`
- **WHEN** the About page shows
- **THEN** the header shows neither the data switch nor the component gallery's switch

#### Scenario: The command ends while the panel shows
- **GIVEN** the About page shows the developer tools
- **WHEN** `pnpm run dev` ends
- **THEN** within a few seconds the header no longer shows them

### Requirement: Remembered data choice
While the plugin runs under `pnpm run dev`, the panel SHALL show the sample changes until the person first presses the data switch. From then on it SHALL open on whichever changes the person chose last, across panel reloads and Orca restarts. Without that command, the panel SHALL show the focused worktree's changes.

#### Scenario: First show
- **GIVEN** the person has never pressed the data switch
- **WHEN** the panel is shown
- **THEN** the Changes view lists the sample changes

#### Scenario: After a restart
- **GIVEN** the person switched to the worktree's changes
- **WHEN** Orca restarts and the panel is shown again
- **THEN** the Changes view shows the worktree's changes

#### Scenario: Back to the sample changes
- **GIVEN** the person switched to the worktree's changes and then back to the sample changes
- **WHEN** the panel reloads
- **THEN** the Changes view lists the sample changes

#### Scenario: No data switch
- **GIVEN** the sample changes show and `pnpm run dev` ends, or the plugin was installed in Orca
- **WHEN** the panel learns that its developer tools are gone
- **THEN** the Changes view shows the focused worktree's changes

### Requirement: Switching keeps each set's page
After a press on the data switch, leaving the About page SHALL show the other changes with the change's page left open for them, if any, and the Changes view otherwise. The page that showed before the switch SHALL show again when the person switches back.

#### Scenario: Switching from a page
- **GIVEN** the person opened the About page from the page of the sample change "add-data-worker", and no page was left open for the worktree's changes
- **WHEN** they press the data switch and leave the About page
- **THEN** the Changes view shows the worktree's changes, and not the page of "add-data-worker"
- **AND** switching back on the About page and leaving it shows the page of "add-data-worker" again
