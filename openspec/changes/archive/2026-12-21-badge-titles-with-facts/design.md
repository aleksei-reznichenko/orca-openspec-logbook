# Design

## Context

See proposal.md for why. The code is already in place, in commit bc8c609. This records the choices it made.

The panel has two title rows: the tabs layout's, under the header (`tabsLayout()` in `src/app/layouts.tsx`), and a change page's (`changePageTitle()` in `src/widgets/changes/page-parts.tsx`). Both drew a 16px name that truncates.

The panel reads the worktree's changes every 5 seconds while it shows. Since `skip-unchanged-reads`, a read that learns nothing sets no atom, so it doesn't draw the panel: the worker answers `unchanged` in a few bytes, and the panel stays as it was.

## Goals / Non-Goals

**Goals:**
- One part draws both title rows' name, badge and facts, so they look the same.
- A read that learns nothing costs no more than one draw a minute.

**Non-Goals:**
- A time that counts up ("2m ago"). It would need a draw every minute even while no read lands, for example on the sample changes.
- Facts from the timing log, such as the last turn's time. They would need `openspec.timing` for every change, where today only a shown Spent view reads it.

## Decisions

### One shared part for the title

`badgedTitle({ id, text, badge, description })` in `src/shared/ui/text.tsx` draws the name, the badge and the facts line. It knows nothing of changes: it takes plain strings, as `shared/ui` requires. The layout and the change page build their own facts.

The name sits in a box that may shrink to nothing (`minWidth: 0`) and truncates, and the badge sits in a box that keeps its size (`shrink: false`), so a long name gives way and the badge stays. The facts go in the same column, under the name, with no gap, so they don't take the layout's 8px row gap.

On a change's page, the back button and the groups button line up with the name's line (`align: 'start'`), not with the middle of the name and its facts.

- *Alternative:* the facts as a row of their own in the layout. They would sit 8px under the name, and every test that lists the root's rows would list them.

### Facts that the dashboard doesn't show

The facts leave out what the dashboard right under them shows: tasks, busy time and cost, the next task, and an archived change's archive date. They add what it doesn't: the branch, the counts of both lists, a change's creation day, its days open and its artifacts done.

`changeFacts()` (`src/entities/change/labels.ts`) gives a change's facts as a list, and `factsLine()` joins any list with " · " and gives the first a capital. A fact without data is left out, so the line never says "Unknown".

- *Alternative:* a fixed sentence for each kind of page ("A finished change: its specs merged…"). Tried first, and dropped at the person's word: it says the same on every page.
- *Alternative:* a change's last-modified time from disk ("updated Dec 18, 14:32"). Tried too, and dropped at the person's word: what they want to know is how fresh the panel is, not when a file changed.

### The sync time, to the minute

`syncedAt` (`src/entities/change/data.ts`) holds, for the active changes and the archive, the start of the minute the last read that worked landed in. Every read that lands for the focused worktree notes it, `unchanged` too, before deciding whether anything changed. `noteSynced()` sets the atom only when the minute differs.

So a read that learns nothing draws the panel once in each new minute, where it drew nothing before. At one read every 5 seconds, that is one draw in 12 reads.

- *Alternative:* the exact time of the read. Every read would draw the panel, which `skip-unchanged-reads` was made to avoid.
- *Alternative:* a time kept outside atoms and read as the panel draws. It would be right only when something else draws the panel, and could show a time minutes old.

`forgetWorktree()` clears both times, so a newly focused worktree shows no sync time until its first read lands.

### The sample changes' loaded time

The sample changes are never read, so `samplesLoadedAt` holds the time they were last loaded instead, and `timeFact('loaded', …)` writes it as `timeFact('synced', …)` writes a sync. `noteSamplesLoaded()` sets it from `setup()` when the panel shows on them, from `switchData()` and from Refresh. Refresh still loads nothing: it only notes the time, so whatever `panelData` holds stays as it is.

## Risks / Trade-offs

- [One draw a minute while idle] → It's one draw of the whole panel, which `skip-unchanged-reads` measured at about 10 ms. The midnight test in `src/app/setup.test.ts` counts it, and checks that the next read in the same minute draws nothing.
- [The time moves only with a read] → While the panel is hidden, no read lands, and the time stays. That is right: the panel hasn't synced since. On showing, it reads within a second.
- [A sync time from before midnight] → `timeFact()` compares the time's local day with today's as it draws, so "synced Dec 20, 23:58" shows the day until the next read lands.
