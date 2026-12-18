import type { OrcaNode } from 'orca'
import { Box, IconButton, Row, Separator, Text } from 'orca'
import { indent, slot } from './layout'
import { prefixedText } from './text'

/** How far in from its left edge an `xs` icon button draws its chevron: about 10px. */
const chevronInset = 10

/**
 * The width of a leaf's mark's box: the 12px mark, drawn from the box's left edge, then 4px, the gap
 * between a prefix and its text (see `prefixedText`).
 */
export const markWidth = 16

/**
 * The layout nodes an open branch adds to its rows and its children's, as Orca counts them against
 * the 5,000 it accepts: the box under its row, the guide's box, the guide's line and the box that
 * holds the children (see `treeNode`).
 */
export const openBranchNodes = 4

/**
 * The tooltip every chevron and expander shares: "Expand" while what it shows is hidden and
 * "Collapse" while it shows. Its accessible name, the `label`, still says what it shows, for
 * screen readers. Orca shows an IconButton's `tooltip`, or its `label` when there is none, and
 * can't hide it: an empty one is drawn as an empty bubble.
 */
export function expanderTooltip(open: boolean): string {
  return open ? 'Collapse' : 'Expand'
}

/** A leaf's mark: a green dot when done, otherwise a muted circle. */
function doneMark(done: boolean): OrcaNode {
  return done ? (
    <Text size="xs" tone="success">
      ●
    </Text>
  ) : (
    <Text size="xs" muted>
      ○
    </Text>
  )
}

/**
 * What starts a row of a tree:
 * - a branch's chevron: an `xs` ghost icon button keyed `key`, pointing right while the branch is
 *   closed and down while it is `open`, named `label` for screen readers, with the tooltip every
 *   chevron shares (see `expanderTooltip`), that calls `onToggle` when pressed;
 * - a leaf's mark, a green dot when `done` and otherwise a muted circle, at the left edge of a box
 *   `markWidth` wide and as tall as a row.
 */
export type TreeLead =
  { chevron: { key: string; open: boolean; label: string; onToggle: () => void } } | { mark: { done: boolean } }

/** The lead itself, as `TreeLead` describes it. */
function leadNode(lead: TreeLead): OrcaNode {
  if ('mark' in lead) {
    return (
      <Box width={markWidth} height={slot} align="start" justify="center" shrink={false}>
        {doneMark(lead.mark.done)}
      </Box>
    )
  }
  const { key, open, label, onToggle } = lead.chevron
  return (
    <IconButton
      key={key}
      icon={open ? 'expand' : 'next'}
      label={label}
      tooltip={expanderTooltip(open)}
      size="xs"
      variant="ghost"
      onPress={onToggle}
    />
  )
}

/**
 * Where a child's lead starts, from `labelStart`, where its parent's label starts, so that the lead
 * sits under the label's first letter by eye: a chevron's button 10px before it, as the chevron
 * starts 10px into its button, and a mark's box 1px before it. Never before the left edge, so a
 * chevron under a label that starts at the edge starts at the edge too.
 */
export function childInset(labelStart: number, lead: 'chevron' | 'mark'): number {
  return Math.max(0, labelStart - (lead === 'chevron' ? chevronInset : 1))
}

/**
 * One row of a tree and, while it is open, what shows under it. A node is a branch, which starts
 * with a chevron and shows its `children` while it is open, or a leaf, which starts with a mark (see
 * `TreeLead`).
 *
 * The row, keyed `key`, is a row box that holds, from the left:
 * - `inset` px of indent. Left out, the row has no indent box at all; at 0 it has an empty one;
 * - the lead;
 * - the label: `text` in 12px, shortened with an ellipsis when it is too long, after `prefix`, which
 *   is muted and keeps its width (see `prefixedText`);
 * - `trailing`, such as a count, at the right end of the room the label leaves. Left out, the label
 *   takes all that room; `null` keeps the room's layout with nothing at its end;
 * - `end`, such as a button or empty room, so the rows of a tree keep their right-hand columns in line.
 *
 * Under an open branch's row comes a row box keyed `children.key`, as tall as the rows that
 * `children.rows` returns. It holds the guide, a box keyed `children.guideKey` with a vertical line
 * at its right end, under the middle of the chevron, then a box that holds those rows and takes the
 * rest of the width. So the line runs from right under the branch's row to the end of its last
 * child, in the indent before them. `children.rows` is called with `labelStart`, where the label
 * starts, measured from the rows' box, so they start where they would without the guide: a child
 * places its lead from there with `childInset`. A leaf has no children: whatever shows under it, its
 * caller adds after it, its text starting `markWidth` after the leaf's inset.
 *
 * Returns the row, and while a branch is open the box under it, for the caller to put in its box.
 *
 * Keys: `key` for the row, `children.key` and `children.guideKey` for the boxes under an open branch,
 * and those of the lead, `trailing`, `end` and the rows.
 */
export function treeNode({
  key,
  inset,
  lead,
  prefix,
  text,
  trailing,
  end = [],
  children,
}: {
  key: string
  inset?: number
  lead: TreeLead
  prefix?: string
  text: string
  trailing?: OrcaNode
  end?: readonly OrcaNode[]
  children?: { key: string; guideKey: string; rows: (at: { labelStart: number }) => OrcaNode[] }
}): OrcaNode[] {
  const label = prefixedText(
    prefix,
    <Text size="xs" truncate>
      {text}
    </Text>
  )
  const body =
    trailing === undefined ? (
      label
    ) : (
      <Box grow width={0}>
        <Row justify="between" gap="sm">
          {label}
          {trailing}
        </Row>
      </Box>
    )
  // One array, the row's only child: Orca keeps its elements' keys only then, and numbers the
  // unkeyed ones by their place in it.
  const row = (
    <Box key={key} direction="row" align="center" gap="none">
      {[...(inset === undefined ? [] : [indent(inset)]), leadNode(lead), body, ...end]}
    </Box>
  )
  if (!('chevron' in lead) || !lead.chevron.open || !children) return [row]
  // The guide's box reaches from the row's left edge to the middle of the chevron's button, and 1px
  // on for the line at its right end.
  const guide = (inset ?? 0) + slot / 2 + 1
  return [
    row,
    <Box key={children.key} direction="row" align="stretch" gap="none">
      {[
        <Box key={children.guideKey} width={guide} shrink={false} direction="row" justify="end">
          <Separator orientation="vertical" />
        </Box>,
        <Box grow width={0} gap="none">
          {children.rows({ labelStart: (inset ?? 0) + slot - guide })}
        </Box>,
      ]}
    </Box>,
  ]
}
