---
"openspec-logbook": patch
---

Keeping the Archived tab current costs the worker about half the CPU it did: the reader's file calls are synchronous and fewer. A folder named like `tasks.md`, `.openspec.yaml` or `timing.jsonl` inside a change now counts as a missing file instead of failing the read.
