import type { OrcaNode } from 'orca'
import { Box, Code, env, Image, Markdown, Text } from 'orca'
import { indent } from './layout'
import { childInset, markWidth } from './tree'

/** A run of text in one style. */
export type ProseSpan = { text: string; bold?: boolean; code?: boolean }

/** An item of a list: its text, and the blocks `under` it, such as a nested list. */
export type ProseItem = { spans: readonly ProseSpan[]; under: readonly ProseBlock[] }

/** A part of a text: a paragraph, a heading, a bulleted list, or anything else, as Markdown. */
export type ProseBlock =
  | { kind: 'text' | 'heading'; spans: readonly ProseSpan[] }
  | { kind: 'list'; items: readonly ProseItem[] }
  | { kind: 'markdown'; content: string }

/** The height of a line of 12px text: a bullet sits in the middle of its item's first. */
const lineHeight = 16

/**
 * A bullet, an image in the plugin, by the theme, in the gray of muted text in Orca's own two, as an image can't take a
 * tone. Of the characters, • is 5px wide at most (see `leafMark`), and the next, ●, is 9px, as a session's dot.
 */
const bulletImages = { dark: 'src/shared/ui/gray-dot-dark.png', light: 'src/shared/ui/gray-dot-light.png' }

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

/** The most characters one text holds here: Orca refuses a layout with one over 16,384. */
const longestText = 16_000

/** `text` in pieces that Orca takes, one for all but a text no person writes. */
function pieces(text: string): string[] {
  if (text.length <= longestText) return [text]
  return [text.slice(0, longestText), ...pieces(text.slice(longestText))]
}

/** `spans` in runs, each bold as a whole or not, so that bold text with code in it is one bold text. */
function runs(spans: readonly ProseSpan[]): { bold: boolean; spans: ProseSpan[] }[] {
  const all: { bold: boolean; spans: ProseSpan[] }[] = []
  for (const span of spans) {
    const bold = span.bold === true
    const last = all.at(-1)
    if (last?.bold === bold) last.spans.push(span)
    else all.push({ bold, spans: [span] })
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
const isBreaking = (spans: readonly ProseSpan[]) => spans.some(({ text, code }) => !code && /\bBREAKING\b/.test(text))

/** One 12px text of `spans`, whole, which wraps; `bold` all through for a heading. */
function spansText(spans: readonly ProseSpan[], { bold }: { bold: boolean }): OrcaNode {
  if (bold) {
    return (
      <Text size="xs" weight="semibold">
        {spanNodes(spans)}
      </Text>
    )
  }
  return (
    <Text size="xs">
      {runs(spans).flatMap((run) =>
        run.bold
          ? [
              <Text size="xs" weight="semibold" {...(isBreaking(run.spans) ? { tone: 'danger' as const } : {})}>
                {spanNodes(run.spans)}
              </Text>,
            ]
          : spanNodes(run.spans)
      )}
    </Text>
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
 * - a paragraph, in 12px text, its bold text semibold, the boldest weight Orca has, and its code as Orca's
 *   Code. Bold text with "BREAKING" in it is in the danger tone;
 * - a heading, the same but semibold as a whole;
 * - each item of a list, after a gray bullet that sits under the first letter of a text that starts `inset` in, as
 *   a tree's leaf does under its branch's label (see `childInset`), and under it what the item holds more, which
 *   starts where the item's text does, so a nested list's bullets are one step further in;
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
    if (block.kind === 'markdown') return [proseRow({ key: at, inset, body: <Markdown content={block.content} /> })]
    if (block.kind !== 'list') {
      return [proseRow({ key: at, inset, body: spansText(block.spans, { bold: block.kind === 'heading' }) })]
    }
    const markInset = childInset(inset, 'mark')
    return block.items.flatMap(({ spans, under }, i) => [
      proseRow({
        key: `${at}:${i + 1}`,
        inset: markInset,
        lead: bullet(),
        body: spansText(spans, { bold: false }),
      }),
      ...prose({ key: `${at}:${i + 1}`, blocks: under, inset: markInset + markWidth }),
    ])
  })
}

/**
 * How many layout nodes one node stands for by its length: Orca accepts 5,000 nodes and 512 KiB, so about 100
 * characters a node. A long text thus counts for more than one, and one count keeps to both limits.
 */
const nodeLength = 100

/** What a text of `length` characters counts as, itself included. */
export const lengthNodes = (length: number): number => 1 + Math.floor(length / nodeLength)

/**
 * What `prose` draws at most for `blocks`, as Orca counts a layout, with long texts counted by their length (see
 * `lengthNodes`): 4 for a block's row, its indent, the box of its text and the text, 3 more for an item's bullet,
 * and 3 for each span, itself in a bold Text and a Code of its own.
 */
export function proseNodes(blocks: readonly ProseBlock[]): number {
  const spansNodes = (spans: readonly ProseSpan[]) =>
    spans.reduce((sum, { text }) => sum + 2 + lengthNodes(text.length), 4)
  return blocks.reduce((sum, block) => {
    if (block.kind === 'markdown') return sum + 4 + lengthNodes(block.content.length)
    if (block.kind !== 'list') return sum + spansNodes(block.spans)
    return block.items.reduce((items, { spans, under }) => items + 3 + spansNodes(spans) + proseNodes(under), sum)
  }, 0)
}
