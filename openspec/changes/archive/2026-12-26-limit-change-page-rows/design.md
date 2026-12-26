# Design

## Context

See proposal.md for why. What shapes the approach, measured on 2026-12-26 with the test kit of Orca 1.4.323, which refuses what Orca refuses, and with a prototype outside the repository:

- **Orca's limits.** A layout may have 5,000 nodes, each element and each text being one, 512 KiB, in which a character counts for one byte, and 16,384 characters in one text. Past any of them Orca keeps showing the last layout. Its typings give a drawn element as opaque, so a panel can't measure what it drew.
- **A limit that no test kit checks.** The message that brings Orca a layout may have 640 KiB in UTF-8, in which a Chinese character takes 3 bytes, with the elements' keys and the names of their properties. Orca measures it as it arrives, and refuses a larger one as it does a layout past the limits above. That is from Orca's code, `structuredCloneMessageBytes()` in `src/shared/plugins/frames/plugin-panel-message-budget.ts`, and the same in the app of 1.4.323. The frame a panel runs in measures the message before that against the same limit, but counts less for each property and each entry of a list, so Orca's own measure decides.
- **What a page draws.** 102 to 113 nodes around the rows of its view, and up to 2,061 for the Sessions footer, which `sessionsNodes()` in `list.tsx` works out from the sessions there are, with all of it open. As the footer starts, its earlier sessions are collapsed. A task's row takes 11 nodes, or 16 with a time.
- **The lists** meet the same limit. Their button opens the details of as many changes as fit, "Expand first 17" (`countThatFit()`), and leaves 500 nodes free for what comes later.
- **Documents** are drawn as one text once they count for more than 2,500 nodes (`mostNodes`).
- **Real lists.** The 98 public ones have up to 53 groups, and 3 of them are in Chinese, Japanese or Korean. A list's first lines have 290 characters on average in the median one, and the longest of all has 7,315.

## Goals / Non-Goals

**Goals:**
- No number of tasks, groups, phases or items, no length of a title or a task's text, in any script, and nothing a person opens, can make Orca refuse the page.
- A list that Orca draws today still shows whole, but for the last few tasks of one close to the limit.

**Non-Goals:**
- Reaching every task of a group too long to fit alone, with pages or a window that moves along. None of the 98 lists needs it in a panel with few sessions and no times.
- The worker's answer for the active changes, which Orca refuses past 1 MiB or 10,000 objects. That takes thousands of tasks, and the panel then says that it couldn't read the changes.
- Counting a document against the room there is. Its fixed limit stays, as turning its rows into one text while the person reads would be worse than leaving out a few rows is here.

## Decisions

### The limit is on what is drawn, not on what can be opened

Each draw works out how many rows fit, and the person's choices stay as they are. So one rule covers every way past the limit: a group too long by itself, groups opened one by one, times switched on later, a Sessions footer that grows, and the pages that are stuck today.

- *Alternative:* cap the groups and phases buttons as the lists' is, "Expand first 26". Of those ways it covers one. With the limit on the rows in place, the cap would only keep the groups without room collapsed, where now each shows a line. That is tidier, but it is one more state in two buttons and three changed requirements, for 2 of the 98 lists. It can still follow if the lines turn out to bother.
- *Alternative:* a fixed number of rows. What fits at worst is about 150 tasks, and that would cut lists of up to 370 that show whole today in a panel with few sessions.
- *Alternative:* Orca's `Tree`, which takes 2,000 items as one node. An item has a label, a description and an icon, so no count, progress line, time or expander.

### Count the rows against the room there is

A new `src/widgets/changes/room.ts` holds the limit, `pageNodes` (150, for what a page draws around its rows), `sessionsNodes()`, moved from `list.tsx`, the line about rows left out, and:

```ts
/**
 * A branch of a view's tree: what its own row takes, and what each row under it does, none while it is collapsed, with
 * the most that row may take after one press on it, if more.
 */
type Branch = { own: number; rows: readonly { nodes: number; most?: number }[]; first: boolean }

/** How many rows to draw under each branch, for all to fit in `room` nodes, or `undefined` for a branch left out itself. */
function rowsThatFit(branches: readonly Branch[], room: number): (number | undefined)[]
```

