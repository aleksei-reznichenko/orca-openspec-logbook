# Spec Delta

## ADDED Requirements

### Requirement: Goal under a change's name
A change's page SHALL show the change's goal in the header, under its name and badge, muted and in smaller text than the name, and its facts right after the goal in the same paragraph, apart by " · ". The goal SHALL show in full, going on to further lines where it doesn't fit on one. A change without a goal SHALL show its facts right under its name.

#### Scenario: A change with a goal
- **GIVEN** the active change "add-data-worker", whose goal is "Read changes in the worker"
- **WHEN** its page shows
- **THEN** the header shows its name and an "Active" badge, under them "Read changes in the worker", muted, and on the same line " · " and its facts

#### Scenario: An archived change
- **GIVEN** an archived change with a goal
- **WHEN** its page shows
- **THEN** its goal shows under its name, with its facts after it, as an active change's does

#### Scenario: A goal longer than a line
- **GIVEN** a panel 280px wide and a change whose goal has 80 characters
- **WHEN** its page shows
- **THEN** the whole goal shows on several lines, each from where the name starts to the panel's right edge, under the header's buttons
- **AND** the back button, the name and the header's buttons stay on the first line

#### Scenario: A change without a goal
- **GIVEN** a change without a goal
- **WHEN** its page shows
- **THEN** its facts show right under its name, with no empty line between them

#### Scenario: Scrolling the page
- **GIVEN** the page of a change with a goal, longer than the panel is tall
- **WHEN** the person scrolls it
- **THEN** the goal stays in place with the header

#### Scenario: Once on the page
- **GIVEN** the page of a change with a goal
- **WHEN** the page shows
- **THEN** the goal shows in the header alone, and not again above the artifact strip

#### Scenario: A change no longer found
- **GIVEN** the page of a change with a goal shows
- **WHEN** a reload finds the change neither among the active ones nor in the archive
- **THEN** the title row keeps its name and badge, with no goal under them

## MODIFIED Requirements

### Requirement: Facts under a change's name
Under a change's name, badge and goal, its page SHALL show muted facts its dashboard doesn't, apart by " · ", starting with a capital unless after a goal: the day the change was created, for an archived change how many days it stayed open, from that day to the date its folder's name starts with, how many of its artifacts are done, then when its list, the active changes or the archive, was last synced, or the sample changes loaded (see `panel-data`). A fact without data SHALL be left out.

#### Scenario: An active change
- **GIVEN** the active change "add-scan", created on Dec 14, with 3 of its 4 artifacts done
- **AND** the active changes were last synced at 14:32
- **WHEN** its page shows
- **THEN** the line under its name reads "Created Dec 14 · 3/4 artifacts · synced 14:32"

#### Scenario: An archived change
- **GIVEN** the archived change "2026-12-17-tidy-up", created on Dec 14, with its 4 artifacts done
- **AND** the archive was last synced at 14:30
- **WHEN** its page shows
- **THEN** the line under its name reads "Created Dec 14 · archived after 3 days · 4/4 artifacts · synced 14:30"

#### Scenario: Archived on the day it was created
- **GIVEN** an archived change created on the date its folder's name starts with
- **WHEN** its page shows
- **THEN** its facts say "archived the same day"

#### Scenario: No creation date
- **GIVEN** an active change without a `created:` date and without artifacts, while the sample changes show, loaded at 11:53
- **WHEN** its page shows
- **THEN** the line under its name reads "Loaded 11:53"

#### Scenario: A change no longer found
- **GIVEN** a change's page shows
- **WHEN** a reload no longer finds the change
- **THEN** the title row keeps its name and badge, with no line of facts under them
