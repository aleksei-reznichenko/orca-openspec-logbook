# Tasks

## 1. Baseline

- [x] 1.1 Run `pnpm run types`, then `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`. Verify that each exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count. Baseline: 845 tests.

## 2. Reading the goal

- [x] 2.1 Add `goal?: string` to `Change` (`src/shared/openspec/change.ts`), and have `readMetadata()` read it and `changeOf()` pass it on (design: "`readMetadata()` learns the goal's forms"). Test in `scan.test.ts` the scenarios of panel-data's "A change's goal", with the texts that `openspec new change --goal` 2.4.1 wrote: plain, double-quoted with `\"`, single-quoted with `''`, folded in both, a `|-` block and `" "`; also a comment, CRLF, a key right after the goal's lines, and that `schema`, `skip_specs` and `created` read as before around it. Test that an edited goal gives the list a new version, and an unchanged one the same object. Verify that `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 2.2 Give some of the sample changes goals in `src/entities/change/samples.ts`, active and archived, leave some of each without, and say so in the comment that lists what each covers. Test in `samples.test.ts` which have none and that each goal has at most 80 characters. Verify that `pnpm test` passes.
- [x] 2.3 In `CLAUDE.md`, add `goal` to what "Data" says of `Change`. Verify it against the code.

## 3. Showing the goal

- [x] 3.1 Start a change's details in the list with its goal, right under its name (design: "In the list, a muted line right under the name"), and count it in `countThatFit()` (design: "Room in the layout"). Test in `list.test.tsx` the scenarios of change-list's "A change's goal under its row" and the two modified requirements, that a change without a goal draws the same tree as before, and that with a goal on each of enough changes that not all fit, the layout after "Expand first <number>" stays within Orca's limit. Correct the 5 nodes in the design if the test counts another number. Verify that `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 3.2 Draw what is under a title in a row of its own under the header's buttons, with `underTitle()` in `src/shared/ui/text.tsx`, and have `changePageTitle()` pass the goal (design: "On the page, a line of its own under the title, as wide as the panel"). Test in the pages' tests the scenarios of change-page's "Goal under a change's name", for an active and an archived change, that the tabs' facts are in that row too, and that the About page has none. Verify that `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 3.3 Add states to `src/panel.check.ts` over a worktree: a list with an expanded change whose goal has 80 characters beside one without a goal, and the page of the first. Verify that `pnpm run check` passes and draws both.
- [x] 3.4 In `CLAUDE.md`, say where the goal shows in the notes on `src/widgets/changes/` and `badgedTitle()`. Verify each statement against the code.

## 4. Asking for the goal

