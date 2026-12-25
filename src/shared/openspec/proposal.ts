/**
 * Parses a change's `proposal.md` into what the panel draws: the few things that proposals are made of, which are
 * paragraphs, bulleted lists, headings, bold text and inline code, with the capabilities as rows of their own.
 *
 * It is no Markdown parser. A block that holds anything else, or a sign of it, is kept as it is written
 * (`markdown`), for a component that draws Markdown. So a doubt costs a look, never a word. Left out are only the
 * file's title, HTML comments, and a "None." under a kind of capability.
 */

import { longestProposal } from './protocol'

/** A run of text in one style. */
export type Span = { text: string; bold?: true; code?: true }

/** An item of a bulleted list: its text, and `under` it its nested lists and its further paragraphs. */
export type ListItem = { spans: Span[]; under: Block[] }

/**
 * A part of the text. `markdown` is one kept as it is written; `items` is how many items it has, nested ones left
 * out, where it is a list.
 */
export type Block =
  | { kind: 'text' | 'heading'; spans: Span[] }
  | { kind: 'list'; items: ListItem[] }
  | { kind: 'markdown'; content: string; items?: number }

/** A capability that the proposal names, and what it says `about` it. */
export type Capability = { name: string; change: 'new' | 'modified'; about: Block[] }

/**
 * A `##` section, titled as the file has it. Only the "Capabilities" section has `capabilities`, and its `blocks`
 * are then what else it says.
 */
export type ProposalSection = { title: string; blocks: Block[]; capabilities?: Capability[] }

/**
 * A proposal: what comes before its first section, but for its title, and its sections in order. `text` is all of
 * it as Markdown, without what is left out of every proposal, its title and its comments, for one too large to
 * draw in parts. `whole` says that it is one already as text, as its links' addresses, each put in place, would make
 * it longer than one `Markdown` may be (see `longestProposal`): `text` then has them where the file does.
 */
export type Proposal = { intro: Block[]; sections: ProposalSection[]; text: string; whole: boolean }

/** A line that opens a code block, which may be the start of a list item's text; its sign is in group 1. */
const FENCE = /^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)*(`{3,}(?=[^`]*$)|~{3,})/
/** The same, where a block starts. */
const BLOCK_FENCE = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/
const HEADING = /^ {0,3}(#{1,6})(?=[ \t]|$)(.*)$/
const RULE = /^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/
/** A list item's start: its indent, its sign, and the space after it. */
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])([ \t]+|$)/
const QUOTE = /^ {0,3}>/
/** The line under a table's head. */
const TABLE_RULE = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/
/** The line under a heading that is marked by it (`Title`, then `---` or `===`). */
const UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/
/**
 * A line that Markdown takes for the address of the links of a name, `[name]: address`, with a title after it or
 * without: the name, the address with its title, and the address are in groups 1 to 3. A footnote isn't one.
 */
