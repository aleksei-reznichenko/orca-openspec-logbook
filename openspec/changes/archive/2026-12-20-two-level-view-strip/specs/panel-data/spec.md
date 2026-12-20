## MODIFIED Requirements

### Requirement: Reading the worktree's changes
While the worktree's changes show, the Active tab SHALL list one change per folder in the focused worktree's `openspec/changes` folder, leaving out `archive`, each named after its folder. A change's task counts, groups and tasks SHALL come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema.

#### Scenario: Active changes only
- **GIVEN** the focused worktree's `openspec/changes` folder holds the folders `add-data-worker`, `update-readme` and `archive`
- **WHEN** the worktree's changes show
- **THEN** the Active tab lists "add-data-worker" and "update-readme"
- **AND** it lists nothing from `archive`

#### Scenario: Task counts
- **GIVEN** a change whose `tasks.md` holds the tasks `- [x] 1.1`, `- [X] 1.2`, `- [ ] 2.1` and `- [~] 2.2`
- **WHEN** its row is shown
- **THEN** its count reads "2/4", as `openspec list` counts them

#### Scenario: Groups from headings
- **GIVEN** a change whose `tasks.md` has the headings "## 1. Worker entry" and "## 2. Load changes", each followed by its tasks
- **WHEN** the person shows the change's details
- **THEN** its groups are "1. Worker entry" and "2. Load changes", each with the tasks under its heading

#### Scenario: Artifacts still to write
- **GIVEN** a change folder with `proposal.md` and `design.md`, but no spec files and no `tasks.md`
- **WHEN** the person shows the change's details and presses "Artifacts"
- **THEN** the Specs entry of its Artifacts row is enabled, as a ready artifact's is
- **AND** the Tasks entry is disabled, as a blocked artifact's is

#### Scenario: Specs skipped
- **GIVEN** a change whose `.openspec.yaml` sets `skip_specs: true`, with `proposal.md` and `design.md` and no spec files
- **WHEN** the person shows the change's details and presses "Artifacts"
- **THEN** the Specs entry of its Artifacts row is disabled, as a skipped artifact's is
- **AND** the Tasks entry is enabled, since a skipped artifact blocks nothing

#### Scenario: A change without a task list
- **GIVEN** a change folder that holds only `proposal.md`
- **WHEN** its row is shown
- **THEN** the row shows no count, as for any change without tasks

### Requirement: Reading one change's time
The panel SHALL read a change's time breakdown on its own, from the timing log in that change's folder of the focused worktree, active or archived, reading no other folder. A change the worktree doesn't hold, or one without a log, SHALL read as no breakdown. The sample changes SHALL give their own breakdowns without reading the worktree.

#### Scenario: An archived change
- **GIVEN** the archived change `2026-12-20-add-change-views` with a timing log
- **WHEN** its time breakdown is read
- **THEN** it comes from `openspec/changes/archive/2026-12-20-add-change-views/timing.jsonl`

#### Scenario: A name outside the changes
- **GIVEN** a request for the time of a change named `../specs`
- **WHEN** it is read
- **THEN** it reads as no breakdown, and no file outside the changes' folders is read

#### Scenario: Sample changes
- **GIVEN** the sample changes show, and the sample change "show-change-time" has a busy time
- **WHEN** its Spent view shows
- **THEN** its time tree shows, and the worktree isn't read