- [x] 4.1 Have `claude-plugin/hooks/openspec-timing.mjs` print the text after `openspec instructions proposal` (design: "The hook tells Claude, and only then prints"), and correct its header, which says that it prints nothing. Test in `openspec-timing.test.mjs` the scenarios of timing-log's two new requirements, with the exact output as JSON; also options before the artifact, a package's name and version, a line break after `\`, a change named `rework-proposal` with another artifact, and a run that fails to write its log. Keep the check that every other run prints nothing. Verify that `pnpm run test:hooks` and `pnpm run lint` pass.
- [x] 4.2 Say that the plugin also asks Claude for each change's goal in `claude-plugin/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json` and the hook's part of `src/pages/about/page.tsx`, with its test. Verify that `pnpm test` passes and that `claude plugin validate --strict` passes on the repository's root and on `claude-plugin/`.
- [x] 4.3 Try the hook in three real sessions at once, each in a throwaway Git project of its own in the scratchpad, with `claude --plugin-dir claude-plugin`, a different feature each and a prompt that doesn't mention a goal. Feed the prompts as `stream-json` with a human origin, so that the hook reads amounts. Verify that each change has a goal of at most 80 characters that says what it does, that its `timing.jsonl` has `ms` and `use` on the lines after the prompt, and that `errors.log` got nothing. Write the three goals at the end of this line. If one is missing or doesn't fit, tell the person before going on. The goals, on 2026-12-25, from two sessions on Sonnet 5.6 and one on Haiku 5.5 (the second): "Add a search command that prints only the notes containing the given text", "Add a dark theme that follows the system setting and can be switched by hand." and "Export all invoices of a chosen month as one CSV file via the HTTP API". One phase line has `ms` alone: its request is on the next line, and each log's requests and tokens add up to its transcript's.
- [x] 4.4 In the Purpose of `openspec/specs/timing-log/spec.md`, add what the plugin tells Claude, as a delta can't change a Purpose. In `CLAUDE.md`, say it in the overview and under "Timing". Verify that `openspec validate --specs --strict` passes for `timing-log`.

## 5. Goals for the archived changes

- [x] 5.1 Read the `proposal.md` of each of the 37 archived changes, and add `goal:` to its `.openspec.yaml`: one sentence of at most 80 characters that says what the change does. Verify with a throwaway script over `readArchive()` that 37 changes have a goal, none longer than 80 characters and no two the same, and that each reads as the file has it. Verify with `git diff --stat` that each of the 37 files gained one line and nothing else in the archive changed. Show the person the list of names and goals to correct.

## 6. What people are told

- [x] 6.1 In `README.md`, say where the goal shows, that the plugin asks Claude to write it, and how to have another agent do it, with the rule for `openspec/config.yaml` in the hook's words. Verify that the rule reaches the agent as written: paste it into a throwaway project and look for it in `openspec instructions proposal --change <name> --json`.
- [x] 6.2 Add a minor changeset, `.changeset/show-change-goals.md`, for the goal in the panel and for the plugin that now asks Claude to write it. Verify that `pnpm exec changeset status` shows a minor bump.
- [x] 6.3 Make the README's picture, `images/panel.png`, again over the sample changes, with the same views and callouts. Ask the person to hide or minimize Orca's window for that. Verify by looking at the picture that the goals show, that each callout sits on what the legend names, and that the alt text still describes it.

## 7. Integration checks

- [x] 7.1 Check shots at 220, 280 and 350 px, in light and dark, of the states added in 3.3. Verify that the goal wraps in both places with no word cut, starts under the name, runs on under the header's buttons without touching them, and that the change without a goal looks as in a shot from before this change.
- [x] 7.2 With the panel loaded by `pnpm run dev`, open this change's page over the worktree's changes, and edit its goal in `.openspec.yaml`. If loading exits 3 with `approval_required`, tell the person what it grants, and load only once they agree. Verify that the new goal shows within a few seconds in the list and on the page, that the archived changes show theirs, and that `orca plugin logs local.openspec-logbook` shows no new error. Put the goal back.
- [x] 7.3 Run the commands of task 1.1 again, with `pnpm run release:check` and `openspec validate show-change-goals --strict`. Verify that each exits 0, that the test count is the baseline plus this change's new tests, and that `git status` shows nothing left over from the trials.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill and commit it in the same turn.
- A change made with a preset, whose `.openspec.yaml` names no `schema`, is read as a spec-driven one: a fix of its own.

## 8. Code review

- [x] 8.1 In `readGoal()` in `src/openspec-reader/scan.ts`, join a double-quoted goal's lines as YAML does, with nothing between them after a `\` at a line's end, and read YAML's escapes, not only JSON's (design: "`readMetadata()` learns the goal's forms"). Test in `scan.test.ts` with a goal that the CLI folded within a link. Verify that `pnpm test` passes.
- [x] 8.2 Cut a goal over 300 characters there, with an ellipsis at its end, as Orca refuses a layout with a text over 16,384. Test in `scan.test.ts` panel-data's "Length of a goal". Verify that `pnpm test` passes.
- [x] 8.3 Give the row of a change with a goal the same boxes whether its details show or not, so that the button that shows them stays the same element and keeps the keyboard's focus, and count its box for hidden ones too in `countThatFit()`. Test in `list.test.tsx`. Verify that `pnpm test` and `pnpm run check` pass.
- [x] 8.4 Have the plugin's text and the README's rule ask for the goal in double quotes, as a colon or a `#` in a plain one breaks or cuts it. Verify that the text in both is the same and that `pnpm test` passes.
- [x] 8.5 Run the commands of task 7.3 again. Verify that each exits 0.
