---
"openspec-logbook": patch
---

Reads that find nothing new are cheap: the worker remembers what it read and answers "unchanged" in a few bytes, and the panel draws nothing for them. Rough spans and archive times still update after midnight or a change of time zone.
