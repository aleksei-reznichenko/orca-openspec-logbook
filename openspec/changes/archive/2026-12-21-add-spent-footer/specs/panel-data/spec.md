# Spec Delta

## ADDED Requirements

### Requirement: A phase's wall time
Each phase of a change's time breakdown SHALL have a wall time: the time from the line that starts it to the line that starts the next phase, or to the log's last line. A phase that starts more than once SHALL add those times up, and lines before the first phase SHALL count to a phase of their own, so the phases' wall times add up to the change's.

#### Scenario: Two phases
- **GIVEN** a change whose log's first line starts explore at 10:00, then starts apply at 10:43 and ends at 11:20
- **WHEN** its time breakdown is read
- **THEN** explore's wall time is 43 minutes and apply's 37 minutes

#### Scenario: A phase started twice
- **GIVEN** a change whose log starts apply at 10:00, verify at 10:06 and apply again at 10:09, and ends at 10:15
- **WHEN** its time breakdown is read
- **THEN** apply's wall time is 12 minutes and verify's 3 minutes
