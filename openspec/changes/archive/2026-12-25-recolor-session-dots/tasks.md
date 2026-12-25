# Tasks

## 1. Baseline

- [x] 1.1 Run `pnpm install` and `pnpm run types`, then `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`. Verify that each exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count. Baseline: 844 tests.

## 2. The dots

- [x] 2.1 Make `src/shared/ui/yellow-dot-dark.png` and `yellow-dot-light.png` from `blue-dot.png` with a throwaway script in the scratchpad: the same size and alpha, every pixel `#eab308` and `#906406`. In `src/shared/ui/tree.tsx`, have `LeafMark` and `leafMark()` draw the pulsing dot, full at 9px or small at 6px, from the image for the theme, and a muted ● (design: "The pulsing dot is an image, the still ones are text"). Leave the blue and gray ones until 2.2. Test in `tree.test.tsx` both sizes of the pulsing dot around the same middle, from one file, the other file once the theme changes, and the muted dot. Verify that `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 2.2 In `chatMarks` (`src/widgets/changes/list.tsx`), give each status its new mark, then delete the blue and gray marks from `tree.tsx`, with `blue-dot.png` and `gray-dot.png`. Bring the doc comments up to date. Test in `sessions.test.tsx` and `list.test.tsx` the scenarios of sessions' "Footer heading" and "Status of an open session" and of change-list's "Several sessions on one change", and correct the size that the test of the longest footer expects. Verify that it stays under the 2,061 that `sessionsNodes()` allows, that nothing in `src/` names the two deleted files, and that `pnpm test`, `pnpm run typecheck`, `pnpm run lint` and `pnpm run check` pass.
- [x] 2.3 Rename `blink()` to `pulse()` and `isMarkLit()` to `isMarkFull()`, and have the step flip only while a session needs the person (design: "Only a session that needs the person has the panel drawn"). Bring the comments in `data.ts`, `setup.ts` and `versions.test.ts` up to date. Test in `setup.test.ts` and `list.test.tsx` the scenarios of sessions' "Pulsing mark" and of change-list's "Session's dot on a change's row": the pulsing mark at 9px and 6px in turn and never missing, one draw a second meanwhile, no draw while sessions only work, the still yellow dot once the person answers, and the boxes and titles where they were. Verify that `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 2.4 In `CLAUDE.md`, bring up to date what is said of the marks under "Reading" and of the images under "Orca limits", and add there that Orca refuses an animated PNG or WebP in a panel, and that a panel can read whether the theme is light or dark. Verify each statement against the code.

## 3. What people are told

- [x] 3.1 In `README.md`, say how each circle looks now, and call the progress line of an unfinished change yellow. In the code comments and test names that call Orca's warning tone orange, say yellow. Add a minor changeset, `.changeset/recolor-session-dots.md`. Verify that `grep -rni orange README.md src` finds nothing, that `pnpm test` and `pnpm run lint` pass, and that `pnpm exec changeset status` shows a minor bump.
- [x] 3.2 Make the README's picture, `images/panel.png`, again over the sample changes, with the same three views and callouts, and correct "a blue circle" in its alt text. Ask the person to hide or minimize Orca's window for that. Verify by looking at the picture that the new dots show, that each callout sits on what the legend names, and that the alt text describes it.

## 4. Integration checks

- [x] 4.1 Check shots at 220, 280 and 350 px, in light and dark, of the panel's states with sessions in `src/panel.check.ts`, and of the pulsing dot at both sizes on the live panel, as a scenario's shot draws a placeholder for an image. Ask the person to hide or minimize Orca's window for that. Verify that the three dots look the same size and stand on one line, that the pulsing dot at its largest looks like the working one in each theme, and that the small one has the same middle as the full one (if not, use 5px: design, Risks).
- [x] 4.2 With the panel loaded by `pnpm run dev`, follow a session's turn on the live panel, on this change. If loading exits 3 with `approval_required`, tell the person what it grants, and load only once they agree. Verify that the dot is yellow and still while the agent works, pulses while it waits for the person and is gray once it is done, in the list and in the footer alike, that no block flashes as it starts to pulse, and that `orca plugin logs local.openspec-logbook` shows no new error. Ask the person whether the pulse is easy enough to notice, and use 5px if it isn't (design, Risks).
- [x] 4.3 Run the commands of task 1.1 again, but for the install, with `pnpm run release:check` and `openspec validate recolor-session-dots --strict`. Verify that each exits 0, that the test count is the baseline plus this change's new tests, and that `git status` shows nothing left over from the trials.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill and commit it in the same turn.