const LINK_ADDRESS =
  /^ {0,3}\[(?!\^)([^[\]]+)\]:[ \t]*((<[^<>]*>|[^\s<]\S*)(?:[ \t]+(?:"[^"]*"|'[^']*'|\([^()]*\)))?)[ \t]*$/
/** What an address holds and a word doesn't, so that `[BREAKING]: removed.` stays text. */
const IS_ADDRESS = /^<|[/#:]|\.\w/
/** A link that may be named so, `[text][name]` or `[name]`, or a piece of inline code, which holds none. */
const NAMED_LINK = /`[^`]*`|\[([^[\]]+)\](?:\[([^[\]]*)\])?(?![([:])/g
const FOOTNOTE = /^\[\^[^\]\s]+\]:/
const CHECKBOX = /^\[[ xX]\](?:[ \t]|$)/

/**
 * Tags that Markdown may draw as HTML. Any other, such as the `<name>` of a path in a sentence, is text, which a
 * component that draws Markdown might leave out.
 */
const HTML_TAG =
  /<\/?(?:a|b|br|code|del|details|div|em|h[1-6]|hr|i|img|ins|kbd|li|ol|p|pre|s|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|u|ul)(?:\s[^<>]*)?\/?>/i

/** Signs, outside inline code, of what only Markdown can draw: links, HTML, entities, escapes and struck text. */
const OTHER_SIGNS = [/\]\(/, /https?:\/\//i, HTML_TAG, /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/i, /\\[!-/:-@[-`{-~]/, /~~/]

/** Lists nested deeper than this are kept as they are written, as a layout can only be so deep. */
const deepestList = 6

const isBlank = (line: string) => line.trim() === ''

/** How far `line` is indented, in columns. */
function indentOf(line: string): number {
  let columns = 0
  for (const sign of line) {
    if (sign === ' ') columns++
    else if (sign === '\t') columns += 4 - (columns % 4)
    else break
  }
  return columns
}

/** `line` without `columns` columns of its indent, or without all of a shorter one. */
function dedent(line: string, columns: number): string {
  const indent = indentOf(line)
  return `${' '.repeat(Math.max(0, indent - columns))}${line.replace(/^[ \t]+/, '')}`
}

/** Tells for each line, given in order, whether it belongs to a code block, its opening and closing lines too. */
function fenceTracker(): (line: string) => boolean {
  let open: string | undefined
  return (line) => {
    if (open === undefined) {
      open = line.match(FENCE)?.[1]
      return open !== undefined
    }
    const sign = line.trim()
    if (sign.length >= open.length && sign === (open[0] as string).repeat(sign.length)) open = undefined
    return true
  }
}

/** A comment that starts a block, or the text of a list's item. */
const COMMENT_BLOCK = /^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)*<!--/
/** A list item's start at any indent. */
const ANY_ITEM = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/

/**
 * The lines of `text` without its HTML comments. As in Markdown, one that starts a block goes on to its end, over
 * blank lines, headings and code too, and one inside a paragraph ends in it (see `withoutInlineComments`). One in a
 * code block is text, as is one never closed.
 */
function withoutComments(text: string): string[] {
  const all = text.split('\n')
  /** The last line with a comment's end, so that a comment that starts after it is known to be never closed. */
  const lastEnd = all.map((line) => line.includes('-->')).lastIndexOf(true)
  const lines: string[] = []
  const isFenced = fenceTracker()
  const endsParagraph = (line: string) =>
    isBlank(line) || FENCE.test(line) || ANY_ITEM.test(line) || COMMENT_BLOCK.test(line) || interrupts(line)
  let index = 0
  while (index < all.length) {
    const line = all[index] as string
    if (isFenced(line)) {
      lines.push(line)
      index++
      continue
    }
    if (COMMENT_BLOCK.test(line)) {
      const start = line.indexOf('<!--')
      let last = index
      let end = line.indexOf('-->', start + 4)
      while (end < 0 && last < lastEnd) end = (all[++last] as string).indexOf('-->')
      if (end >= 0) {
        // What is around the comment is one line, looked at again: another may start in it.
        all[last] = line.slice(0, start) + (all[last] as string).slice(end + 3)
        index = last
        continue
      }
    }
    const from = index
    index++
    if (!isBlank(line) && !HEADING.test(line))
      while (index < all.length && !endsParagraph(all[index] as string)) index++
    for (const shown of withoutInlineComments(all.slice(from, index).join('\n')).split('\n')) lines.push(shown)
  }
  return lines
}

