import type { OrcaNode } from 'orca'
import { Box, Code, CodeView, env, Image, Markdown, Text } from 'orca'
import { indent } from './layout'
import { childInset, markWidth } from './tree'

/** A run of text in one style. */
export type ProseSpan = {
  text: string
  bold?: boolean
  em?: boolean
  code?: boolean
}

/** An item of a list: its text, and the blocks `under` it, such as a nested list. */
export type ProseItem = {
  spans: readonly ProseSpan[]
  under: readonly ProseBlock[]
}

/** A part of a text: a paragraph, a heading, a list, numbered from `start` or with bullets, a code block, in `language` where it is known, or anything else, as Markdown. */
export type ProseBlock =
  | { kind: 'text' | 'heading'; spans: readonly ProseSpan[] }
  | { kind: 'list'; items: readonly ProseItem[]; start?: number }
  | { kind: 'code'; content: string; language?: string }
  | { kind: 'markdown'; content: string }

/** The height of a line of 12px text: a bullet sits in the middle of its item's first. */
const lineHeight = 16

/**
 * A bullet, an image in the plugin, by the theme, in the gray of muted text in Orca's own two, as an image can't take a
 * tone. Of the characters, • is 5px wide at most (see `leafMark`), and the next, ●, is 9px, as a session's dot.
 */
const bulletImages = {
  dark: 'src/shared/ui/gray-dot-dark.png',
  light: 'src/shared/ui/gray-dot-light.png',
}

/** How wide a bullet is drawn. */
const bulletWidth = 7

/** An item's bullet, at the left edge of a box `markWidth` wide, as a leaf's mark is, and as tall as a line of its text. */
export function bullet(): OrcaNode {
  return (
    <Box width={markWidth} height={lineHeight} justify="center" shrink={false}>
      <Box width={bulletWidth} shrink={false}>
        <Image src={bulletImages[env.theme.colorScheme]} alt="" />
      </Box>
    </Box>
  )
}

/** The room for a list's numbers up to `last`, in place of `markWidth`: 8px more for each digit after the first. */
const numberWidth = (last: number) => markWidth + 8 * (`${last}`.length - 1)

/** An item's number, muted, in a box `width` wide, in the place of a bullet. */
function number(n: number, width: number): OrcaNode {
  return (
    <Box width={width} shrink={false}>
      <Text size="xs" muted>
        {`${n}.`}
      </Text>
    </Box>
  )
}

/** The most characters one text holds here: Orca refuses a layout with one over 16,384. */
const longestText = 16_000

/** `text` in pieces that Orca takes, one for all but a text no person writes. */
function pieces(text: string): string[] {
  if (text.length <= longestText) return [text]
  return [text.slice(0, longestText), ...pieces(text.slice(longestText))]
}

/** The weight of a run of text: semibold for bold text, medium for italics, which Orca's text doesn't have, or neither. */
type Weight = 'semibold' | 'medium' | undefined

/** `spans` in runs, each of one weight as a whole, so that bold text with code or italics in it is one bold text. */
function runs(
  spans: readonly ProseSpan[]
): { weight: Weight; spans: ProseSpan[] }[] {
  const all: { weight: Weight; spans: ProseSpan[] }[] = []
  for (const span of spans) {
    const weight = span.bold ? 'semibold' : span.em ? 'medium' : undefined
    const last = all.at(-1)
    if (last && last.weight === weight) last.spans.push(span)
    else all.push({ weight, spans: [span] })
  }
  return all
}

/** The spans' text, code as code. Pieces of one long text are texts of their own, as Orca joins strings side by side. */
function spanNodes(spans: readonly ProseSpan[]): OrcaNode[] {
  return spans.flatMap(({ text, code }): OrcaNode[] => {
    const parts = pieces(text)
    if (code) return parts.map((part) => <Code>{part}</Code>)
    if (parts.length === 1) return parts
    return parts.map((part) => <Text size="xs">{part}</Text>)
  })
}

/** Whether a bold run announces a breaking change, as `**BREAKING**` does by convention. */
const isBreaking = (spans: readonly ProseSpan[]) =>
  spans.some(({ text, code }) => !code && /\bBREAKING\b/.test(text))

/** One 12px text of `spans`, whole, which wraps; `bold` all through for a heading. */
function spansText(
  spans: readonly ProseSpan[],
  { bold }: { bold: boolean }
): OrcaNode {
  if (bold) {
    return (
      <Text size="xs" weight="semibold">
        {spanNodes(spans)}
      </Text>
    )
  }
  return (
    <Text size="xs">
      {runs(spans).flatMap((run) => {
        if (run.weight === undefined) return spanNodes(run.spans)
        const tone =
          run.weight === 'semibold' && isBreaking(run.spans)
            ? { tone: 'danger' as const }
            : {}
        return [
          <Text size="xs" weight={run.weight} {...tone}>
            {spanNodes(run.spans)}
          </Text>,
        ]
      })}
    </Text>
  )
}