The room is 5,000, less `pageNodes`, less the Sessions footer as it shows now: collapsed, it takes next to nothing. The lists go on counting all of it as open, as the details open in them stay so whatever the person opens in the footer. A page works out its rows again at each draw. The Spent view's own footer has three branches, which are counted with the phases and get their room first, as the hook names five phases and few models, but a log edited by hand can name any number. Each view says what its rows take at most:

| What is drawn | Nodes |
| --- | --- |
| A group's row | 13, 6 more once a task is checked, 3 more with a time |
| A task | 11, or 16 with a time |
| A task with its details open | 9, 2 more for each line, 2 for a time |
| A phase's row | 17 |
| An item | 22, or 16 for a task ticked with the one before it |
| A branch of the Spent footer | 13 |
| A row under it | 22 |
| What an open branch adds | 7 (`openBranchNodes`), 4 more for its line once rows are left out |
| Any row with long texts | More, see "Long texts are cut, and count for more" |

Tests hold each count to what is drawn, as they do for the lists and the documents. The 98 lists, each with every group open and, where rows show times, one on each checked task:

| The panel shows | Refused today | Tasks left out instead |
| --- | --- | --- |
| No sessions, no times | 2 lists | 2 lists |
| Two sessions, and ten earlier ones collapsed, as the footer starts | 2 | 2 |
| The same, and times | 3 | 3 |
| The same, with the earlier sessions open too | 8 | 8 |
| The longest Sessions footer, and times | 14 | 17 |

Every group of theirs keeps its row, and Orca refuses none.

- *Alternative:* a fixed share for the Sessions footer, as for a document. One group would then never show more than 250 tasks, where 438 fit without sessions.
- *Alternative:* the footer with all of it open, as for the lists. This change did so at first: two of the 98 lists, which had shown whole, then lost 57 and 71 tasks for ten earlier sessions that weren't on screen.

A task fits only where it does with its details shown too (`most`). Else the last tasks of a list that doesn't fit would go at a press on the button that shows their details, and that button with them, which is also the one that hides them again.

### The work to do next comes first

Where not all rows fit, the room goes to the group with the first unchecked task, then to the others from the top, as that group is the one the page opens by itself. In the Spent view the latest phase takes its place, for the same reason. Within a group it goes from the first task on, so there is one line for each group and no gap between its tasks.

- *Alternative:* from the top alone. With 485 of 500 tasks checked and every group open, the group at work would show none of its tasks.
- *Alternative:* the group opened last. The panel remembers which groups are open, but not in what order they were opened.

### Every group keeps its row

The groups' rows take their room before the tasks under them, so the change's outline stays whole, and any group can be collapsed to make room. Each counts for what it takes now. So 254 groups with a checked task in each fit without sessions while they are collapsed, and 161 while all of them are open, or 146 and 92 over the longest footer. The longest of the 98 lists has 53. Past that the last ones are left out, and a line under the others counts them, with the way to get them back while any is open.

The group with the first unchecked task is drawn in any case, after the others that fit where it stands further down. Its tasks get up to a quarter of the room before the other groups' rows, so the work to do next shows in a list of any length. That quarter is 697 nodes over the longest footer with titles of a usual length, more than any one task with its details takes. The Spent view keeps its latest phase in the same way, and its footer's branches.

A group fits only where it does open too, so that opening it never takes its own row away. It can take away the last ones' rows, which the line then counts.

- *Alternative:* as many groups as fit with all of them open, 146 or 84, so that opening one takes no other's row away. This change did so at first. From the 147th on, it left out groups while the page was little more than half full, and with them the one at work.
- *Alternative:* no room for the tasks at work before the other groups' rows. From about 250 groups on, those would leave them none.

### The line says what to do

It starts as the archive's does ("12 older archived changes aren't shown."), and names the way out only while another group is open, or any for the line that counts groups, as there is none otherwise. It is a `mutedLine()` where the tasks' text starts, so it reads as one more row. Its keys are `<id>-tasks-left-<change>:<n>` and `<id>-groups-left-<change>`, and in the Spent view `<id>-items-left-<change>:<n>`, `<id>-phases-left-<change>` and `<id>-<branch>-rows-left-<change>`.

- *Alternative:* "13 more", as in the Sessions footer. It fits there, as the person can do nothing about it.
- *Alternative:* "13 tasks don't fit." The panel scrolls, so a person would ask what they don't fit in.

### Long texts are cut, and count for more

