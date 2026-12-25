# Design

## Context

See `proposal.md` for the motivation. What shapes the approach, from today's code, OpenSpec CLI 2.4.1 and trials in throwaway projects:

- **`goal` is a known key** of `.openspec.yaml`. `openspec new change <name> --goal "<text>"` writes it, the CLI accepts one added later, and nothing in the CLI reads it. A key of our own would get a warning on each `openspec status`.
- **The forms the CLI writes:** plain on one line; plain or single-quoted, folded onto indented lines past 80 characters; double-quoted with `\"`; a `|-` block for a text with line breaks; and `" "` for a blank one, which it accepts.
- **The reader** (`readMetadata()` in `src/openspec-reader/scan.ts`) goes over the file line by line, as the plugin has no package for YAML. The file's text is already part of what tells whether a change's folder reads the same (`isSameRead()`), so a goal added or edited gives a new list by itself.
- **A change's details** (`changeDetails()` in `src/widgets/changes/details.tsx`) start in the list with 4px of space, the progress row and the strip. Its page draws them with `head: false`, as its dashboard and strip are pinned above.
- **`openspec instructions proposal`** is the command that every skill that writes a proposal runs first: propose, new, continue and explore alike.
- **The hook** runs as one script after every Bash call, and prints nothing. Its tests check that for each run.
- **Text from a hook reaches Claude:** a throwaway plugin that answered `openspec instructions proposal` with `additionalContext` had a Haiku 5.5 session write a fitting goal of 71 characters, in a project without a rule of its own. It was one session. The timing hook ran beside it, and the log kept its times and tokens.

## Goals / Non-Goals

**Goals:**

- No further file read, request or draw while nothing changes.
- A change without a goal draws exactly what it draws today, in both places.
- One text for the agent, in the plugin and in the README's rule alike.

**Non-Goals:**

- Telling anyone about a goal's length or wording, in the panel or in the hook.
- A YAML parser. The reader takes the forms above, and a form it doesn't know costs at most an odd-looking goal.
- Writing a goal from the hook. It has no words for one, and only Claude edits the person's files.

## Decisions

### The goal is the description

`Change` gets `goal?: string`, set only when there is a text.

*Alternatives:*

- **The first sentence of the proposal's "Why".** It states the problem, runs from 45 to 372 characters in this repository's archive, and takes one more file read for each change on every read.
- **The first bullet of "What Changes".** 103 to 553 characters, and only part of the change.
- **`--description`.** It writes a `README.md` into the change's folder.
- **A model called by the worker.** It costs money and time and needs access, for a sentence that the agent can write while it plans.

### `readMetadata()` learns the goal's forms

After a line that starts with `goal:`, the reader takes the lines that follow as long as they are indented or blank. Then:

- a first line of `|` or `>`, with or without its signs, is left out, and the rest is the text as it stands;
- a text in single quotes loses them, and `''` in it is one `'`;
- a text in double quotes loses them, and its escapes are read, all that YAML has, as the CLI's writer uses more than JSON's. A line of it that ends in a `\` that isn't escaped itself joins the next one with nothing between them: the writer ends a line so within a word that is too long for it, such as a link;
- a plain text ends at a `#` after a space, as the other keys do.

Every run of white space becomes one space, and a text that is empty by then is no goal. One over 300 characters is cut, with an ellipsis at its end: Orca refuses a layout with a text over 16,384 characters and keeps the last one, so a goal made from a whole brief would stop the panel, and one of a few thousand would fill the header, which doesn't scroll. The reader cuts it, so no view has to. The other keys stay as they are: they fit on one line.

### In the list, a muted line right under the name

With a goal, `changeDetails()` starts with a muted 12px line, keyed `<id>-goal-<change>`, from where the name starts. It has no padding, unlike a `mutedLine()`, and it goes over half of the room that the name's row leaves under its text: the row is as tall as its button, 24px, and the name's line is 16px, so 4px stay empty under it. With `children.snug`, `treeNode()` puts the row in a box of 22px, so what is under it starts 2px under the name. The row has that box, at its own height, while the details are hidden too: were it there only for shown ones, the button that shows them would be a new element after each press, and lose the keyboard's focus. Orca's Box takes no negative margin. The guide starts 2px higher too, and the lowest 2px of the chevron's button lie under what follows. The space over the progress row stays, now under the goal, and is 6px there in place of 4px: a row has room of its own under its text, and the goal's line has none. It is drawn only with `head`, so a change's page doesn't show it twice.

