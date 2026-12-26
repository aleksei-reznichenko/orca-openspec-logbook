// How many rows of a long tree fit in a layout (src/widgets/changes/room.ts), and what a row counts for, in numbers
// alone. That each view counts its rows as they draw, and what the line says about the others, is in the views' own
// tests.

import { assert, test } from 'orca/testing'
import { openBranchNodes } from '../../shared/ui'
import type { Branch } from './room'
import { rowNodes, rowsThatFit } from './room'

/** What an open branch of these tests takes besides its rows, and what a line about rows left out does. */
const open = 10 + openBranchNodes
const line = 4

/** A branch with a row of 10 nodes and `count` rows of 10 under it, or none while it is collapsed. */
const branch = (count: number, more: Partial<Branch> = {}): Branch => ({
  own: 10,
  rows: Array.from({ length: count }, () => ({ nodes: 10 })),
  first: false,
  ...more,
})

/**
 * What `branches` take with the rows that `counts` has under each, and with the lines: one under each open one that
 * leaves some out, and one where branches are left out themselves.
 */
const taken = (
  branches: readonly Branch[],
  counts: readonly (number | undefined)[]
) =>
  counts.reduce<number>(
    (sum, count, index) => {
      const { own, rows } = branches[index]
      if (count === undefined) return sum
      if (rows.length === 0) return sum + own
      const shown = rows
        .slice(0, count)
        .reduce((all, { nodes }) => all + nodes, 0)
      return (
        sum + own + openBranchNodes + shown + (count < rows.length ? line : 0)
      )
    },
    counts.includes(undefined) ? line : 0
  )

test('draws every row while all of them fit, to the last node', () => {
  const branches = [branch(3), branch(2)]
  assert.deepEqual(rowsThatFit(branches, 2 * open + 50), [3, 2])
  assert.deepEqual(rowsThatFit(branches, 2 * open + 49), [3, 1])
})

test('leaves out the last rows first, with room for the line under each open branch that leaves some out', () => {
  const branches = [branch(5), branch(5), branch(5)]
  // Six rows and two lines, then a node less.
  assert.deepEqual(rowsThatFit(branches, 3 * open + 60 + 2 * line), [5, 1, 0])
  assert.deepEqual(
    rowsThatFit(branches, 3 * open + 60 + 2 * line - 1),
    [5, 0, 0]
  )
})

test('gives the room to the branch that is first, then to the others from the top', () => {
  const branches = [branch(5), branch(5), branch(5, { first: true }), branch(5)]
  assert.deepEqual(
    rowsThatFit(branches, 4 * open + 80 + 3 * line),
    [3, 0, 5, 0]
  )
  // Too long by itself, it takes all of it.
  assert.deepEqual(
    rowsThatFit(
      [branch(5), branch(50, { first: true })],
      2 * open + 80 + 2 * line
    ),
    [0, 8]
  )
})

test('counts a collapsed branch by its own row alone', () => {
  const branches = [branch(0), branch(0), branch(20)]
  assert.deepEqual(rowsThatFit(branches, 20 + open + 200), [0, 0, 20])
  assert.deepEqual(rowsThatFit(branches, 20 + open + 199), [0, 0, 19])
})

test('goes on with the rows of the next branch where one is too large for the room left', () => {
  const large = branch(3, {
    rows: [{ nodes: 10 }, { nodes: 90 }, { nodes: 10 }],
  })
  assert.deepEqual(rowsThatFit([large, branch(2)], 2 * open + 50), [1, 2])
})

test('counts each branch for what it takes now, and leaves out the last ones once they do not fit', () => {
  const many = (rows: number, count: number) =>
    Array.from({ length: count }, () => branch(rows))
  const drawn = (branches: readonly Branch[], room: number) =>
    rowsThatFit(branches, room).filter((shown) => shown !== undefined).length
  // Collapsed ones take their own row alone, and the last has the room to open.
  assert.equal(drawn(many(0, 50), 49 * 10 + open + line), 50)
  assert.equal(drawn(many(0, 50), 49 * 10 + open + line - 1), 49)
  // Open ones take a line each too, as long as none of their rows fit.
  assert.equal(drawn(many(5, 50), 50 * (open + line)), 50)
  assert.equal(drawn(many(5, 50), 50 * (open + line) - 1), 49)
  // Where some are left out, the line that counts them has its room too. What one more leaves goes to the rows.
  const branches = many(5, 3)
  assert.deepEqual(rowsThatFit(branches, 2 * (open + line) + line), [
    0,
    0,
    undefined,
  ])
  assert.deepEqual(rowsThatFit(branches, 2 * (open + line) + line - 1), [
    2,
    undefined,
    undefined,
  ])
  assert.deepEqual(
    [-10, 0, open + line].map((room) => rowsThatFit([branch(1)], room)),
    [[undefined], [undefined], [0]]
  )
})

