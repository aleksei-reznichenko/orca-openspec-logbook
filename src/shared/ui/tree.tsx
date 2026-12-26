import type { OrcaNode } from 'orca'
import { Box, env, IconButton, Image, Row, Separator, Text } from 'orca'
import { indent, slot } from './layout'
import { prefixedText } from './text'

/** How far in from its left edge an `xs` icon button draws its chevron: about 10px. */
const chevronInset = 10

/**
 * The width of a leaf's mark's box: the 12px mark, drawn from the box's left edge, then 4px, the gap
 * between a prefix and its text (see `prefixedText`).
 */
export const markWidth = 16

/** The width of a dot's character, ●, whose ink is 9px across. */
const dotWidth = 10

/**
 * The yellow dot that pulses, an image in the plugin, by the theme: Orca's warning tone in each of its own two themes,
 * as an image can't take a tone. Text can, but none is smaller than ●. Each is one file for both sizes, as Orca loads
 * an image anew when its file changes, and draws a gray block meanwhile.
 */
const pulseImages = {
  dark: 'src/shared/ui/yellow-dot-dark.png',
  light: 'src/shared/ui/yellow-dot-light.png',
}

/** How wide the dot that pulses is drawn: as the other dots, or small. */
const pulseWidth = { full: 9, small: 6 }

/**
 * The layout nodes an open branch adds to its rows and its children's at most, as Orca counts them
 * against the 5,000 it accepts: the box under its row, the guide's box, the guide's line and the box
 * that holds the children, then the divider that ends them, its box and its line, and the space after
 * it (see `treeNode`).
 */
export const openBranchNodes = 7

/** The space between an open branch's last child row and the divider that ends them, and after it: 4px. */
const endSpace = 4

/** The divider that ends rows, Orca's Separator across them, 4px under the last, in a box keyed `key`. */
export function endDivider(key: string): OrcaNode {
  return (
    <Box key={key} height={endSpace + 1} justify="end" shrink={false}>
      <Separator />
    </Box>
  )
}

/** The space after an `endDivider`, before whatever comes next: a 4px box keyed `key`. */
export function endDividerSpace(key: string): OrcaNode {
  return <Box key={key} height={endSpace} shrink={false} />
}

/**
 * The tooltip every chevron and expander shares: "Expand" while what it shows is hidden and
 * "Collapse" while it shows. Its accessible name, the `label`, still says what it shows, for
 * screen readers. Orca shows an IconButton's `tooltip`, or its `label` when there is none, and
 * can't hide it: an empty one is drawn as an empty bubble.
 */
export function expanderTooltip(open: boolean): string {
  return open ? 'Collapse' : 'Expand'
}

/**
 * What a leaf's mark shows: `done`, for a task, a green dot when true and otherwise a muted circle, `dot`, a dot in
 * that tone or a muted one, with `pulse` the yellow one at either size of its pulse, around the same middle, or a
 * `kind` of mark: `bullet`, a muted bullet (•), for any other leaf, in semibold 16px text, about 5px wide, as in the rows' 12px it is 3px, `circle`, the muted circle, or `blank`, no mark
 * at all, its box left empty so the leaf's text still starts where its siblings' does.
 */
export type LeafMark =
  | { done: boolean }
  | { dot: 'success' | 'warning' | 'muted' }
  | { dot: 'warning'; pulse: 'full' | 'small' }
  | { kind: 'bullet' | 'circle' | 'blank' }

/** A leaf's mark, as `LeafMark` describes it; `null` for a blank one. */
export function leafMark(mark: LeafMark): OrcaNode {
  if ('done' in mark)
    return leafMark(mark.done ? { dot: 'success' } : { kind: 'circle' })
  if ('pulse' in mark) {
    return (
      <Box direction="row" width={dotWidth} justify="center" shrink={false}>
        <Box width={pulseWidth[mark.pulse]} shrink={false}>
          <Image src={pulseImages[env.theme.colorScheme]} alt="" />
        </Box>
      </Box>
    )
  }
  if ('dot' in mark) {
    return (
      <Text
        size="xs"
        {...(mark.dot === 'muted' ? { muted: true } : { tone: mark.dot })}
      >
        ●
      </Text>
    )
  }
  if (mark.kind === 'blank') return null
  return mark.kind === 'bullet' ? (
    <Text size="md" weight="semibold" muted>
      •
    </Text>
  ) : (
    <Text size="xs" muted>
      ○
    </Text>
  )
}

/** The width of the box that `boxedMark` draws a mark in. */
export const boxedMarkWidth = 12

/**
 * `mark` in the middle of a box keyed `key` that keeps its width, `boxedMarkWidth`, so a dot that shrinks (see
 * `LeafMark`) moves nothing beside it: for a mark that doesn't start a row.
 */
