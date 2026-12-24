# Design

## Context

See `proposal.md` for the motivation. Today's code:

- **Keys:** `openChange` is `shownPage` (`src/entities/change/memory.ts`), the key of the page left open in the scope that shows. An active change's key is its folder's name, and an archived one's is `archive/<folder>` (`keys.ts`), so archiving a change changes its key. `route` (`src/app/routes.ts`) picks the active or the archived page by the key alone.
- **Pages:** each page looks its change up in its own list of `panelData`. Without it, the page shows the busy indicator while that list is unread (`isUnread()`), else its `notFound()` warning.
- **Reads:** `readWorktree()` and `readArchived()` (`data.ts`) are numbered, and only the newest answer lands. The heartbeat (`setup.ts`) calls `readWorktree()` 5 beats after the last one finished. The archive is read with it only while `shownTab` is `archived`. Three places check that: the heartbeat, `readShown()` (`navigation.ts`), and the first context in `setup.ts`.
- **Archived pages today:** each is opened over the Archived tab, from its list or by `openFromFooter()`, which shows that tab first. So the tab check alone has kept them current.
- **Memory:** `ChangeMemory` holds a change's choices under its key. `forgetGone()` forgets those of changes a read no longer finds, but for the open page's.
- **Archiving:** OpenSpec moves the folder to `archive/<YYYY-MM-DD>-<name>`, or to `archive/<name>` when the name already starts with a date. The skill uses `mv` and the CLI `rename`, both in one step, so a read of the archive that begins after the active list lacks the change finds it there. On Windows the CLI may fall back to copy and remove, where the copy is there first.

## Goals / Non-Goals

**Goals:**

- One rule decides what an open page does when its change is missing, wherever the page was opened and whichever read lands first.
- A read that learns nothing still sets no atom, so an idle panel, also one showing the warning, isn't drawn again.
- Neither list waits for the other, as now.

**Non-Goals:**

- A read of the archive for its own sake while an active change's page shows. It is read once the change is missing, not before.
- Telling a deleted change from an archived one when an older archived change has its name (see Risks).
- Finding a change past the 100 newest that `readArchive()` returns. A change just archived is among them, as they are the newest by date.

## Decisions

### The panel looks in the archive, and the worker stays as it is

Once a read of the active changes lands without the open page's change, the panel sends `openspec.archive`, the request the Archived tab sends. Its answer holds the whole change, which the archived page needs anyway.

- **Alternative: the worker answers where a change went.** `openspec.changes` could take the open page's key and answer with its new one. The page would still need the archive's answer to draw, so this adds a field to the protocol and saves nothing.
- **Alternative: read the archive on every reload while an active change's page shows.** The answer would be there sooner, but every reload would list the archive for a case that comes up once in a change's life.

### Only a read that began after the change went missing decides

`readWorktree()` ends its landing with a look, `lookForPage()` in `data.ts`, for the answers that carry or confirm a list (`changes`, and `unchanged` over a held one). When the open page is an active change's and the list lacks it, the look notes the page's key and starts `readArchived()`. As a new read drops the answers of those before it, the next answer of the archive to land decides:

- **The archive has the change:** the page moves to it.
- **It doesn't, or it can't be read, or there is nowhere to read from:** the change is noted as missing, and the page shows its warning.

Whatever archive the panel held before is not consulted, since it may be from before the move and hold only an older change of the same name. A heartbeat's read of the archive that ran alongside the active one is dropped for the look's, by the reads' own numbering. A look that still runs for the same key is left to finish, so a slow archive isn't asked again every 5 seconds and never heard. If the person has gone back or opened another page meanwhile, the answer lands as any other and moves nothing. The look is also dropped once a read finds the change among the active ones again, or a page opens, the same one included: its answer may then be from before the change came back.

`readWorktree()` ends only once its look has, so Refresh's busy indicator covers both. It counts as finished before the look starts, so the heartbeat's rhythm doesn't change. A `fresh` read looks with a `fresh` read of the archive.

### `missingPage` says when the warning shows

An atom, `missingPage`, holds the key of the open page whose change was last found in neither list, or `''`. A page whose change isn't in its list shows:

- **the busy indicator** while its list is unread, or while the list was read without an error and `missingPage` is another key: the look hasn't answered yet;
- **the warning** otherwise: the look found nothing, the last read failed, there is nowhere to read from, or the sample changes show, which are never read.

One function in `data.ts` says which, and both pages use it. The atom is set only when its value differs, so further looks that find nothing draw nothing, and the warning stays in place. It is cleared when a read finds the change, when a page opens, and by `forgetWorktree()`.

