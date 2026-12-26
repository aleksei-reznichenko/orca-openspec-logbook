# Design

## Context

See proposal.md for the why, and the specs for what shows when. What shapes the approach:

- Orca keeps the Notes field as `comment` in its record of a workspace. No method of the plugin API returns it, and no event tells of an edit. Orca's CLI does return it: `orca worktree show --worktree <selector> --json` answers with the record, about 4 KB.
- The worker already finds Orca's CLI (`findOrca()`) and runs programs without a shell and with a time limit (`programRunner()`), both in `src/installer/programs.ts`. So far they run for the About page alone.
- `findWorktree()` in `src/worker.ts` gives the focused workspace's id, and says when it is on another machine.
- The chats' reads (`src/entities/chat/data.ts`) are the closest thing the panel has to this: apart from the changes' reads, one at a time, dropped on a new focus, and drawing nothing when they learn nothing.
- `underTitle()` (`src/shared/ui/text.tsx`) draws a `subtitle` in full color before muted facts with `bright`. That option is new and not committed yet.

## Goals / Non-Goals

**Goals:**
- The note never delays or breaks anything else in the panel.
- When Orca's plugin API gets the field, only the worker's way of reading it changes.

**Non-Goals:**
- A general way to run Orca's CLI from the panel. The panel can ask for the note of the focused workspace, and for nothing else.
- Keeping notes between runs of the panel.

## Decisions

### The worker asks Orca's CLI for the one workspace

`readNote(machine, workspaceId)` in `src/installer/note.ts` runs `worktree show --worktree <id> --json` and takes `result.worktree.comment`. It rejects when the CLI isn't found, exits with an error, takes over 10 s, or gives no text as `comment`.

The id from the plugin API is a selector as it is, `identity:…` or `folder:…`. An older worktree without an identity has a bare id, which gets `id:` before it. The id comes from Orca itself, not from the panel, and is one argument without a shell.

The file goes to `src/installer/` because `Machine`, `findOrca()` and the tests' `onMachine()` are there. A folder of its own would mean moving them and two more lint entries. That is worth it once a third thing runs a program.

Alternatives:
- `path:<path>` as the selector: Orca's own source warns that it can be ambiguous, where a project is registered twice.
- `worktree list` or `worktree ps`: they answer for every workspace, to use one.
- Orca's data file on disk: a private format, and the plugin promises to read no file outside `openspec` but its own.

### Orca 1.4.260 can give the note

`engines.orca` stays as it is. In Orca's source at the tag `v1.4.260`, `worktree show` exists, the record it returns has `comment`, the selectors `identity:`, `id:` and `folder:` work, and the plugin API gives ids in the same forms. This was read, not run: only 1.4.323 is installed here. If it proved wrong there, the read would fail, and a failed read shows no note.

### A request of its own, that sends only what shows

`openspec.note` takes no input and answers `{ note: string }` with the workspace it was read for (`ForWorkspace`). An empty `note` is a workspace without one, and also the answer for no workspace or one on another machine, for which nothing runs. A failure rejects the request.

The worker works out the first paragraph and cuts it, so the rest of a note never reaches the panel, and an answer is at most a few hundred bytes. The worker logs a failure's reason only when it differs from the last one's, as it could come every 5 seconds, and never logs a note.

Alternative: a field in the answer of `openspec.changes`. The changes would then wait for the CLI, and a workspace without an `openspec` folder would have no answer to carry the note.

### The first paragraph is the text up to the first blank line

`firstParagraph(text)` in `src/installer/note.ts` takes the first lines that aren't blank, up to the next blank one, and joins them with one space. It knows no Markdown: signs, headings and list items stay as they are written, as the person chose.

The cut to 300 characters is `shortened()`, which moves from `src/openspec-reader/scan.ts` to `src/shared/openspec/`, so a goal and a note are cut by one function. The installer may import from there, and not from the reader.

The panel draws the note in a `Text`, which takes the signs as text. Alternatives:
- Remove the signs of the Markdown. It reads better for a note that uses them, but the parser in `src/shared/openspec/markdown.ts` leaves links and struck text as they are, so notes would need a parser of their own beside it.
- Hand the paragraph to Orca's `Markdown`, which draws it. Its text is 14px, with no prop for size or color, and the facts couldn't go on in the same paragraph.

### The note has a slice of its own, read like the chats

`src/entities/workspace/` holds the note's atom and its reads: `readNote()`, `noteReads()`, `forgetNote()`, `startNoteReads()`. A slice can't import its sibling `entities/change`, so `setup` hands it `isForAnotherWorktree()` and whether the note can show, as it does for the chats.

- One read runs at a time. One asked for meanwhile follows it, so slow answers never pile up processes.
- An answer equal to the note held sets no atom, so the panel isn't drawn. A failed read sets nothing.
- One asked for while the note can't show is due, as the chats' are, and the next heartbeat that finds it can show reads it.
- `forgetNote()` goes wherever `forgetChats()` does, on a new focus and on the data switch, but for one case: Orca also tells of a new focus when the same workspace changes its branch or its name. The changes and the chats are dropped then, as another branch has others. The note is the workspace's, so it stays.

Alternative: put it in `entities/change`, where `worktreeName` is. That slice is already the largest, and a note is not about changes.

### The heartbeat reads the note only while the tabs show

`showsTabs()` in `src/app/navigation.ts` says whether the tabs layout shows over the worktree's changes. The heartbeat reads the note:

- on the first beat that finds the tabs showing after one that didn't: after the panel was hidden, or a change's page, the About page or the gallery showed;
- every 5 beats after the last read finished, by a count of its own, before the part of the beat that stops while the changes are being read.

`readShown()` reads it too, so also as the panel opens, on a new focus and on Refresh. On Refresh alone it waits for the note, for 2 seconds at most from the press, so the spinner goes once the new note shows, and a slow Orca doesn't hold the button back. Without that limit it could take 20 seconds: a read under way and the one after it, each up to 10. The changes don't wait: each lands as its own read ends.

Alternative: read on every beat of the changes, whatever shows. That is simpler by one function, but runs a process every 5 seconds for a page that never draws the note.

### The title row draws it as a change's page draws a goal

`tabsLayout()` gives `underTitle()` the note as `subtitle` with `bright`. `workspaceFacts()` writes "branch" in lower case, and `factsLine()` makes the first letter a capital when no note comes before it, as for a change's facts after its goal. Over the sample changes the note is always empty.

## Risks / Trade-offs

- [A process every 5 seconds] → It runs only while the tabs are visible. Here, 20 runs in a row took 0.87 s, about 43 ms each, of which 2 ms were the CLI's own CPU time. What Orca itself spends on each wasn't measured.
- [The CLI's JSON isn't part of the plugin API and may change] → `readNote()` checks what it takes, and anything else is a failed read. The tests hold a real answer's form.
- [The header grows by a line or more as the note lands, moving the list] → The note is read beside the first read of the changes, before which there is no list. Remembering the last note would avoid it, but would store the person's text in the plugin's data.
- [A note may hold something private, and the panel is seen in screenshots] → Only the first paragraph shows, and nothing stores, logs or sends it.
- [The bright text under a title isn't committed yet] → It is committed first, on its own.
- [On Windows, a program that the worker starts may open a console window for a moment, now every 5 seconds] → Programs are started with `windowsHide`. This wasn't tried on Windows.
- [Folder workspaces were not tried, as there was none to try on] → Orca's help and source name `folder:<id>` as a selector, and a test holds the command for one. If Orca refused it, the read would fail, and a failed read shows no note and no warning.