A collapsed task's row holds its whole first line, and Orca only shortens what shows. So it is cut after 300 characters, about 1,600px in Orca's font, more than a panel takes in practice. A group's title is cut the same way, also in the name of its chevron, as Orca draws a placeholder for a button whose name is over 1,024 characters. A phase's name and an artifact's file, which come from the log, are cut after 200, as a document's titles are. A task's open details are cut after 10,000 characters, as Orca refuses a text over 16,384, or 200 lines, as a text of thousands of lines would fit on no page. Of the 11,138 tasks of the 98 lists none is: the longest has 7,310 characters, and none has more than 58 lines.

Texts of such lengths can still meet one of the two limits on a layout's size before the one on its nodes. Those leave each of 5,000 nodes 104 characters and 131 bytes, of which a row's own elements take up to 81 and 102. So a row has room for some 400 characters of texts, or 490 bytes with the change's name, which stands up to three times in the keys of a task's or an item's row, and nine times in those of a group's or a phase's with what it adds while it is open. For each 100 characters or 128 bytes past that, whichever are more, it counts for one node more (`rowNodes()`):

| A row, in a change with a name of 22 letters | Counts for |
| --- | --- |
| A task with a first line of 300 letters, or of 100 Chinese characters | 11, its nodes |
| One with a first line of 300 Chinese characters | 15 |
| A group with a title of 300 letters, twice in its row | 16, for 13 nodes |
| A task's details, 10,000 characters on one line | 108, or 243 in Chinese, for 11 nodes |

So of the 98 lists' tasks, all but 85 count for their nodes alone, those 85 in Chinese, and a task with its details for 657 at most. The rows of the Sessions footer count in the same way: a session's title, which Orca cuts after 512 characters, stands in its row three times.

- *Alternative:* texts cut by their bytes, a Chinese line after 100 characters. The rows' count would need no word on length, but a change's name and a task's number, which aren't cut, could still make a page too large.
- *Alternative:* a node more for each 100 characters, as a document's texts count (`lengthNodes()`). This change did so for a task's details at first, and 30 tasks of 10,000 Chinese characters, or 60 of 4,000, were more than Orca takes. For a first line it would also cost each task of an ordinary list two or three nodes.
- *Alternative:* the same for documents. They are cut after 65,536 characters, 192 KiB at most, and a page with one that long, in Chinese, over the longest footer takes 84% of what Orca does.

## Risks / Trade-offs

- [A later change to how a row is drawn makes its count too low, and Orca refuses the page again] → Tests hold each row's count to what it draws, at most a few nodes over it, and to its size, in Latin and Chinese texts. They draw long lists at their fullest over no footer and the longest one, and measure the message as Orca does, which the test kit leaves out.
- [Orca changes how it measures the message] → The tests' measure (`layoutWeight()` in `src/testing/`) was held against the messages that the runtime of Orca 1.4.323 makes, and is within 0.2% of them. The largest one measured takes 96% of the limit.
- [A list just under today's limit loses its last tasks, as every part is counted at its most] → Accepted: 4 to 8 tasks. Of the 98 lists three do, and only with times over the longest footer: 2 of 154, 10 of 246 and 14 of 246.
- [The lists of changes count no long texts] → Left as it is: even with the longest goals, in Chinese, a list passes the 640 KiB only with a hundred changes or more whose names have some 100 letters each.
- [In a group too long to fit alone, the first unchecked task can be among those left out] → Accepted, see Non-Goals: the change's `tasks.md` has them.
- [A name that a tool writes, such as a task's number or a model, isn't cut] → Accepted: only one of more than 16,384 characters, in a file edited by hand, still makes Orca refuse the page.
- [A session that starts or ends, or the footer opened or collapsed, changes how many tasks fit] → Accepted: only the last tasks of a list that doesn't fit come and go, and the line counts them.
- [Opening groups can take the rows of the last ones away] → Accepted: it takes more than 92 open groups over the longest footer, or 161 without sessions, and the line says how to get them back.
- [Showing a task's details takes room, and can push out the last tasks] → Accepted, for the same reason.
- [A panel of 4,950 nodes is drawn again each second while a session needs the person] → As today for a list of that length. The rows' count adds a pass over the change's tasks.

## Migration Plan

Nothing to migrate: what the panel remembers keeps its form.
