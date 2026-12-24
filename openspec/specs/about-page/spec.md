# about-page Specification

## Purpose
The About page of the OpenSpec panel: what the plugin is, which version of it and of its timing hook the person has, whether a newer release exists, and the buttons that install and update them without a terminal.

## Requirements

### Requirement: About button
The header SHALL end with an icon-only (i) button, right after the Refresh button, on every page of the panel. Pressing it SHALL show the About page in place of what shows, and pressing it again SHALL show that again as it was, or, where that was the component gallery, what was under the gallery. While the About page shows, the button SHALL be filled.

#### Scenario: Opening the About page
- **GIVEN** the Archived tab shows
- **WHEN** the person presses the (i) button
- **THEN** the About page shows in place of the tabs and the list
- **AND** the (i) button is filled

#### Scenario: Closing the About page
- **GIVEN** the person opened the About page from the page of "add-data-worker"
- **WHEN** they press the (i) button again
- **THEN** the page of "add-data-worker" shows again

#### Scenario: Button name
- **GIVEN** no update is available
- **WHEN** the person hovers over or focuses the (i) button
- **THEN** its tooltip and accessible name read "About"

#### Scenario: From the component gallery
- **GIVEN** the component gallery shows
- **WHEN** the person presses the (i) button
- **THEN** the About page shows in the gallery's place
- **AND** pressing the button again shows the tab or the change's page that was under the gallery

#### Scenario: Shown again later
- **GIVEN** the About page shows
- **WHEN** the panel is hidden and then shown again
- **THEN** the panel opens on the tab or the change's page that was under it

### Requirement: The plugin on the About page
The header SHALL read "About" while the About page shows. Under it, the page SHALL start with the plugin's name, "OpenSpec Logbook", and the version that runs, then show one sentence on what the plugin does, and the URL of its repository as a link that opens in the browser.

#### Scenario: Name, version and URL
- **GIVEN** version 0.5.0 of the plugin runs
- **WHEN** the About page shows
- **THEN** the panel's first line reads "About"
- **AND** the line under it reads "OpenSpec Logbook" with "v0.5.0" beside it
- **AND** a link reads "github.com/arigalil/orca-openspec-logbook"

#### Scenario: Opening the repository
- **WHEN** the person presses the link, and allows the site if Orca asks
- **THEN** the repository opens in their browser

### Requirement: The timing hook on the About page
The About page SHALL say what the timing hook does, and show the version that Claude Code has installed for the focused worktree, or why there is none to show: it isn't installed there, it is turned off, or Claude Code wasn't found.

#### Scenario: Installed
- **GIVEN** Claude Code has version 0.4.4 of the hook, turned on
- **WHEN** the About page shows
- **THEN** the hook's part reads "Timing hook" with "v0.4.4" beside it

#### Scenario: Not installed
- **GIVEN** Claude Code doesn't have the hook
- **WHEN** the About page shows
- **THEN** the hook's part says that it isn't installed, and that without it the panel shows no times or costs for new work

#### Scenario: Installed for another project only
- **GIVEN** the hook is installed for one project, and Orca focuses a worktree of another
- **WHEN** the About page shows
- **THEN** the hook's part says that it isn't installed

#### Scenario: Turned off
- **GIVEN** the hook is installed for the person and turned off in Claude Code
- **WHEN** the About page shows
- **THEN** the hook's part shows its version and says that it is turned off
- **AND** it has no button

#### Scenario: Claude Code not found
- **GIVEN** the plugin can't find Claude Code on the person's machine
- **WHEN** the About page shows
- **THEN** the hook's part says so, and shows the command that installs the hook, with no button

### Requirement: Installing the timing hook
While the hook isn't installed, its part of the About page SHALL have an "Install" button that installs it for the person, in all their projects. Afterwards the page SHALL show the installed version and say that chats already open need `/reload-plugins`.

#### Scenario: Pressing Install
- **GIVEN** the About page says that the hook isn't installed
- **WHEN** the person presses "Install" and the installation succeeds
- **THEN** the hook's part shows the installed version, and the button is gone
- **AND** it says to run `/reload-plugins` in the chats that are already open

### Requirement: Updating the timing hook
While the installed hook is turned on and older than the latest known release, its part of the About page SHALL have an "Update to <version>" button that updates it where it is installed: for the person, or for one project. Afterwards the page SHALL show the new version and say that chats already open need `/reload-plugins`.

#### Scenario: Pressing Update
- **GIVEN** the hook is at 0.4.4 and the latest release is 0.5.0
- **WHEN** the person presses "Update to 0.5.0" and the update succeeds
- **THEN** the hook's part shows "v0.5.0" and says that it is up to date
- **AND** it says to run `/reload-plugins` in the chats that are already open

#### Scenario: Up to date
- **GIVEN** the hook is at the latest release
- **WHEN** the About page shows
- **THEN** the hook's part says that it is up to date, and has no button

### Requirement: Updating the plugin
While the plugin was installed from its Git URL and is older than the latest known release, the About page SHALL have an "Update to <version>" button for it. Once the update has replaced the running version, the panel SHALL show the About page again, with the new version.

#### Scenario: Pressing Update
- **GIVEN** version 0.5.0 of the plugin was installed from its Git URL, and the latest release is 0.5.1
- **WHEN** the person presses "Update to 0.5.1" and the update succeeds
- **THEN** the panel shows the About page, reading "v0.5.1" and that the plugin is up to date