- **Alternative: hold the active list back until the archive has answered.** The page would go from the old details to the new ones with no busy indicator between. But then the active list would wait for the archive, and a slow archive would stall the heartbeat. The busy indicator shows for the length of one worker request.

### What counts as the same change

`isArchiveOf(folder, name)` in `keys.ts`: the archived folder's name is the active change's name, or is that name after an archive date (`splitArchiveName()`). The first match in the worker's order is taken, which is the newest.

For the way back, the active change with the archived folder's whole name is taken first, then the one with its name without the date.

- **Alternative: compare `created` and the artifacts too.** `created` is a day, so it doesn't tell two changes of one day apart, and a panel shown again has only the key, not the change it had. The name is what OpenSpec itself goes by.

### Moving a page

`movePage(from, to)` in `memory.ts` sets the page and moves the choices under `from` to `to`, in one write of the scope's memory. The choices are keyed by the groups' titles and positions in the change, which archiving leaves alone, so they mean the same under the new key. Where `from` has none, any that `to` has stay. It runs after `panelData` has the change, so the page never draws without it.

What was read of the change's time moves as well: `timingData[from]` goes to `to`, marked to be read again (`readAt: null`) and as not being read. So an open Spent view shows its tree at once, and the next heartbeat brings the archive phase's last lines.

CLAUDE.md says that only presses write the memory, though `forgetGone()` already writes from a read. This is the second such write, and the note is corrected.

### The way back

While an archived change's page shows, every reload reads both lists at once, so no extra read is needed. The last of the two to land settles where the page belongs (`settleArchivedPage()`): it stays while the archive has the change, moves to the active change of its name where the archive lacks it, and is noted as missing where neither has it.

- **Alternative: decide as each list lands.** An archive that lands first would have the page warn until the active changes land a moment later, and an active list from before the archive could take the page back. Waiting for the last costs only that moment, in which the page shows the busy indicator.

Both ways need one list to lack the change and the other to have it, so a page can't go back and forth between two changes that both exist.

### The tab stays, and the archive is read for the page

The page moves and `shownTab` doesn't, so going back shows the tab, and the Active tab's state, that the person left. That was the person's choice over showing the Archived tab under the page, as the Sessions footer does.

It breaks the rule that an archived page always has the Archived tab under it, so the three places that check the tab ask `showsArchive()` in `navigation.ts` instead: whether the Archived tab is selected or the open page's key is an archived change's. The first context matters most, as it is what reads the archive when the panel opens on such a page.

### A page opened on a change its list lacks

The footer can name a change that the panel's list doesn't have yet, or no longer has, since the two are read apart. Such a page would now show the busy indicator until the next reload, up to 5 seconds. So `open()`, and the first context after it places the page, read that page's list at once when it was read without the change and no read of it runs. The look then follows from that read's landing. It never starts from the press itself: for a change just created, the panel would look in the archive for one it has only not read yet.

### How it is checked

- **The behavior first.** The panel test of "Archived while its page shows" is written first and must fail on today's code, at the title row's badge.
- **Panel tests in `orca/testing`**, with `withHeartbeats()`, `versioned()` answers for both lists and `answersInTurn()` for the order of landing. They count requests, and draws with `mountCounting()`.
- **Existing tests.** Those that mount on the sample changes and replace `panelData` see the warning at once, as now. Those in `src/app/panel.test.tsx` that expect "No longer active" from the worktree's changes answer no `openspec.archive`, so the look fails and the warning shows.
- **In Orca.** A throwaway change is archived and moved back with its page open.

## Risks / Trade-offs

- [A deleted change that shares its name with an older archived one opens the older one] → Rare, as it takes a reused name and a deletion. The page says "Archived" and names the day, and going back is one press.
- [The page changes under the person's eyes] → It is the same change with the same choices. The badge, the "Archived" cell and the date in the progress row say what happened.
- [The busy indicator flashes between the two pages] → For one worker request, which takes milliseconds and, from the worker's memory, less. If it disturbs in Orca, the page can keep drawing the change it last had, without a change to the spec's outcome but for "A slow archive".
- [A reload that ends as the panel is hidden still starts its look] → One request, part of a reload that began while the panel was visible. Orca unloads a hidden panel, so mostly it isn't even sent.
- [The look replaces a read of the archive the Archived tab was waiting for] → The look's answer is that same list, newer, and lands in its place.
- [Each reload under the warning asks for the archive too] → The worker answers `unchanged` from its memory, and nothing is drawn.
