## ADDED Requirements

### Requirement: Time of the last sync
For the active changes and for the archived ones, the panel SHALL keep when it last synced them: the time of the last read of that list that worked, a read that found nothing new too, to the minute. A failed read SHALL leave it as it was. It SHALL read as "synced 14:32", local time, with the day before the time ("synced Dec 20, 14:32") when it isn't today, and SHALL move within 5 seconds of each new minute while the panel is visible and the worktree's changes show.

#### Scenario: A read that finds nothing new
- **GIVEN** the worktree's changes show, last synced at 14:32, and nothing in them changes
- **WHEN** the panel reads them again at 14:33:02
- **THEN** the facts under the title end with "synced 14:33"

#### Scenario: A failed read
- **GIVEN** the worktree's changes were last synced at 14:32
- **WHEN** the next read fails
- **THEN** the facts still end with "synced 14:32"

#### Scenario: Another day
- **GIVEN** the panel last synced the active changes on Dec 20 at 23:58, and was hidden since
- **WHEN** it shows again on Dec 21, before its first read lands
- **THEN** the facts end with "synced Dec 20, 23:58"

#### Scenario: Each list its own time
- **GIVEN** the active changes were last synced at 14:32 and the archive at 14:30
- **WHEN** the page of an archived change shows
- **THEN** its facts end with "synced 14:30"

### Requirement: Time the sample changes were loaded
The sample changes are never read, so they SHALL have no sync time. In its place the panel SHALL keep when they were last loaded: as the panel showed on them, as the person switched to them, and as the person pressed Refresh while they showed. It SHALL read as "loaded 14:32", as a sync time does, and SHALL not move as time passes otherwise.

#### Scenario: Refresh on the sample changes
- **GIVEN** the sample changes show, loaded at 12:00
- **WHEN** the person presses Refresh at 12:01
- **THEN** the facts under the title end with "loaded 12:01"
- **AND** the panel reads nothing from the worktree

#### Scenario: Time passing
- **GIVEN** the sample changes show, loaded at 12:00
- **WHEN** 90 seconds pass
- **THEN** the facts still end with "loaded 12:00"

#### Scenario: Switching back
- **GIVEN** the worktree's changes show, synced at 12:02
- **WHEN** the person switches to the sample changes at 12:03
- **THEN** the facts under the title end with "loaded 12:03"