export function boxedMark(key: string, mark: LeafMark): OrcaNode {
  return (
    <Box
      key={key}
      direction="row"
      width={boxedMarkWidth}
      justify="center"
      shrink={false}
    >
      {leafMark(mark)}
    </Box>
  )
}

/**
 * What starts a row of a tree:
 * - a branch's chevron: an `xs` ghost icon button keyed `key`, pointing right while the branch is
 *   closed and down while it is `open`, named `label` for screen readers, with the tooltip every
 *   chevron shares (see `expanderTooltip`), that calls `onToggle` when pressed; disabled, and pointing
 *   right, for a branch with no children (see `treeNode`); after it, when given, the branch's own `mark`,
 *   drawn as a leaf's;
 * - a leaf's mark (see `LeafMark`), at the left edge of a box `markWidth` wide and as tall as a row.
 */
export type TreeLead =
  | {
      chevron: {
        key: string
        open: boolean
        label: string
        onToggle: () => void
      }
      mark?: LeafMark
    }
  | { mark: LeafMark }

/** The lead itself, as `TreeLead` describes it, its chevron disabled while the branch is `empty`. */
function leadNodes(lead: TreeLead, empty: boolean): OrcaNode[] {
  const mark = lead.mark ? (
    <Box
      width={markWidth}
      height={slot}
      align="start"
      justify="center"
      shrink={false}
    >
      {leafMark(lead.mark)}
    </Box>
  ) : null
  if (!('chevron' in lead)) return [mark]
  const { key, open, label, onToggle } = lead.chevron
  const button = (
    <IconButton
      key={key}
      icon={open && !empty ? 'expand' : 'next'}
      label={label}
      tooltip={expanderTooltip(open && !empty)}
      size="xs"
      variant="ghost"
      onPress={onToggle}
      {...(empty ? { disabled: true } : {})}
    />
  )
  return mark ? [button, mark] : [button]
}

/**
 * Where a child's lead starts, from `labelStart`, where its parent's label starts, so that the lead
 * sits under the label's first letter by eye: a chevron's button 10px before it, as the chevron
 * starts 10px into its button, and a mark's box 1px before it. Never before the left edge, so a
 * chevron under a label that starts at the edge starts at the edge too.
 */
export function childInset(
  labelStart: number,
  lead: 'chevron' | 'mark'
): number {
  return Math.max(0, labelStart - (lead === 'chevron' ? chevronInset : 1))
}

/**
 * One line of 12px text: `line`, after `prefix`, muted, and a space, when there is one, and before
 * `after`, muted, after a dot, when there is one, as in "… panel. · 1m 25s". Orca draws a Text inside a
 * Text inline, so the prefix and `after` flow with the line: what wraps starts under the prefix, and with
 * no-break spaces around the dot and in `after`, the dot and `after` wrap with the line's last word. With
 * `truncate` the line is shortened at its end. The space, 3.12px in Geist at 12px, is the same whether
 * the line is shortened or wraps. With `medium`, `line` alone is in medium weight, for a branch.
 */
function inlineLine({
  prefix,
  line,
  truncate = false,
  medium = false,
  after,
}: {
  prefix?: string
  line: string
  truncate?: boolean
  medium?: boolean
  after?: string
}): OrcaNode {
  const looks = {
    ...(truncate ? { truncate: true } : {}),
    ...(medium ? { weight: 'medium' as const } : {}),
  }
  // The muted parts inside the line would take its weight.
  const regular = medium ? { weight: 'regular' as const } : {}
  const end =
    after === undefined ? null : (
      <Text size="xs" muted {...regular}>
        {`\u00a0·\u00a0${after.replaceAll(' ', '\u00a0')}`}
      </Text>
    )
  if (prefix === undefined) {
    return (
      <Text size="xs" {...looks}>
        {line}
        {end}
      </Text>
    )
  }
  return (
    <Text size="xs" {...looks}>
      <Text size="xs" muted {...regular}>
        {prefix}
      </Text>
      {` ${line}`}
      {end}
    </Text>
  )
}

/**
 * The lines a wrapped label draws for `text` (see `treeNode`'s `wrap`): its lines, blank ones left
 * out, and at least one, empty for a text with none, so a prefix still has a line to start.
 */
function wrappedLines(text: string): string[] {
  const lines = text.split('\n').filter((line) => line.trim() !== '')
  return lines.length > 0 ? lines : ['']
}

/**
 * `text` whole, in a column keyed `key` that takes the room its row has left: each of its lines in an
 * untruncated 12px Text (see `wrappedLines`), the first starting with `prefix` and the last ending with
 * `after` (see `inlineLine`), so what wraps starts under the prefix. 4px above and below make one line as
 * tall as a row (see `slot`).
 */
