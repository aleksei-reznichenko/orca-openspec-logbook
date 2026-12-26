// How many rows of a long tree a change's page draws. Orca refuses a layout that is too large, and keeps showing the
// last it took, so a view with more rows than fit leaves some out, and a line says how many.

import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { dataSource } from '../../entities/change'
import { footerContent } from '../../entities/chat'
import { mutedLine, openBranchNodes } from '../../shared/ui'

/** The most elements and texts, nodes in Orca's count, that Orca takes in a layout. */
export const mostInLayout = 5000

/** The nodes that a change's page takes at most around the rows of its view, but for the Sessions footer. */
export const pageNodes = 150

/**
 * What a row may say before it counts for more than its nodes, and what counts for a node past that. Orca also limits a
 * layout's size: to 512 KiB, with a byte for each character of a text or a property, and to 640 KiB in UTF-8, with the
 * elements' keys. That is 104 characters and 131 bytes for each of `mostInLayout` nodes, and what a row's elements are
 * made of leaves at least this much of it to what the row says. The second limit is on the message that brings Orca the
 * layout. The test kit and `orca plugin check` don't know it, so tests measure it with `weightOf` (src/testing/).
 */
const freeLength = { characters: 400, bytes: 490 }
const nodeLength = { characters: 100, bytes: 128 }

/**
 * How often the change's key stands in the keys of a row's elements, at most: of a leaf's, and of a branch's with those
 * of what it draws around the rows under it while it is open.
 */
const keysPerRow = { leaf: 3, branch: 9 }

const utf8 = new TextEncoder()

/**
 * What a row that draws `nodes` nodes counts for: more where its `texts` are long, each given as often as the row has
 * it, in a button's name too, or undefined for one it lacks. The `key` of the change that the row is about counts with
 * them, as often as this kind of `row` has it.
 */
export function rowNodes({
  row,
  nodes,
  texts,
  key = '',
}: {
  row: keyof typeof keysPerRow
  nodes: number
  texts: readonly (string | undefined)[]
  key?: string
}): number {
  const characters = texts.reduce((sum, text) => sum + (text?.length ?? 0), 0)
  const bytes = texts.reduce(
    (sum, text) => sum + utf8.encode(text).length,
    keysPerRow[row] * utf8.encode(key).length
  )
  const over = Math.max(
    (characters - freeLength.characters) / nodeLength.characters,
    (bytes - freeLength.bytes) / nodeLength.bytes
  )
  return nodes + Math.max(0, Math.ceil(over))
}

/** The nodes of a muted line (see `mutedLine`): its row, its indent, and its text with the words. */
const lineNodes = 4

/**
 * What the Sessions footer draws at most, as Orca counts a layout (see `sessions` in src/app/sessions.tsx, which draws
 * it): 73 for its box, divider, space and heading with its six marks, each in a box and at most the dot that pulses, an
 * image in two boxes of its own (see `leafMark`), and its guide, the row of its earlier chats with their divider and
 * guide, and the two lines about what failed; then 23 for each chat, 24 for each of their changes with its amount,
 * count and button, both more with a long title or name (see `rowNodes`), and 4 for each line that counts some left
 * out. Without a footer, nothing.
 *
 * It counts the rows that show now, or for `allOpen` all there can be (see `footerContent`). A change's page works out
 * its own rows anew at each draw, so it needs the first alone. A list needs the second: the details opened in it stay
 * open whatever the person opens in the footer (see `countThatFit`).
 */
export function sessionsNodes({ allOpen }: { allOpen: boolean }): number {
  const content = footerContent(read(dataSource) === 'sample', { allOpen })
  if (!content) return 0
  // A chat's title is also in the names of its two buttons, and a change's name in that of its button and, with a time,
  // in one key more than a leaf has it.
  const chats = content.titles.map((title) =>
    rowNodes({ row: 'branch', nodes: 23, texts: [title, title, title] })
  )
  const changes = content.changes.map((key) =>
    rowNodes({ row: 'leaf', nodes: 24, texts: [key, key, key], key })
  )
  return [...chats, ...changes].reduce(
    (sum, nodes) => sum + nodes,
    73 + 4 * content.lines
  )
}

/** The nodes that a change's page and the Sessions footer under it, as it shows now, leave to the rows of its view. */
export const pageRoom = (): number =>
  mostInLayout - pageNodes - sessionsNodes({ allOpen: false })

/**
 * A branch of a view's tree (see `treeNode`), in the nodes it takes at most: its `own` row, and each of the `rows`
 * under it, none while it is collapsed. `most` is what a row may take after one press on it, as with its details shown,
 * if more than now. A branch that is `first` gets its room before the others.
 */
export type Branch = {
  own: number
  rows: readonly { nodes: number; most?: number }[]
  first: boolean
}

/** What `rows` take together, after a press on any one of them too (see `Branch`). */
function mostOf(rows: Branch['rows']): number {
  let [sum, growth] = [0, 0]
  for (const { nodes, most = nodes } of rows) {
    sum += nodes
    growth = Math.max(growth, most - nodes)
  }
  return sum + growth
}

/**
 * How many rows to draw under each of `branches`, for the whole tree to take no more than `room` nodes: the first ones
 * under each, or `undefined` for a branch left out itself. The branches' own rows get their room before the rows under
 * them, and of both, those of the branches that are `first` before the others', each from the top. The rows under the
 * first ones have up to a quarter of the room for themselves, however many branches there are.
 *
 * An open branch that leaves rows out has room for the line that counts them, and so have the branches (see `leftOut`).
 * No press takes away the row that it is on: a branch fits only where it does open too, and a row only where the `most`
 * it may take does.
 */
export function rowsThatFit(
  branches: readonly Branch[],
  room: number
): (number | undefined)[] {
  const inOrder = [...branches.entries()].sort(
    ([, a], [, b]) => Number(b.first) - Number(a.first)
  )
  const kept = Math.min(
    room / 4,
    mostOf(branches.flatMap(({ first, rows }) => (first ? rows : [])))
  )
  // The branches count with a line until all of them fit, and so does each open one until all of its rows do.
  let left = room - lineNodes
  const drawn: typeof inOrder = []
  for (const [index, branch] of inOrder) {
    const free = drawn.length === inOrder.length - 1 ? left + lineNodes : left
    const opened = branch.own + openBranchNodes + lineNodes
    if (opened > free - (branch.first ? 0 : kept)) break
    left = free - (branch.rows.length > 0 ? opened : branch.own)
    drawn.push([index, branch])
  }
  const counts: (number | undefined)[] = branches.map(() => undefined)
  for (const [index, { rows }] of drawn) {
    let shown = 0
    for (const { nodes, most = nodes } of rows) {
      const free = shown === rows.length - 1 ? left + lineNodes : left
      if (most > free) break
      left = free - nodes
      shown += 1
    }
    counts[index] = shown
  }
  return counts
}

/**
 * The line in the place of the `count` rows left out, or nothing for none, muted, keyed `key` and `inset` in: "13 tasks
 * aren't shown." for the `noun` "task". With `others`, such as "groups", those that are open and take room, it goes on
 * "Collapse other groups to make room."
 */
export function leftOut({
  key,
  inset,
  count,
  noun,
  others,
}: {
  key: string
  inset: number
  count: number
  noun: string
  others?: string
}): OrcaNode[] {
  if (count === 0) return []
  const words =
    count === 1 ? `1 ${noun} isn't shown.` : `${count} ${noun}s aren't shown.`
  return [
    mutedLine(
      key,
      inset,
      others === undefined
        ? words
        : `${words} Collapse other ${others} to make room.`
    ),
  ]
}
