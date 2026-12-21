## ADDED Requirements

### Requirement: Title row above the tabs
While the tabs show, the panel SHALL show a title row between the header and the tabs: the focused worktree's name, or its branch when it has no name of its own, or "Sample changes" while the sample changes show, then a "Workspace" badge. The name and the badge SHALL stay on one line: a long name SHALL be shortened with an ellipsis, with the badge kept in view right after it. While the worktree's changes show and no worktree is known, there SHALL be no title row.

#### Scenario: A worktree's changes
- **GIVEN** Orca focuses the worktree "open-change-view" and its changes show
- **WHEN** the Active tab shows
- **THEN** the row between the header and the tabs reads "open-change-view", then a "Workspace" badge

#### Scenario: The sample changes
- **GIVEN** the sample changes show
- **WHEN** the Active tab shows
- **THEN** the title row reads "Sample changes", then a "Workspace" badge

#### Scenario: A long name
- **GIVEN** a worktree whose name is longer than the title row has room for
- **WHEN** its changes show
- **THEN** the name is shortened with an ellipsis on a single line
- **AND** the "Workspace" badge shows in full right after it

#### Scenario: No worktree known
- **GIVEN** the worktree's changes show and Orca hasn't named a focused worktree yet
- **WHEN** the panel shows
- **THEN** there is no title row, and the tabs come right under the header

### Requirement: Facts under the title row
Under the title row's name and badge, the panel SHALL show a muted line of facts, apart by " · ": the focused worktree's branch where the title shows another name, how many changes are active once read, how many are archived once the archive is read, then when the changes were last synced, or the sample changes loaded (see `panel-data`). A fact the panel doesn't know yet SHALL be left out; with none, there SHALL be no line.

#### Scenario: A worktree whose archive hasn't been read
- **GIVEN** Orca focuses the worktree "open-change-view", on the branch "aleksei/open-change-view", with 2 active changes
- **AND** the panel read them at 14:32 and hasn't read the archive yet
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "Branch aleksei/open-change-view · 2 active · synced 14:32"

#### Scenario: The archive read
- **GIVEN** that worktree has 25 archived changes
- **WHEN** the person opens the Archived tab and the archive is read
- **THEN** the line reads "Branch aleksei/open-change-view · 2 active · 25 archived · synced 14:32", where 14:32 is when the active changes were last synced

#### Scenario: A worktree named after its branch
- **GIVEN** the focused worktree has no name of its own, so the title shows its branch "main"
- **WHEN** its changes show
- **THEN** the line under the title doesn't name the branch again

#### Scenario: The sample changes
- **GIVEN** the sample changes show, 5 active and 4 archived, loaded at 11:53
- **WHEN** the Active tab shows
- **THEN** the line under the title reads "5 active · 4 archived · loaded 11:53", with no branch
