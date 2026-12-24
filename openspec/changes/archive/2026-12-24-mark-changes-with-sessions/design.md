# Design

## Context

See `proposal.md` for the motivation. What shapes the approach, from today's code, Orca 1.4.321 and its font:

- **The answer the panel holds** (`ChatsAnswer` in `src/shared/openspec/protocol.ts`): up to 10 open chats, sorted by status, those that need the person first, then the working ones, then the idle ones. Each names up to 3 changes by their keys, the one whose log has its latest line first. `shownChats()` (`src/entities/chat/data.ts`) gives that answer, or the sample chats, and nothing where there is no list of changes either.
- **The hook** writes a session's lines to the change that the session works on. When a turn goes on to another change, it writes a line there at once, so the latest line names the change the session is on.
- **The marks:** `chatMark()` in `src/app/sessions.tsx` picks a chat's mark from its status and from the step that `blink()` flips each second. The heartbeat calls `blink()` whenever the footer can show, collapsed or not, which is wherever the Active tab shows. Each flip draws the whole panel already.
- **`leafMark()`** (`src/shared/ui/tree.tsx`) draws the blue dot as an image, 9px or 7px wide in a 10px box, and the other dots as the character ● in 12px text, Orca's smallest, whose ink is 9px across.
- **Geist**, Orca's font, has no dot of about 7px: only ●, the far smaller • and the middle dot. A character it lacks would come from another font on each system.
- **Layers:** `widgets/changes` can't import `src/app/`, and may import `entities/chat`, as `list.tsx` does for the footer's size.
- `src/widgets/changes/` has five source files, the most a slice holds before it gets subfolders.

## Goals / Non-Goals

**Goals:**

- The list and the footer can't disagree on a session's dot: both draw it with the same function from the same answer.
- No further request, atom or draw.
- A row without a dot draws exactly what it draws today.

**Non-Goals:**

- A dot on the Archived tab's rows or a change's page title. The function that finds a change's status would serve both later.
- Making the dot a button. Orca's smallest is 24px wide, too much beside a name in a panel 220px wide.
- Changing the size of the orange dot, which goes out at every other step and has no small one.

## Decisions

### The panel turns the answer around, and the worker stays as it is

`src/entities/chat/data.ts` gets `statusOn(key, sampleShown)`: the status of the first open chat whose first change is `key`, or `undefined`. That is all the specs ask for:

- **One change a session:** only its first change counts. Where that is archived, its key starts with `archive/`, so no active change matches.
- **The most urgent one:** the chats come sorted by status, so the first match is the one to show.
- **The answer's limits hide nothing that matters:** a chat's first change is always among those named, and the chats cut after the 10th are the least urgent.

*Alternative:* a status on `Change`, set by the worker. The list of changes would then get a new version with every status, be sent whole and wait for Orca's lists of chats, which `openspec.chats` was made a request of its own to avoid.

### `chatMark()` moves to where the list can use it

`chatMark()` and the marks by status move to `src/widgets/changes/list.tsx`, next to `changeStatus()`, which the footer already takes from there, and `index.ts` exports them. The words ("working", "needs you", "idle") stay in `src/app/sessions.tsx`, which alone shows them.

*Alternatives:* `entities/chat` (it has no UI, and a mark is one); a slice of its own under `widgets/` (`widgets/changes` couldn't import it); a file of its own in `widgets/changes` (the sixth, which would have the slice split into subfolders for a dozen lines).

### The dot stands after the name

`treeNode()` gets `tail`, a `LeafMark` with a key for its box, that comes right after `text`. The label is then drawn as `badgedTitle()` draws a title and its badge: the text in a box that shrinks (`minWidth={0}`), then 4px on, the mark in a box that keeps its width. That box is the 12px one of the footer's heading, with the mark in its middle (`boxedMark()` in `tree.tsx`, which both use), so a dot that shrinks or goes out moves nothing, and the name is shortened at the same place for every status. Without `tail`, the label is drawn as today. `changeList()` passes it for changes that aren't archived.

*Alternatives:*

- **Before the name, as in the footer.** `treeNode()` can do that already (a branch's `mark`), but a marked row's name would start 16px after the others', or every row would give up 16px.
- **Before the count.** An orange dot would stand next to a count that is orange itself while a change is in progress. `changeStatus()` also draws the end of the footer's rows, where the dot would repeat the session's own.

### The gray dot is an image too

`leafMark()` draws the gray dot as it draws the small blue one, from `src/shared/ui/gray-dot.png`: 7px wide in the middle of the 10px box. `LeafMark` gets `{ dot: 'gray' }` in place of `{ dot: 'muted' }`, which only the idle chats use. The file is the blue dot's, 64 by 64 px with the same edge, in one color, `#808080`.

One gray has to serve both themes, as the blue does. Orca's muted text is `#acacac` in the dark theme and `#696969` in the light one. `#808080` has a contrast of about 5:1 on the dark background and 4:1 on white, over the 3:1 that a graphic needs. `#acacac` would have 2.3:1 on white.

*Alternatives:*

- **A `Box` 7px wide with `radius="full"`.** Its backgrounds are the theme's surfaces and faint tints of its tones: the muted one has 1.3:1 in the dark theme and 1.1:1 in the light one.
- **A smaller character.** None fits (see Context).
- **Leaving it at 9px in the theme's gray.** The person asked for the small one: a session that finishes its turn then comes to rest at the size its dot pulses down to.

### Room in the layout

A marked row draws up to 5 nodes more: the name's own box, the mark's box, and the image in its two boxes. `countThatFit()` takes them off for each listed change that has a dot. There are 10 at most, as many as the answer has open chats. A dot that comes after an expansion fits in the 500 that `countThatFit()` leaves over. The footer's own count stays: it already takes each mark as an image.

## Risks / Trade-offs

- [The dot says its status by color and movement alone, and Orca has no tooltip for a dot] → The session's row in the footer says it in words. The images keep an empty `alt`, as the footer's do.
- [No dot can look like nobody works on the change, where the hook isn't installed or the agent isn't Claude Code] → The README says that the dots come from the timing hook's logs. The About page already says when the hook is missing.
- [A session that finished a change and went on to other work keeps its gray dot there] → The hook takes that session as still on the change, and the footer lists the change under it. Archiving the change ends it.
- [A line that a session writes to another change's log on the way, as when it archives that one without the skill, takes the dot along] → Its next line on its own change brings it back.
- [Orca loads an image anew when its file changes and draws a gray block meanwhile, so a dot turning from blue to gray or back could flash] → Checked on the live panel, with a session's turn starting and ending. The block would be as small as the dot, and gray.
- [The gray no longer follows the theme] → It stays readable on both of Orca's own themes, and the dot's meaning doesn't rest on its exact shade.