/** A paragraph's text without the comments in it. One in inline code, or whose sign is escaped, is text. */
function withoutInlineComments(text: string): string {
  if (!text.includes('<!--')) return text
  const signs = /\\[\s\S]|(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|<!--/g
  let shown = ''
  let at = 0
  for (let match = signs.exec(text); match; match = signs.exec(text)) {
    if (match[0] !== '<!--') continue
    const end = text.indexOf('-->', match.index + 4)
    if (end < 0) break
    shown += text.slice(at, match.index)
    at = end + 3
    signs.lastIndex = at
  }
  return shown + text.slice(at)
}

/**
 * `lines` with the links that name their address having it in place, `[text](address)`, so that each block has its own.
 * A line is taken for an address only where a link names it: any other, such as a label in brackets, stays text. Where
 * the addresses would make the text longer than one `Markdown` may be, it is `whole`: the lines stay as they are.
 */
function withAddresses(lines: readonly string[]): { lines: string[]; whole: boolean } {
  const isFenced = fenceTracker()
  const fenced = lines.map(isFenced)
  /** What a link names its address by. */
  const nameOf = (text = '', name = '') => (name || text).toLowerCase()
  const named = new Set<string>()
  for (const [index, line] of lines.entries()) {
    if (fenced[index]) continue
    for (const [, text, name] of line.matchAll(NAMED_LINK)) if (text !== undefined) named.add(nameOf(text, name))
  }
  const addresses = new Map<string, string>()
  let canStart = true
  const others = lines.map((line, index) => {
    const [, name = '', titled = '', address] = (canStart && !fenced[index] && line.match(LINK_ADDRESS)) || []
    // An address goes on with no paragraph: it follows a blank line or another address.
    canStart = address !== undefined || isBlank(line)
    if (address === undefined || !IS_ADDRESS.test(address) || !named.has(name.toLowerCase())) return line
    addresses.set(name.toLowerCase(), titled)
    return ''
  })
  if (addresses.size === 0) return { lines: [...lines], whole: false }
  let room = longestProposal - others.reduce((sum, line) => sum + line.length + 1, 0)
  const placed = others.map((line, index) =>
    fenced[index]
      ? line
      : line.replace(NAMED_LINK, (link, text?: string, name?: string) => {
          const address = text === undefined ? undefined : addresses.get(nameOf(text, name))
          if (address === undefined || room < 0) return link
          const placedLink = `[${text}](${address})`
          room -= placedLink.length - link.length
          return placedLink
        })
  )
  return room < 0 ? { lines: [...lines], whole: true } : { lines: placed, whole: false }
}

/** A heading's level and text, or `undefined` for another line. */
function headingOf(line: string): { level: number; text: string } | undefined {
  const [, signs, text] = line.match(HEADING) ?? []
  if (signs === undefined || text === undefined) return undefined
  // Signs at the end close the heading and are no part of it.
  return { level: signs.length, text: text.trim().replace(/(?:^|[ \t]+)#+$/, '') }
}

/** `text` as spans, or `undefined` where it holds a sign of what they can't show. */
function parseSpans(text: string): Span[] | undefined {
  type Mark = { sign: string; opens: boolean; closes: boolean; pair?: 'start' | 'end' }
  const parts: ({ text: string; code?: true } | Mark)[] = []
  /** The text outside inline code, with a letter for each piece of code: what the signs are looked for in. */
  let bare = ''
  let at = 0
  const addText = (end: number) => {
    if (end > at) parts.push({ text: text.slice(at, end) })
    bare += text.slice(at, end)
  }
  const marks = /`+|\*+|_+/g
  for (let match = marks.exec(text); match; match = marks.exec(text)) {
    const [sign] = match
    const end = match.index + sign.length
    if (sign[0] === '`') {
      if (sign.length > 1 || text[match.index - 1] === '\\') return undefined
      const close = text.slice(end).search(/(?<!`)`(?!`)/)
      // A backtick without another is one of the text's own, and so are the marks after it.
      if (close < 0) continue
      addText(match.index)
      const code = text.slice(end, end + close)
      parts.push({ text: /^ .*[^ ].* $/.test(code) ? code.slice(1, -1) : code, code: true })
      bare += 'x'
      at = end + close + 1
      marks.lastIndex = at
      continue
    }
    addText(match.index)
    parts.push({ sign, ...flanks(sign, text[match.index - 1], text[end]) })
    bare += sign
    at = end
  }
  addText(text.length)
  if (OTHER_SIGNS.some((other) => other.test(bare))) return undefined

  // Bold text: a mark of two signs that can open it, up to the next such mark that can close it.
  let start: Mark | undefined
  for (const part of parts) {
    if (!('sign' in part) || part.sign.length !== 2) continue
    if (start && part.closes && part.sign === start.sign) {
      start.pair = 'start'
      part.pair = 'end'
      start = undefined
    } else if (part.opens) start = part
  }
  // Two marks left that would pair are italics, or both at once. A mark without another is text.
  const opened = new Set<string>()
  for (const part of parts) {
    if (!('sign' in part) || part.pair) continue
    const sign = part.sign[0] as string
    if (part.closes && opened.has(sign)) return undefined
    if (part.opens) opened.add(sign)
  }

  const spans: Span[] = []
  let bold = false
  for (const part of parts) {
    if ('sign' in part && part.pair) {
      bold = part.pair === 'start'
      continue
    }
    const code = 'code' in part
    const last = spans.at(-1)
    const shown = 'sign' in part ? part.sign : part.text
    if (last && !code && !last.code && Boolean(last.bold) === bold) last.text += shown
    else spans.push({ text: shown, ...(bold ? { bold } : {}), ...(code ? { code } : {}) })
  }
  return spans
}

/** Whether a mark can open or close bold text or italics, by the signs around it, as CommonMark has it. */
function flanks(sign: string, before = ' ', after = ' '): { opens: boolean; closes: boolean } {
  const isSpace = (text: string) => /\s/.test(text)
  const isPunctuation = (text: string) => /[\p{P}\p{S}]/u.test(text)
  const left = !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before))
  const right = !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after))
  if (sign[0] === '*') return { opens: left, closes: right }
  // Inside a word, as in `snake_case`, an underscore is text.
  return { opens: left && (!right || isPunctuation(before)), closes: right && (!left || isPunctuation(after)) }
}

/** A list item's lines, without the item's own indent. */
type RawItem = string[]

/** Whether `line` starts a block of its own right after a paragraph's line. */
function interrupts(line: string): boolean {
  const item = line.match(ITEM)
  // Of the numbers, only a 1 does, so that a sentence may go on with a year.
  if (item && item[3] !== '' && (/^[-*+]/.test(item[2] as string) || /^1[.)]/.test(item[2] as string))) return true
  return BLOCK_FENCE.test(line) || HEADING.test(line) || QUOTE.test(line) || RULE.test(line)
}

/** Takes the list that starts at `lines[start]`: its items' lines, and where it ends. */
function takeList(lines: readonly string[], start: number): { items: RawItem[]; end: number } {
  /** What the items of one list share: their bullet, or the sign after their number. */
  const kindOf = (item: RegExpMatchArray) => (item[2] as string).at(-1)
  const items: RawItem[] = []
  const kind = kindOf(lines[start]?.match(ITEM) as RegExpMatchArray)
  /** The column that the text of the item being read starts at. */
  let inset = 0
  let end = start
  for (let index = start; index < lines.length; index++) {
    const line = lines[index] as string
    const current = items.at(-1)
    if (isBlank(line)) {
      current?.push('')
      continue
    }
    const item = line.match(ITEM)
    if (current && indentOf(line) >= inset) current.push(dedent(line, inset))
    else if (item && !RULE.test(line) && kindOf(item) === kind) {
      const [whole, indent, sign, space] = item as unknown as [string, string, string, string]
      const after = indent.length + sign.length
      const width = indentOf(`${' '.repeat(after)}${space}`) - after
      // Five spaces or more after the bullet are one, and the rest is the text's own indent: a code block.
      inset = after + (width >= 1 && width <= 4 ? width : 1)
      items.push([width > 4 ? `${' '.repeat(width - 1)}${line.slice(whole.length)}` : line.slice(whole.length)])
    } else if (current && index === end && !interrupts(line)) {
      // A line that isn't indented goes on with the paragraph right before it.
      current.push(line.trimStart())
    } else break
    end = index + 1
  }
  return { items, end }
}

/** A list as the panel draws one, or `undefined` where an item holds more than text and lists. */
function parseList(items: readonly RawItem[], depth: number): Block | undefined {
  if (depth > deepestList) return undefined
  const parsed: ListItem[] = []
  for (const lines of items) {
    if (CHECKBOX.test(lines[0] as string)) return undefined
    const blocks = parseBlocks(lines, depth)
    if (blocks.some((block) => block.kind === 'markdown' || block.kind === 'heading')) return undefined
    const [first, ...rest] = blocks
    parsed.push(first?.kind === 'text' ? { spans: first.spans, under: rest } : { spans: [], under: blocks })
  }
  return { kind: 'list', items: parsed }
}

/** `lines` as blocks. `depth` is how many lists they are in. */
function parseBlocks(lines: readonly string[], depth = 0): Block[] {
  const blocks: Block[] = []
  const keep = (from: number, to: number, items?: number) => {
    const content = lines.slice(from, to).join('\n').trimEnd()
    blocks.push({ kind: 'markdown', content, ...(items === undefined ? {} : { items }) })
  }
  let index = 0
  while (index < lines.length) {
    const line = lines[index] as string
    const from = index
    if (isBlank(line)) {
      index++
      continue
    }
    if (BLOCK_FENCE.test(line)) {
      const isFenced = fenceTracker()
      while (index < lines.length && isFenced(lines[index] as string)) index++
      keep(from, index)
      continue
    }
    if (RULE.test(line)) {
      index++
      keep(from, index)
      continue
    }
    const heading = headingOf(line)
    if (heading) {
      index++
      const spans = parseSpans(heading.text)
      if (!spans) keep(from, index)
      else if (spans.length > 0) blocks.push({ kind: 'heading', spans })
      continue
    }
    const item = line.match(ITEM)
    if (item) {
      const { items, end } = takeList(lines, index)
      index = end
      const list = /\d/.test(item[2] as string) ? undefined : parseList(items, depth + 1)
      if (list) blocks.push(list)
      else keep(from, index, items.length)
      continue
    }
    // A run of lines up to a blank one or another block: a paragraph, unless a line of it says otherwise.
    let isText = !QUOTE.test(line) && indentOf(line) < 4
    for (index++; index < lines.length; index++) {
      const next = lines[index] as string
      if (isBlank(next)) break
      if (UNDERLINE.test(next) && isText) {
        isText = false
        index++
        break
      }
      if (interrupts(next) && !(QUOTE.test(line) && QUOTE.test(next))) break
    }
    const run = lines.slice(from, index)
    if (run.some((next) => next.includes('|') && TABLE_RULE.test(next))) isText = false
    // Two spaces at a line's end, or a backslash, break the line.
    if (run.slice(0, -1).some((next) => /(?: {2}|\\)$/.test(next))) isText = false
    const text = run.map((next) => next.trim()).join(' ')
    // A note, or an address, is drawn by Markdown only beside what refers to it, so it stays text.
    const isNote = FOOTNOTE.test(text) || LINK_ADDRESS.test(line)
    const spans = isText ? (parseSpans(text) ?? (isNote ? [{ text }] : undefined)) : undefined
    if (spans) blocks.push({ kind: 'text', spans })
    else keep(from, index)
  }
  return blocks
}

/** A heading with the lines under it: its text without marks, and its own line as it is written. */
type Part = { title: string; heading: string; lines: string[] }

/** Splits `lines` at the headings of `level` that aren't in a code block: what is before the first, and each one's part. */
function splitAt(lines: readonly string[], level: number): { before: string[]; parts: Part[] } {
  const before: string[] = []
  const parts: Part[] = []
  const isFenced = fenceTracker()
  for (const line of lines) {
    const heading = isFenced(line) ? undefined : headingOf(line)
    if (heading?.level === level) parts.push({ title: plainText(heading.text), heading: line, lines: [] })
    else (parts.at(-1)?.lines ?? before).push(line)
  }
  return { before, parts }
}

const textOf = (spans: readonly Span[]) => spans.map((span) => span.text).join('')

/** A heading's text without the marks of bold text and inline code. */
function plainText(text: string): string {
  return textOf(parseSpans(text) ?? [{ text }])
}

/** "None" alone, with or without its marks: there is nothing to list. */
const isNone = (line: string) => /^[_*(]*none[_*).]*$/i.test(line.trim())

/** Whether a block is such a "None", in italics too, which only Markdown draws. */
function saysNone(block: Block): boolean {
  if (block.kind === 'list') return false
  return isNone(block.kind === 'markdown' ? block.content : textOf(block.spans))
}

/** The first line of a capability's item: its name as code, and what follows it. */
const CAPABILITY = /^(?:\*\*)?`([^`]+)`(?:(:?)\*\*)?[ \t]*(.*)$/
/** The same for a name in bold or without marks, which has to be written as names are, such as `user-auth`. */
const PLAIN_CAPABILITY = /^(\*\*)?([a-z][a-z\d]*(?:[-/][a-z\d]+)*)(?:(:?)(\*\*))?(?=[\s:–—(]|$)[ \t]*(.*)$/
/** Words that start a remark, and are no name without marks. */
const REMARK = /^(?:none|notes?|todo|tbd|n\/a)$/

/** A capability's name in the first line of its item, the colon in its bold text, if any, and what follows it. */
function nameIn(line: string): { name: string; colon: string; rest: string } | undefined {
  const [, name, colon = '', rest = ''] = line.match(CAPABILITY) ?? []
  if (name !== undefined) return { name: name.trim(), colon, rest }
  const [, opens, plain, inside = '', closes, after = ''] = line.match(PLAIN_CAPABILITY) ?? []
  if (plain === undefined || opens !== closes || REMARK.test(plain)) return undefined
  return { name: plain, colon: inside, rest: after }
}

/** A capability from its item's lines, or `undefined` for an item of another form. */
function parseCapability(lines: RawItem, change: Capability['change']): Capability | undefined {
  const found = nameIn(lines[0] ?? '')
  if (!found) return undefined
  const { name, colon, rest } = found
  const said = rest.match(/^(?:[:–—]|-(?=\s|$))[ \t]*(.*)$/)
  // Without a sign after the name, the item is a sentence that starts with it.
  if (!said && !colon && rest !== '' && !rest.startsWith('(')) return undefined
  return { name, change, about: parseBlocks([said?.[1] ?? rest, ...lines.slice(1)]) }
}

/** Whether what is left under a kind's heading only says why there is none of it, as in "None. No requirement changes." */
function saysWhyNone([first, ...others]: readonly Block[]): boolean {
  if (first === undefined || [first, ...others].some((block) => block.kind === 'list' || 'items' in block)) return false
  const text = first.kind === 'markdown' ? first.content : first.kind === 'list' ? '' : textOf(first.spans)
  return /^[_*(]*none\b/i.test(text)
}

/**
 * The "Capabilities" section: its capabilities, and whatever else it says but for "None" alone. What is left under the
 * heading of a kind keeps that heading, as nothing else would tell a new capability there from a modified one, but for
 * the reason why there is none.
 */
function parseCapabilities(lines: readonly string[]): { blocks: Block[]; capabilities: Capability[] } {
  const { before, parts } = splitAt(lines, 3)
  const blocks = parseBlocks(before)
  const capabilities: Capability[] = []
  for (const part of parts) {
    const kind = part.title.match(/^(new|modified) capabilities$/i)?.[1]?.toLowerCase() as
      | Capability['change']
      | undefined
    if (!kind) {
      blocks.push(...parseBlocks([part.heading, ...part.lines]))
      continue
    }
    // The lines that hold no capability, in their order.
    const rest: string[] = []
    const isFenced = fenceTracker()
    for (let index = 0; index < part.lines.length; ) {
      const line = part.lines[index] as string
      if (isFenced(line) || RULE.test(line) || !/^ {0,3}[-*+](?:[ \t]|$)/.test(line)) {
        rest.push(line)
        index++
        continue
      }
      const { items, end } = takeList(part.lines, index)
      for (const item of items) {
        const capability = parseCapability(item, kind)
        if (capability) capabilities.push(capability)
        else if (!item.every((text) => isBlank(text) || isNone(text)))
          rest.push(...item.map((text, place) => (place === 0 ? `- ${text}` : text && `  ${text}`)))
      }
      index = end
    }
    const left = parseBlocks(rest).filter((block) => !saysNone(block))
    if (left.length > 0 && !saysWhyNone(left)) blocks.push(...parseBlocks([part.heading]))
    blocks.push(...left)
  }
  return { blocks, capabilities }
}

/** Parses the text of a `proposal.md` (see this file's header). */
export function parseProposal(text: string): Proposal {
  const { lines, whole } = withAddresses(withoutComments(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')))
  const { before, parts } = splitAt(lines, 2)
  // The first `#` heading is the file's title.
  const isFenced = fenceTracker()
  const title = before.findIndex((line) => !isFenced(line) && headingOf(line)?.level === 1)
  if (title >= 0) before.splice(title, 1)
  const sections = parts.map(({ title: name, lines: body }): ProposalSection => {
    if (name.trim().toLowerCase() === 'capabilities') return { title: name, ...parseCapabilities(body) }
    return { title: name, blocks: parseBlocks(body) }
  })
  const shown = [...before, ...parts.flatMap(({ heading, lines: body }) => [heading, ...body])]
  return { intro: parseBlocks(before), sections, text: shown.join('\n').trim(), whole }
}
