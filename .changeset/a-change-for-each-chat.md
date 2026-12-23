---
"openspec-logbook": patch
---

The hook that logs time and cost keeps chats apart, so several can work in one project at once. Each chat's time goes to its own change: the one it last named in an OpenSpec command, created or edited. When a chat goes on from one change to another in the middle of a turn, each gets its part of that turn. A chat that works on no change is no longer logged, so a question on the side doesn't count on the change in progress. What a chat explores waits for that chat's own change, for up to 30 days, and a chat that starts with `/clear` takes over nothing. A merge or an edit by hand no longer moves a chat to another change. What a command wrote before it failed is logged too, and a prompt sent in the first seconds of a turn no longer has that turn's start logged twice. After the update, a chat that is still open may count again only once it names or edits its change.
