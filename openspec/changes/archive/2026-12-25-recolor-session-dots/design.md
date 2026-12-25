# Design

## Context

See proposal.md for why. What shapes the approach:

- `chatMark()` in `src/widgets/changes/list.tsx` picks a session's mark from its status and from the step that `blink()` (`src/entities/chat/data.ts`) flips on each heartbeat. The list and the footer both use it, so they always agree.
- `leafMark()` in `src/shared/ui/tree.tsx` draws a mark: a character in one of Orca's tones, or an image in a box that sets its width. The character ● at Orca's smallest text size has ink 9px across, in a 10px box.
- The yellow is Orca's warning tone: `#eab308` as text in the dark theme and `#906406` in the light one (worked out from the styles of Orca 1.4.321). A plugin can use a tone for text and borders, not for an image.
- Orca animates nothing for a plugin but its `Spinner`, which is 16px wide and gray. It refuses an animated PNG or WebP in a panel. So each step of a pulse is a draw of the whole panel.
- A panel can read the theme, light or dark: `env.theme.colorScheme` of `orca`, which draws the panel again when it changes.

## Goals / Non-Goals

**Goals:**

- One place still decides how a status looks, for the list and the footer alike.
- No draw of the panel for a session that only works.

**Non-Goals:**

- A pulse smoother than one step a second.
- The exact yellow of a theme that isn't Orca's own.

## Decisions

### The pulsing dot is an image, the still ones are text

| Status | `LeafMark` | Drawn as |
|---|---|---|
| needs you | `{ dot: 'warning', pulse: 'full' }`, and `pulse: 'small'` at every other beat | an image, 9px and 6px wide in the 10px box |
| working | `{ dot: 'warning' }` | ● in the warning tone |
| idle | `{ dot: 'muted' }` | ●, muted |

No text is smaller than the 9px dot, so the one that shrinks has to be an image, at both of its sizes: Orca shows a gray block each time an image comes in place of something else, which a change from text to image and back would do at every beat. The still dots follow the theme by themselves and need no image. The gray one was an image only because no text is as small as 7px. So `blue-dot.png` and `gray-dot.png` go.

There is one image for each theme, `src/shared/ui/yellow-dot-dark.png` in `#eab308` and `yellow-dot-light.png` in `#906406`, and `leafMark()` picks one by `env.theme.colorScheme`. Each is the blue dot's file in another color: 64 by 64 px with the same edge.

Alternatives, for a yellow dot that shrinks:

- **One image for both themes.** `#eab308` has a contrast of 1.9:1 on white, under the 3:1 that a graphic needs, and a yellow that has enough on both would differ from the working dot's in each.
- **A smaller character in the warning tone.** Geist's bullet • is 2.7px wide at the smallest text size and 4.2px at the largest and boldest, where it sits 0.8px too low, so the dot would drop as it shrinks. ⏺ would be 6.6px, but Geist lacks it, and another system could draw it as an emoji.
- **● and ○ in turn.** They have the same place and size, but ○ marks a task that isn't done, and it doesn't look like a pulse.
- **Boxes with borders in the tone, one in another.** The progress lines are drawn so, but round ones leave seams at a fractional zoom, and each dot would take several more nodes.

Alternatives, for the color:

- **A true orange for a session that needs the person**, as in Orca's sidebar. It tells the two statuses apart without movement. The person looked at it and chose yellow.
- **Blue for a session at work, as now.** The person chose yellow, as Orca's sidebar has it.

### The pulse goes from 9px to 6px

At its largest, the pulsing dot is as large as the others, as the person asked, and it shrinks from there. The blue dot went to 7px. This one shrinks by a third, as the pulse alone tells it from a working session's dot, and it replaces a dot that went out altogether. Both sizes come from one file, as Orca loads an image anew when its file changes.

Alternatives:

- **10px and 7px.** The waiting dot would be larger than the others half the time.
- **Four small steps a second.** It is softer, at four draws of the panel a second.

### Only a session that needs the person has the panel drawn

`blink()` becomes `pulse()`, and `isMarkLit()` becomes `isMarkFull()`, as nothing goes out any more. The step flips only while the answer's `needYou` is over 0, or once more to come back to the full size. `needYou` counts the sessions that the list leaves out too, but those that need the person come first, so the footer then lists at least one.

### The size of a layout

A mark is still at most an image in two boxes, so what `sessionsNodes()` and `countThatFit()` allow for stays as it is: 2,061 for the footer and 5 for a dot on a row. The marks that reach it are now those of sessions that need the person, so the test of the longest footer, where all of them do, counts more than its 2,014.

### The docs call the warning tone yellow

The README and several code comments call it orange. They are changed to "yellow", the color that people see. The specs say "the warning color" of counts and progress lines already.

## Risks / Trade-offs

- [For one second in two, the dot of a session that needs the person looks exactly like that of one at work. On a change's row and in the collapsed footer, no word tells them apart] → The person knows this and chose it. The footer's rows say "needs you" and "working", and the sessions that need the person come first. If the pulse is too easy to miss, 5px in place of 6px makes it stronger, with no change to the specs.
- [In a theme that isn't Orca's own, the image's yellow may differ from the warning tone's] → The difference is one of shade, and the dot stays readable, as the theme is still light or dark.
- [The working dot has the color of the count at the end of its row] → It stands right after the name, away from the count, and both mean work under way.
- [Orca draws a gray block until an image is loaded, so a dot that starts to pulse could flash, as could one after a change of theme] → The same held for the blue one, which was checked on the live panel. Check it again there.
- [In light, Orca mixes the theme's text color into its yellow, so under a light theme that a plugin brings, the still dots are a shade off the image: `#976b0f` against `#906406` in GitHub's] → Accepted: a panel can read only whether the theme is light or dark, and the two are hard to tell apart in the shots.
- [At 6px in a box that centers it, the dot's edge may fall between pixels] → Check shots in both themes. If the dot looks off its middle, use 5px, which leaves the same half pixel on each side as 9px does.
- [The idle dot becomes lighter in the dark theme, `#acacac` for `#808080`, and larger] → The person asked for the size, and the tone is that of the word "idle" on its row.
