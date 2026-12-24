---
"openspec-logbook": minor
---

The (i) button at the top of the panel opens an About page: which versions of the plugin and of the hook that logs time and cost you have, with buttons that install the hook and update both. The button gets a yellow frame when a newer release is out. For this, the plugin now does more than read your `openspec` folder, and Orca doesn't ask you to approve it again: once a day while the panel shows, and as you open the page, it asks `claude` and `orca` which plugins are installed and GitHub for the latest release, and it runs an install or update command only when you press its button.
