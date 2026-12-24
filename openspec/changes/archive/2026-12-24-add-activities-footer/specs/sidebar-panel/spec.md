# Spec Delta

## MODIFIED Requirements

### Requirement: Requested access
The plugin SHALL ask Orca for four capabilities: reading the person's projects and workspaces, their agents' status and the list of their past sessions, and changing workspaces, which it SHALL use only to show a session (see `sessions`). It SHALL run its own code in a separate process to read the `openspec` folder of the worktree focused in Orca, and for the About page (see `about-page`). That code SHALL change no file itself, and SHALL read no file outside that folder but the plugin's own.

#### Scenario: Approving the plugin
- **WHEN** Orca asks the person to approve the plugin
- **THEN** the approval says that the plugin runs its own code in a separate process
- **AND** the only capabilities it lists are reading the person's projects and workspaces, reading their agents' status, reading the list of their past sessions, and changing workspaces

#### Scenario: Reading the worktree
- **GIVEN** the worktree's changes show
- **WHEN** the panel reads them
- **THEN** no file in the worktree changes
- **AND** no file outside the worktree's `openspec` folder is read

#### Scenario: Checking versions
- **GIVEN** the person has pressed no install or update button
- **WHEN** the plugin checks which versions are installed and which release is the latest
- **THEN** the plugin and the timing hook stay as they are
- **AND** no file in the worktree changes
