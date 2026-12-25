# Proposal

## Why

A change's expanded row in the lists shows everything that its page does: the artifact strip, the task groups and their tasks, the time tree and the proposal. One expanded change can fill the panel and push the other changes out of view, although the list is there to compare them, and its page already shows the same with more room.

## What Changes

- An expanded row, on the Active and the Archived tab alike, shows only the change's goal and, after it, the day it was created and how long an archived one stayed open, as its page's header does: "Read changes in the worker · created Dec 14". A change without tasks still says "No tasks yet.", and one with none of these says "No goal recorded.", so no row opens on nothing.
- **BREAKING** (for the spec): the lists no longer show a change's progress row, with its time, cost and archive date under the bar, its artifact strip, its Tasks, Spent and Artifacts views, or anything in them. They show on the change's page alone, which looks and works as before.
- Every row ends with its open button, expanded or not, so a change's page is one press away. The `change-list` spec already says so, but since 2026-12-19 the button has been in the expanded row's strip, which goes away.
- **BREAKING** (for the spec): the changes button at the end of the tabs has two steps instead of three, "Expand all" and "Collapse all". The step it loses, "Expand first incomplete", opened that change's current task group, which the list no longer shows.
- "Expand all" fits many more changes, as an expanded row is small and always about the same size.
- The text under a title, in the header and in the lists, ends under the middle of the icon button above it, and no longer at the panel's right edge.
- In the dashboards, how many changes or tasks are left ("+7") shows in the yellow of the count before it, and no longer in red.
- The first incomplete change still starts expanded, and what the person expanded or hid is still remembered. The groups, tasks, views, phases and sections chosen before are kept, and show on the page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: new requirements for what an expanded row holds and its guide. The changes button has two steps. The 59 requirements about what only the page shows now leave this spec, and those about both places name the page.
- `change-page`: takes in those 59 requirements, reworded for the page, and no longer describes itself by what the lists show. On the page, only the end of the text under its name and the color of the tasks left look different.
- `sidebar-panel`: the text under a title ends under the middle of the header's last button.
- `panel-data`: three requirements that point at a change's expanded row, or at a requirement that moves, point at its page instead.

## Impact

- `src/widgets/changes/`: the list's own short details, the details of the page without the parts that served the list, the changes button, and the count of what fits in a layout, which no longer depends on groups, views, phases or proposals.
- `src/shared/ui/`: the progress row, without what only the list set.
- Tests: those of the task groups, the Spent view and the Proposal view reach them through the list today and go through the page instead.
- `src/panel.check.ts`, `README.md` and its picture, `CLAUDE.md`, the Purpose of two specs and a changeset.
- The worker, what it reads, the panel's saved choices and the permissions stay as they are. The panel asks for a change's time and proposal only while its page shows them.
- **Not covered:**
  - Any other change to how a change's page looks. It keeps its progress row and its "Next" cell.
  - The count and the small bar at the end of each row, and the times and costs that the Spent cell's button shows there. They stay.
  - Opening a page by pressing a change's name, which still does nothing.
  - The Specs and Design views, which keep their placeholders.
  - Comparing two changes' tasks side by side, which expanded rows allowed and pages don't.