It is muted because the names are what people scan the list for, and with several changes open, a line in full color under each would compete with them.

*Alternative:* the goal under the name in collapsed rows too. It would double each row's height, where the list is for seeing many changes at once.

### On the page, a line of its own under the title, as wide as the panel

The goal comes between the name's line and the facts, in muted 12px text, as in the list. The facts go on right after it in the same Text, after a dot. After a goal they start without a capital, and no line starts with a dot. The paragraph starts where the name does and goes on to the panel's right edge, under the header's buttons.

The header was one row, the whole title beside the buttons, so whatever stood under the name had only the room that the buttons leave, about 200px in a panel 280px wide. It now has two rows: the title's line with the buttons, then what is under both. So a page gives the header a `PageTitle` (`src/shared/ui/text.tsx`), `{ line, under }`, in place of one node. `badgedTitle()` draws the name and its badge alone, and `underTitle()` the goal and the facts, `inset` in. The tabs' title uses it too, for its facts alone, so they have the panel's whole width as well. The About page has nothing under its title.

The title itself is medium, one step bolder than other text, on every page, so that it stands out from what is under it.

A goal of 80 characters takes two or three lines in a panel 280px wide, of a header that doesn't scroll. That is what the limit in the text for the agent is for.

*Alternative:* one line with an ellipsis. Orca's Text has no tooltip for the rest, so the end of the sentence would show nowhere.

### Room in the layout

A goal's line draws 4 nodes, and the shorter box around the name's row 1. `countThatFit()` takes 5 off for each change with a goal, on every view.

### The hook tells Claude, and only then prints

After a Bash call that succeeded, whose command calls `openspec … instructions` with `proposal` as an argument of its own, the hook prints `additionalContext` for `PostToolUse`:

> When you write this proposal, also set `goal` in the change's `.openspec.yaml`: one sentence of at most 80 characters, in double quotes, that says what the change does, not the problem it solves. Leave a goal that still fits as it is, and update it when the proposal's scope changes.

- It is matched with the pattern for a call of the CLI that the script has (`CLI`), so a package's name and version, options before the artifact and a line break after `\` are fine, and a change named `rework-proposal` doesn't match.
- It comes under the same condition as the log: an `openspec/changes` folder, and no copy of the hook in the project's settings. It comes after the run's work, so an error there, which goes to `errors.log`, doesn't keep it back.
- It is sent on every such command, with or without a goal there. To find out, the hook would have to work out the change and read its file, and the text covers both.

*Alternatives:*

- **An OpenSpec preset** in this repository. A trial with two linked presets showed that a change gets the rules of one alone, so a single rule of ours would take the place of a team's own preset. It also has to be linked in each project.
- **The README's rule alone.** It works for every agent, but only for the people who paste it. It stays, for the others.
- **After `openspec new change`.** At that point the agent may not have settled what the change does.
- **A plugin of its own.** People would have to find and install a second one, for one sentence.

### This repository's own config stays as it is

Whoever works here with Claude Code runs the plugin, so a rule in `openspec/config.yaml` would only tell Claude the same twice.

### The archived changes' goals are written once, by hand

The agent that applies this change reads each archived proposal and adds one line to its `.openspec.yaml`. This moves nothing in the panel: the archive's order and its rough spans come from the folders' dates and the logs, and the hook looks only at active changes.

## Risks / Trade-offs

- [The agent skips the goal, or writes a long one] → The panel shows nothing, or all of it. Tried with three sessions before the release (tasks). The person can add or shorten the line by hand.
- [The goal goes stale when the scope changes] → The text asks for an update, but an agent sees it only when it runs the command again. `design.md` or `tasks.md` alone don't bring it.
- [An agent that asks for all artifacts in a shell loop never writes `instructions proposal`] → It gets no text. The skills run the command for each artifact, so this stays as it is.
- [A plugin that only logged now influences what Claude writes, in every project where it is on] → The plugin's and the marketplace's descriptions, the About page, the README and the changelog say so. The text is one fixed sentence or two, in the script, and nothing from the project goes into it.
- [`goal` could get a meaning of its own in a later CLI] → It is described as the change's goal there too, and the panel only reads it.

## Migration Plan

The panel and the plugin share a version, so one release brings both. Either works without the other: a new panel shows the goals it finds, and an old one ignores them. People get the hook's part once they update the plugin and start a new session or run `/reload-plugins`. Going back to an earlier version leaves the goals in the files, where nothing minds them.
