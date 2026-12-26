/**
 * Parses a change's `proposal.md` into what the panel draws: its sections (see `parseSections`), with the capabilities
 * as rows of their own. Left out, besides what every file's parse leaves out, is only a "None." under a kind of
 * capability.
 */

import type { Block, RawItem, Sectioned } from './markdown'
import {
  fenceTracker,
  isBlank,
  parseBlocks,
  parseSections,
  RULE,
  splitAt,
  takeList,
  textOf,
} from './markdown'

/** A capability that the proposal names, and what it says `about` it. */
export type Capability = {
  name: string
  change: 'new' | 'modified'
  about: Block[]
}

/**
 * A `##` section, titled as the file has it. Only the "Capabilities" section has `capabilities`, and its `blocks`
 * are then what else it says.
 */
export type ProposalSection = {
  title: string
  blocks: Block[]
  capabilities?: Capability[]
}

/** A proposal, in its sections. */
export type Proposal = Sectioned<ProposalSection>

/** "None" alone, with or without its marks: there is nothing to list. */
const isNone = (line: string) => /^[_*(]*none[_*).]*$/i.test(line.trim())

/** Whether a block is such a "None", in italics too. */
function saysNone(block: Block): boolean {
  if (block.kind === 'list' || block.kind === 'code') return false
  return isNone(block.kind === 'markdown' ? block.content : textOf(block.spans))
}

/** The first line of a capability's item: its name as code, and what follows it. */
const CAPABILITY = /^(?:\*\*)?`([^`]+)`(?:(:?)\*\*)?[ \t]*(.*)$/
/** The same for a name in bold or without marks, which has to be written as names are, such as `user-auth`. */
const PLAIN_CAPABILITY =
  /^(\*\*)?([a-z][a-z\d]*(?:[-/][a-z\d]+)*)(?:(:?)(\*\*))?(?=[\s:–—(]|$)[ \t]*(.*)$/
/** Words that start a remark, and are no name without marks. */
const REMARK = /^(?:none|notes?|todo|tbd|n\/a)$/

/** A capability's name in the first line of its item, the colon in its bold text, if any, and what follows it. */
function nameIn(
  line: string
): { name: string; colon: string; rest: string } | undefined {
  const [, name, colon = '', rest = ''] = line.match(CAPABILITY) ?? []
  if (name !== undefined) return { name: name.trim(), colon, rest }
  const [, opens, plain, inside = '', closes, after = ''] =
    line.match(PLAIN_CAPABILITY) ?? []
  if (plain === undefined || opens !== closes || REMARK.test(plain))
    return undefined
  return { name: plain, colon: inside, rest: after }
}

/** A capability from its item's lines, or `undefined` for an item of another form. */
function parseCapability(
  lines: RawItem,
  change: Capability['change']
): Capability | undefined {
  const found = nameIn(lines[0] ?? '')
  if (!found) return undefined
  const { name, colon, rest } = found
  const said = rest.match(/^(?:[:–—]|-(?=\s|$))[ \t]*(.*)$/)
  // Without a sign after the name, the item is a sentence that starts with it.
  if (!said && !colon && rest !== '' && !rest.startsWith('(')) return undefined
  return {
    name,
    change,
    about: parseBlocks([said?.[1] ?? rest, ...lines.slice(1)]),
  }
}

/** Whether what is left under a kind's heading only says why there is none of it, as in "None. No requirement changes." */
function saysWhyNone([first, ...others]: readonly Block[]): boolean {
  if (
    first === undefined
    || [first, ...others].some(
      (block) => block.kind === 'list' || 'items' in block
    )
  )
    return false
  if (first.kind === 'list' || first.kind === 'code') return false
  const text = first.kind === 'markdown' ? first.content : textOf(first.spans)
  return /^[_*(]*none\b/i.test(text)
}

/**
 * The "Capabilities" section: its capabilities, and whatever else it says but for "None" alone. What is left under the
 * heading of a kind keeps that heading, as nothing else would tell a new capability there from a modified one, but for
 * the reason why there is none.
 */
function parseCapabilities(lines: readonly string[]): {
  blocks: Block[]
  capabilities: Capability[]
} {
  const { before, parts } = splitAt(lines, 3)
  const blocks = parseBlocks(before)
  const capabilities: Capability[] = []
  for (const part of parts) {
    const kind = part.title
      .match(/^(new|modified) capabilities$/i)?.[1]
      ?.toLowerCase() as Capability['change'] | undefined
    if (!kind) {
      blocks.push(...parseBlocks([part.heading, ...part.lines]))
      continue
    }
    // The lines that hold no capability, in their order.
    const rest: string[] = []
    const isFenced = fenceTracker()
    for (let index = 0; index < part.lines.length; ) {
      const line = part.lines[index] as string
      if (
        isFenced(line)
        || RULE.test(line)
        || !/^ {0,3}[-*+](?:[ \t]|$)/.test(line)
      ) {
        rest.push(line)
        index++
        continue
      }
      const { items, end } = takeList(part.lines, index)
      for (const item of items) {
        const capability = parseCapability(item, kind)
        if (capability) capabilities.push(capability)
        else if (!item.every((text) => isBlank(text) || isNone(text)))
          rest.push(
            ...item.map((text, place) =>
              place === 0 ? `- ${text}` : text && `  ${text}`
            )
          )
      }
      index = end
    }
    const left = parseBlocks(rest).filter((block) => !saysNone(block))
    if (left.length > 0 && !saysWhyNone(left))
      blocks.push(...parseBlocks([part.heading]))
    blocks.push(...left)
  }
  return { blocks, capabilities }
}

/** Parses the text of a `proposal.md` (see this file's header). */
export function parseProposal(text: string): Proposal {
  return parseSections(text, ({ title, lines }): ProposalSection => {
    if (title.trim().toLowerCase() === 'capabilities')
      return { title, ...parseCapabilities(lines) }
    return { title, blocks: parseBlocks(lines) }
  })
}