function wrappedText({
  key,
  prefix,
  text,
  medium,
  after,
}: {
  key: string
  prefix?: string
  text: string
  medium: boolean
  after?: string
}): OrcaNode {
  const lines = wrappedLines(text)
  return (
    <Box key={key} grow width={0} gap="none" paddingY="xs">
      {lines.map((line, index) =>
        inlineLine({
          ...(index === 0 && prefix !== undefined ? { prefix } : {}),
          line,
          medium,
          ...(index === lines.length - 1 && after !== undefined
            ? { after }
            : {}),
        })
      )}
    </Box>
  )
}

/**
 * How much higher what is under a row starts with `children.snug`: half of the 4px that a row, as tall as an `xs`
 * icon button, leaves under its 12px text, whose line is 16px tall. So 2px stay between the two.
 */
const snugRise = (slot - 16) / 4

/**
 * One row of a tree and, while it is open, what shows under it. A node is a branch, which starts
 * with a chevron and shows its `children` while it is open, or a leaf, which starts with a mark (see
 * `TreeLead`).
 *
 * The row, keyed `key`, is a row box that holds, from the left:
 * - `inset` px of indent. Left out, the row has no indent box at all; at 0 it has an empty one;
 * - the lead;
 * - the label: `text` in 12px, a branch's in medium weight, a little bolder than a leaf's, shortened with an ellipsis
 *   when it is too long, after `prefix`, which
 *   is muted and keeps its width (see `prefixedText`). With `inlinePrefix`, `prefix` and `text` are
 *   one line of text instead, the prefix muted and a space after it (see `inlineLine`), so the space
 *   between them is the same as in a wrapped label, and `after`, when given, ends the line, muted,
 *   after a dot, as in "proposal.md · created". With `wrap`, the label shows `text` whole
 *   instead, in one block with `prefix`: each of its lines in a Text of its own, as Orca's Text draws
 *   a line break as a space, wrapping onto the next line where it doesn't fit, the first starting
 *   with `prefix`, muted, and a space, so the lines after it start under `prefix`. They sit in a column
 *   keyed `wrap.key`, padded 4px above and below, so one line is as tall as a row, the last ending with
 *   `wrap.after`, muted, after a dot, when given. A blank line is
 *   left out, but a text with none still gets one line, so `prefix` shows (see `wrappedLines`). The row then aligns its parts to the top, so the lead and `end` stay level with the
 *   first line while the text grows down. With `tail`, `tail.mark` stands right after a one-line `text`, 4px on, in
 *   a box keyed `tail.key` that keeps its width (see `boxedMark`), while `text` is shortened before it. It has no
 *   effect with `inlinePrefix` or `wrap`;
 * - `trailing`, such as a count, at the right end of the room the label leaves. Left out, the label
 *   takes all that room; `null` keeps the room's layout with nothing at its end;
 * - `end`, such as a button or empty room, so the rows of a tree keep their right-hand columns in line.
 *
 * Under an open branch's row comes a row box keyed `children.key`, as tall as the rows that
 * `children.rows` returns. It holds the guide, a box keyed `children.guideKey` with a vertical line
 * at its right end, under the middle of the chevron, then a box that holds those rows and takes the
 * rest of the width. So the line runs from right under the branch's row to the end of its last
 * child, in the indent before them. With `children.end`, the rows end with a divider, Orca's Separator, in a box keyed
 * `children.end.key`, 4px under the last of them, and a 4px box keyed `children.end.spaceKey` follows
 * the box under the row, before whatever comes next. The divider is the last of the rows beside the
 * guide, so the guide runs down to it and meets its left end: a corner, the divider running from the
 * guide to the right edge. Without it, as for the last row of a parent that ends with its own divider,
 * so two never stand together, the rows end with the last of them. With `children.snug`, all of it starts 2px
 * higher, 2px under the text of the branch's row, for a first row that goes on from that text and has no
 * padding, such as a change's goal; a branch whose label wraps has no such room. `children.rows` is called only while
 * the branch is open. With `children.empty`, or while an open branch's `children.rows` returns none, the
 * branch draws its row alone, its chevron disabled and pointing right, open or not. With `children.empty` false,
 * the chevron works even without rows, for a branch that opens more than them, as the Sessions footer's heading
 * does. `children.rows` is called with `labelStart`, where the label
 * starts, measured from the rows' box, so they start where they would without the guide: a child
 * places its lead from there with `childInset`. For a branch with a mark, `labelStart` is where that starts, so a
 * child whose mark goes there has its mark and its text under the branch's. A leaf has no children: whatever shows under it, its
 * caller adds after it, its text starting `markWidth` after the leaf's inset.
 *
 * Returns the row, and while a branch is open the box under it, for the caller to put in its box.
 *
 * Keys: `key` for the row, `wrap.key` for the column of a wrapped label, `tail.key` for the box of the mark after it, `children.key` and
 * `children.guideKey` for the boxes under an open branch, `children.end.key` and `children.end.spaceKey`
 * for the divider that ends its rows and the space after them, and those of the lead, `trailing`, `end`
 * and the rows.
 */