test('draws the branch that is first, with its rows, however many stand before it', () => {
  const branches = [
    ...Array.from({ length: 900 }, () => branch(0)),
    branch(5, { first: true }),
    ...Array.from({ length: 99 }, () => branch(0)),
  ]
  const counts = rowsThatFit(branches, 1000)
  assert.equal(counts[900], 5, 'all of its rows')
  // The others in what it leaves, from the top.
  const before = counts.indexOf(undefined)
  assert.ok(
    before > 90 && taken(branches, counts) > 1000 - open - line,
    `${before} before it`
  )
  assert.deepEqual(
    counts,
    branches.map((_, i) => (i === 900 ? 5 : i < before ? 0 : undefined))
  )
  // One too long by itself has up to a quarter of the room before the others' own rows.
  const long = branches.map((item) =>
    item.first ? branch(500, { first: true }) : item
  )
  const shown = rowsThatFit(long, 1000)
  assert.ok((shown[900] ?? 0) >= 25, `${shown[900]} of its rows`)
  assert.ok(
    shown.indexOf(undefined) > 65,
    `${shown.indexOf(undefined)} before it`
  )
})

test('never takes more than the room, and never takes away a row by a press on it', () => {
  // Trees of many sizes, the same in every run, some of whose rows grow a lot, or shrink, by a press on them.
  let seed = 7
  const upTo = (most: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed % (most + 1)
  }
  type Pressed = Omit<Branch, 'rows'> & {
    isOpen: boolean
    rows: { nodes: number; other: number; most: number }[]
  }
  /** What there is to draw of `tree`: no rows under a collapsed branch. */
  const drawn = (tree: readonly Pressed[]): Branch[] =>
    tree.map((of) => (of.isOpen ? of : { ...of, rows: [] }))
  let presses = 0
  for (let n = 0; n < 500; n++) {
    const firstOnes = [upTo(40), upTo(40), upTo(40)].slice(0, upTo(3))
    const tree = Array.from({ length: 1 + upTo(40) }, (_, b): Pressed => {
      const rows = Array.from({ length: 1 + upTo(30) }, () => {
        const [nodes, other] = [9 + upTo(8), 9 + upTo(upTo(7) === 0 ? 300 : 20)]
        return { nodes, other, most: Math.max(nodes, other) }
      })
      return {
        own: 13 + upTo(10),
        rows,
        first: firstOnes.includes(b),
        isOpen: upTo(2) > 0,
      }
    })
    const room = upTo(2500)
    const counts = rowsThatFit(drawn(tree), room)
    assert.ok(
      taken(drawn(tree), counts) <= Math.max(0, room)
        || counts.every((count) => count === undefined)
    )
    for (const [b, count] of counts.entries()) {
      if (count === undefined) continue
      const press = (change: (of: Pressed) => Pressed) =>
        rowsThatFit(
          drawn(tree.map((of, at) => (at === b ? change(of) : of))),
          room
        )[b]
      const place = `branch ${b + 1} of tree ${n + 1} in ${room}`
      assert.ok(
        press((of) => ({ ...of, isOpen: !of.isOpen })) !== undefined,
        `the row of ${place}`
      )
      for (let i = 0; i < count; i++) {
        const after = press((of) => ({
          ...of,
          rows: of.rows.map((row, at) =>
            at === i ? { ...row, nodes: row.other, other: row.nodes } : row
          ),
        }))
        assert.ok(after !== undefined && after > i, `row ${i + 1} of ${place}`)
      }
      presses += 1 + count
    }
  }
  assert.ok(presses > 10_000, `${presses} presses`)
})

test('counts a row for more than its nodes once its texts are long, by their characters or their bytes', () => {
  const leaf = (...texts: (string | undefined)[]) =>
    rowNodes({ row: 'leaf', nodes: 10, texts, key: 'long' })
  assert.equal(leaf(), 10)
  assert.equal(
    leaf('1.1', 'x'.repeat(394), undefined, '1.1'),
    10,
    'up to 400 characters'
  )
  assert.equal(leaf('x'.repeat(401)), 11)
  assert.equal(
    leaf('x'.repeat(200), 'x'.repeat(400)),
    12,
    'one for each 100 more'
  )
  // A letter of 1, 2 and 3 bytes, and an emoji, which is 2 characters of 2 bytes each.
  assert.deepEqual(
    ['x', 'ж', '任', '😀'].map((letter) =>
      leaf(letter.repeat(1200 / letter.length))
    ),
    [18, 26, 35, 26]
  )
})

test("counts the change's name with a row's texts, for a branch more often than for a leaf", () => {
  const nodes = (row: 'leaf' | 'branch', length: number) =>
    rowNodes({
      row,
      nodes: 10,
      texts: ['x'.repeat(100)],
      key: 'n'.repeat(length),
    })
  assert.deepEqual([nodes('leaf', 40), nodes('branch', 40)], [10, 10])
  assert.deepEqual([nodes('leaf', 60), nodes('branch', 60)], [10, 12])
  assert.deepEqual([nodes('leaf', 255), nodes('branch', 255)], [13, 25])
})