#### Scenario: The hook after the plugin
- **GIVEN** the plugin and the hook are both at 0.5.0
- **WHEN** the person updates the plugin to 0.5.1
- **THEN** the hook's part has an "Update to 0.5.1" button

### Requirement: Copies that Orca doesn't update from Git
The About page SHALL offer no update for a copy of the plugin that wasn't installed from its Git URL, and SHALL say where that copy comes from: a catalog, which Orca keeps up to date itself, or a folder.

#### Scenario: A development copy
- **GIVEN** the plugin runs under `pnpm run dev`
- **WHEN** the About page shows
- **THEN** it says that this is a development copy, and has no button for the plugin

#### Scenario: From a catalog
- **GIVEN** the plugin was installed from an Orca catalog that still offers an older version than the latest release
- **WHEN** the About page shows
- **THEN** it says that Orca updates this copy, and has no button for the plugin
- **AND** the (i) button shows no warning for the plugin

### Requirement: More access needs the person's approval
The plugin SHALL NOT approve an update of itself. When an update asks for more access than the person approved, the running version SHALL stay, and the About page SHALL say that the update waits for their review in Orca's plugin settings.

#### Scenario: An update that asks for more
- **GIVEN** the latest release asks Orca for a capability that the running version doesn't have
- **WHEN** the person presses the plugin's "Update" button
- **THEN** the running version stays as it is
- **AND** the page says to review the update in Settings → Plugins

### Requirement: The command is shown
Each install or update button SHALL have the exact command that a press runs shown above it. The plugin SHALL run it only on such a press.

#### Scenario: Before installing
- **GIVEN** the hook isn't installed
- **WHEN** the About page shows
- **THEN** `claude plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook` shows above the "Install" button

#### Scenario: Without a press
- **GIVEN** the hook is outdated
- **WHEN** the panel shows for days and the person never presses "Update"
- **THEN** the hook stays at its version

### Requirement: While an install or update runs
While an install or update runs, a busy indicator SHALL take its button's place, and no other install or update SHALL start. One that fails SHALL leave the button in place, with the reason that the command gave.

#### Scenario: Running
- **GIVEN** the hook and the plugin both have an "Update" button
- **WHEN** the person presses the hook's
- **THEN** a busy indicator shows in its place
- **AND** the plugin's button can't be pressed until the hook's update ends

#### Scenario: A failed update
- **GIVEN** the person's machine is offline
- **WHEN** they press the hook's "Update" button
- **THEN** the hook's part shows the reason the update failed
- **AND** the button is there to press again

### Requirement: Checking for a new release
The plugin SHALL ask GitHub for its latest release when the panel shows and the last check is a day old or more, each time the About page opens, on Refresh there, and, while that page shows, when Orca focuses another worktree and after an install or update. It SHALL NOT check while the panel is hidden. The same check SHALL cover the timing hook, which each release gives the plugin's version.

#### Scenario: Once a day
- **GIVEN** the panel's last check was at 09:00
- **WHEN** the panel shows for the rest of that day, is hidden and shown again, and Orca restarts
- **THEN** the plugin asks GitHub again only at 09:00 the next day, or once the panel next shows after that

#### Scenario: Opening the About page
- **GIVEN** the last check was a minute ago
- **WHEN** the person opens the About page
- **THEN** the plugin checks again
- **AND** the page shows what is known already until the answer comes

#### Scenario: Refresh on the About page
- **GIVEN** the About page shows
- **WHEN** the person presses Refresh
- **THEN** the plugin checks again, and reads again which versions are installed

#### Scenario: Another worktree under the About page
- **GIVEN** the About page shows, and the hook is installed for the focused worktree's project alone
- **WHEN** Orca focuses a worktree of another project
- **THEN** the page says that the hook isn't installed, with the command that installs it

#### Scenario: GitHub can't be reached
- **GIVEN** an earlier check found release 0.5.1
- **WHEN** a later one fails
- **THEN** 0.5.1 stays the latest release known
- **AND** the About page says that it couldn't check for a new version

### Requirement: What a check sends
A check SHALL send GitHub nothing about the person, their projects or their machine, beyond what any request to a web server shows it, such as the IP address.

#### Scenario: One request
- **WHEN** the plugin checks for a new release
- **THEN** it sends GitHub one request, for the latest release of the plugin's public repository
- **AND** the request names neither the person, nor a project, nor the installed version

### Requirement: Warning of an outdated version
While the plugin, installed from its Git URL, or the hook, turned on, is older than the latest known release, the (i) button SHALL have a frame in the warning colour on every page, and its tooltip and accessible name SHALL name the release.

#### Scenario: An outdated plugin
- **GIVEN** version 0.5.0 of the plugin was installed from its Git URL
- **WHEN** a check finds release 0.5.1
- **THEN** the (i) button has a frame in the warning colour
- **AND** its tooltip reads "Update available: 0.5.1"

#### Scenario: An outdated hook only
- **GIVEN** the plugin is at the latest release, 0.5.1, and the hook at 0.5.0
- **WHEN** the panel shows
- **THEN** the (i) button shows the same warning

#### Scenario: Once both are up to date
- **GIVEN** the (i) button shows the warning for the hook alone
- **WHEN** the person updates the hook
- **THEN** the (i) button no longer shows it

#### Scenario: No hook
- **GIVEN** the hook isn't installed, and the plugin is at the latest release
- **WHEN** the panel shows
- **THEN** the (i) button shows no warning