export function treeNode({
  key,
  inset,
  lead,
  prefix,
  text,
  inlinePrefix = false,
  after,
  wrap,
  tail,
  trailing,
  end = [],
  children,
}: {
  key: string
  inset?: number
  lead: TreeLead
  prefix?: string
  text: string
  inlinePrefix?: boolean
  after?: string
  wrap?: { key: string; after?: string }
  tail?: { key: string; mark: LeafMark }
  trailing?: OrcaNode
  end?: readonly OrcaNode[]
  children?: {
    key: string
    guideKey: string
    end?: { key: string; spaceKey: string }
    empty?: boolean
    snug?: boolean
    rows: (at: { labelStart: number }) => OrcaNode[]
  }
}): OrcaNode[] {
  // A branch's text is a little bolder than a leaf's.
  const medium = 'chevron' in lead
  const label = wrap
    ? wrappedText({
        key: wrap.key,
        prefix,
        text,
        medium,
        ...(wrap.after === undefined ? {} : { after: wrap.after }),
      })
    : inlinePrefix
      ? prefixedText(
          undefined,
          inlineLine({
            ...(prefix === undefined ? {} : { prefix }),
            line: text,
            truncate: true,
            medium,
            ...(after === undefined ? {} : { after }),
          })
        )
      : prefixedText(
          prefix,
          <Text
            size="xs"
            {...(medium ? { weight: 'medium' as const } : {})}
            truncate
          >
            {text}
          </Text>,
          tail && boxedMark(tail.key, tail.mark)
        )
  // Left out unless `wrap`, so a one-line row's boxes keep their props.
  const top = wrap ? ({ align: 'start' } as const) : {}
  const body =
    trailing === undefined ? (
      label
    ) : (
      <Box grow width={0}>
        <Row justify="between" gap="sm" {...top}>
          {label}
          {trailing}
        </Row>
      </Box>
    )
  // The guide's box reaches from the row's left edge to the middle of the chevron's button, and 1px
  // on for the line at its right end.
  const guide = (inset ?? 0) + slot / 2 + 1
  // Only an open branch builds its rows: a closed one's would be thrown away, and building them can have
  // effects, as a Spent view notes itself to be read (see `noteSpentView`).
  const open = 'chevron' in lead && lead.chevron.open
  const rows =
    open && children && !children.empty
      ? children.rows({ labelStart: (inset ?? 0) + slot - guide })
      : []
  // A branch with nothing under it, such as a phase without items, has nothing to open: its chevron is
  // disabled, and it draws no guide or divider. A closed branch knows it only from `children.empty`, and with that
  // false, the chevron works all the same.
  const empty =
    children !== undefined && (children.empty ?? (open && rows.length === 0))
  // One array, the row's only child: Orca keeps its elements' keys only then, and numbers the
  // unkeyed ones by their place in it.
  const nodes = [
    ...(inset === undefined ? [] : [indent(inset)]),
    ...leadNodes(lead, empty),
    body,
    ...end,
  ]
  // With `snug`, what is under the row starts over part of the room that the row leaves under its text. Orca's Box
  // takes no negative margin, so the row is in a box that is shorter by that part (see `snugRise`). The box is there
  // while the branch is closed too, at the row's own height: with other boxes around it, the chevron's button would
  // be a new element at each press, and lose the keyboard's focus.
  const row = children?.snug ? (
    <Box
      key={key}
      height={rows.length > 0 ? slot - snugRise : slot}
      shrink={false}
    >
      <Box direction="row" align="center" gap="none" shrink={false}>
        {nodes}
      </Box>
    </Box>
  ) : (
    <Box key={key} direction="row" align={wrap ? 'start' : 'center'} gap="none">
      {nodes}
    </Box>
  )
  if (!open || !children || rows.length === 0) return [row]
  return [
    row,
    <Box key={children.key} direction="row" align="stretch" gap="none">
      {[
        <Box
          key={children.guideKey}
          width={guide}
          shrink={false}
          direction="row"
          justify="end"
        >
          <Separator orientation="vertical" />
        </Box>,
        <Box grow width={0} gap="none">
          {[...rows, ...(children.end ? [endDivider(children.end.key)] : [])]}
        </Box>,
      ]}
    </Box>,
    ...(children.end ? [endDividerSpace(children.end.spaceKey)] : []),
  ]
}
