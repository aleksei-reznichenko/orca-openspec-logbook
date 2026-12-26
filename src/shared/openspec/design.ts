/**
 * Parses a change's `design.md` into what the panel draws: its sections (see `parseSections`), with the decisions as
 * rows of their own. OpenSpec's template names the "Decisions" section and gives no form for what is in it, so a
 * design that heads no decision with `###` shows that section's text as it is.
 */

import type { Block, Sectioned } from './markdown'
import { parseBlocks, parseSections, splitAt } from './markdown'

/** A decision: its heading's text without marks, and what the file says up to the next one. */
export type Decision = { title: string; blocks: Block[] }

/**
 * A `##` section, titled as the file has it. Only the "Decisions" section has `decisions`, and only where it heads
 * some; its `blocks` are then what comes before the first.
 */
export type DesignSection = {
  title: string
  blocks: Block[]
  decisions?: Decision[]
}

/** A design, in its sections. */
export type Design = Sectioned<DesignSection>

/** Parses the text of a `design.md` (see this file's header). */
export function parseDesign(text: string): Design {
  return parseSections(text, ({ title, lines }): DesignSection => {
    const { before, parts } =
      title.trim().toLowerCase() === 'decisions'
        ? splitAt(lines, 3)
        : { before: lines, parts: [] }
    const decisions = parts.map((part) => ({
      title: part.title,
      blocks: parseBlocks(part.lines),
    }))
    return {
      title,
      blocks: parseBlocks(before),
      ...(decisions.length === 0 ? {} : { decisions }),
    }
  })
}