/** The names of a language that Orca takes. It knows many of them, and draws code in any other without colors. */
const LANGUAGE = /^[\w+#.-]{1,64}$/

/**
 * A code block, colored where Orca knows its `language`, its lines as they are: one wider than the panel scrolls
 * sideways. Over 32rem, about 24 lines, the most that Orca gives one, it scrolls inside itself.
 */
function codeView(code: string, language = ''): OrcaNode {
  return (
    <CodeView
      code={code}
      maxHeight="lg"
      {...(LANGUAGE.test(language) ? { language } : {})}
    />
  )
}

/** A row keyed `key`, `inset` in: `lead`, when given, then `body` in the room left, 4px above and below. */
function proseRow({
  key,
  inset,
  lead,
  body,
}: {
  key: string
  inset: number
  lead?: OrcaNode
  body: OrcaNode
}): OrcaNode {
  return (
    <Box key={key} direction="row" align="start" gap="none" paddingY="xs">
      {[
        indent(inset),
        ...(lead === undefined ? [] : [lead]),
        <Box grow width={0}>
          {body}
        </Box>,
      ]}
    </Box>
  )
}

/**
 * A text of several `blocks`, whole, as rows whose text starts `inset` in and wraps at the right edge. Each row is
 * padded 4px above and below, so one line is as tall as a tree's row:
 * - a paragraph, in 12px text, its bold text semibold, the boldest weight Orca has, its italics medium, and its code as
 *   Orca's Code. Bold text with "BREAKING" in it is in the danger tone;
 * - a heading, the same but semibold as a whole;
 * - each item of a list, after a gray bullet that sits under the first letter of a text that starts `inset` in, as
 *   a tree's leaf does under its branch's label (see `childInset`), and under it what the item holds more, which
 *   starts where the item's text does, so a nested list's bullets are one step further in. A numbered list has its
 *   numbers there, muted, all in the room that its last one takes (see `numberWidth`);
 * - a code block, as Orca draws code (see `codeView`);
 * - anything else as Orca's Markdown draws it, in 14px text, a size that Orca lets nobody change.
 *
 * Keys: `<key>:<n>` for the row of the nth block, from 1, `<key>:<n>:<i>` for that of the ith item of a list, and
 * `<key>:<n>:<i>:<m>`, and so on, for the mth block under that item.
 */
export function prose({
  key,
  blocks,
  inset,
}: {
  key: string
  blocks: readonly ProseBlock[]
  inset: number
}): OrcaNode[] {
  return blocks.flatMap((block, index) => {
    const at = `${key}:${index + 1}`
    if (block.kind === 'markdown')
      return [
        proseRow({
          key: at,
          inset,
          body: <Markdown content={block.content} />,
        }),
      ]
    if (block.kind === 'code')
      return [
        proseRow({
          key: at,
          inset,
          body: codeView(block.content, block.language),
        }),
      ]
    if (block.kind !== 'list') {
      return [
        proseRow({
          key: at,
          inset,
          body: spansText(block.spans, { bold: block.kind === 'heading' }),
        }),
      ]
    }
    const markInset = childInset(inset, 'mark')
    const { items, start } = block
    const leadWidth =
      start === undefined ? markWidth : numberWidth(start + items.length - 1)
    return items.flatMap(({ spans, under }, i) => [
      proseRow({
        key: `${at}:${i + 1}`,
        inset: markInset,
        lead: start === undefined ? bullet() : number(start + i, leadWidth),
        body: spansText(spans, { bold: false }),
      }),
      ...prose({
        key: `${at}:${i + 1}`,
        blocks: under,
        inset: markInset + leadWidth,
      }),
    ])
  })
}

/**
 * How many layout nodes one node stands for by its length: Orca accepts 5,000 nodes and 512 KiB, so about 100
 * characters a node. A long text thus counts for more than one, and one count keeps to both limits.
 */
const nodeLength = 100

/** What the `length` characters of a row's text count as, besides its nodes. */
const lengthNodes = (length: number): number => Math.floor(length / nodeLength)

/**
 * What `prose` draws at most for `blocks`, as Orca counts a layout, which takes each string for a node, with long texts
 * counted by their length too (see `lengthNodes`): 4 for a block's row, its indent, the box of its text and the text,
 * 3 more for an item's bullet or number, 1 for each run of bold text or italics, and 1 for each span, or 2 for code.
 * A row with a code block or Markdown, whose text is no string of the layout, has 4 alone.
 */
export function proseNodes(blocks: readonly ProseBlock[]): number {
  const spansNodes = (spans: readonly ProseSpan[], heading = false) => {
    const strings = spans.reduce((sum, { code }) => sum + (code ? 2 : 1), 4)
    const weighted = heading
      ? 0
      : runs(spans).filter(({ weight }) => weight !== undefined).length
    return (
      strings
      + weighted
      + lengthNodes(spans.reduce((sum, { text }) => sum + text.length, 0))
    )
  }
  return blocks.reduce((sum, block) => {
    if (block.kind === 'markdown' || block.kind === 'code')
      return sum + 4 + lengthNodes(block.content.length)
    if (block.kind !== 'list')
      return sum + spansNodes(block.spans, block.kind === 'heading')
    return block.items.reduce(
      (items, { spans, under }) =>
        items + 3 + spansNodes(spans) + proseNodes(under),
      sum
    )
  }, 0)
}
