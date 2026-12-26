import { readFileSync } from 'node:fs'
import { Box } from 'orca'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mount, test } from 'orca/testing'
import { boxes } from '../../testing'
import type { ProseBlock, ProseSpan } from './prose'
import { prose, proseNodes } from './prose'
import { markWidth } from './tree'

type Drawn = TreeSnapshot | string

/** Mounts `blocks` alone, `inset` in, and gives their rows. */
async function draw(blocks: readonly ProseBlock[]) {
  const view = await mount(() => (
    <Box gap="none">{prose({ key: 'p', blocks, inset: 10 })}</Box>
  ))
  assert.deepEqual([view.errors, view.warnings], [[], []])
  return { view, rows: rowsOf(view) }
}

/** The rows of a mounted text, by key. */
function rowsOf(view: TestPanel): Map<string, TreeSnapshot> {
  const root = view.tree() as TreeSnapshot
  const box = (
    root.props?.gap === 'none' ? root : root.children?.[0]
  ) as TreeSnapshot
  return new Map(
    (box.children as TreeSnapshot[]).map((row) => [row.key ?? '', row])
  )
}

/**
 * A drawn text in short: bold text in `<b>`, in the danger tone in `<danger>`, medium text in `<i>`, code in `<c>`, a code
 * block in `<pre>`, and a bullet, an image, as •.
 */
function short(node: Drawn | undefined): string {
  if (node === undefined || typeof node === 'string') return node ?? ''
  const inner = (node.children ?? []).map(short).join('')
  if (node.type === 'Image') return '•'
  if (node.type === 'Code') return `<c>${inner}</c>`
  if (node.type === 'CodeView') return `<pre>${node.props?.code}</pre>`
  if (node.props?.tone === 'danger') return `<danger>${inner}</danger>`
  if (node.props?.weight === 'medium') return `<i>${inner}</i>`
  return node.props?.weight === 'semibold' ? `<b>${inner}</b>` : inner
}

/** A row in short: how far in its first part starts, its bullet if it has one, and its text. */
function rowShort(row: TreeSnapshot): unknown[] {
  const parts = row.children as TreeSnapshot[]
  return [parts[0]?.props?.width, ...parts.slice(1).map((part) => short(part))]
}

const plain = (text: string) => ({ spans: [{ text }], under: [] })

// change-page, "A proposal's text"

test('draws paragraphs and headings as rows of 12px text, with bold text and code', async () => {
  const { view, rows } = await draw([
    {
      kind: 'text',
      spans: [
        { text: 'The ' },
        { text: 'worker', bold: true },
        { text: ' reads ' },
        { text: 'proposal.md', code: true },
        { text: '.' },
      ],
    },
    { kind: 'heading', spans: [{ text: 'On ' }, { text: 'goal', code: true }] },
    {
      kind: 'text',
      spans: [
        { text: 'The ', bold: true },
        { text: 'goal', bold: true, code: true },
        { text: ' line' },
      ],
    },
  ])
  assert.deepEqual(
    [...rows].map(([key, row]) => [key, ...rowShort(row)]),
    [
      ['p:1', 10, 'The <b>worker</b> reads <c>proposal.md</c>.'],
      ['p:2', 10, '<b>On <c>goal</c></b>'],
      ['p:3', 10, '<b>The <c>goal</c></b> line'],
    ]
  )
  // Every text is in the size of the panel's rows, none is shortened, and none is muted.
  for (const { props } of view.findAll({ type: 'Text' }))
    assert.deepEqual(
      [props.size, props.truncate, props.muted || false],
      ['xs', undefined, false]
    )
  await view.unmount()
})

test("starts an item with a gray bullet, and what is under it where the item's text starts", async () => {
  const { view, rows } = await draw([
    {
      kind: 'list',
      items: [
        plain('One'),
        {
          spans: [{ text: 'Not covered:', bold: true }],
          under: [
            { kind: 'list', items: [plain('This'), plain('That')] },
            { kind: 'text', spans: [{ text: 'More' }] },
          ],
        },
      ],
    },
    { kind: 'list', items: [plain('Another list')] },
  ])
  // A bullet's box starts 1px before its text's inset would, so the bullet sits under the letters above it.
  const nested = 9 + markWidth
  assert.deepEqual(
    [...rows].map(([key, row]) => [key, ...rowShort(row)]),
    [
      ['p:1:1', 9, '•', 'One'],
      ['p:1:2', 9, '•', '<b>Not covered:</b>'],
      ['p:1:2:1:1', nested - 1, '•', 'This'],
      ['p:1:2:1:2', nested - 1, '•', 'That'],
      ['p:1:2:2', nested, 'More'],
      ['p:2:1', 9, '•', 'Another list'],
    ]
  )
  // In the middle of the item's first line, in the gray of the theme.
  const bullet = boxes(rows.get('p:1:1')?.children)[1]
  assert.deepEqual(bullet?.props, {
    width: markWidth,
    height: 16,
    justify: 'center',
    shrink: false,
  })
  assert.deepEqual(boxes(bullet?.children)[0]?.props, {
    width: 7,
    shrink: false,
  })
  const file = (theme: 'dark' | 'light') =>
    `src/shared/ui/gray-dot-${theme}.png`
  const images = () =>
    new Set(
      view
        .findAll({ type: 'Image' })
        .map(({ props }) => `${props.src}${props.alt}`)
    )
  assert.deepEqual([...images()], [file('dark')])
  await view.emit('theme', { colorScheme: 'light' })
  assert.deepEqual([...images()], [file('light')])
  // From the plugin's folder, where the tests run.
  for (const theme of ['dark', 'light'] as const)
    assert.match(readFileSync(file(theme), 'utf8'), /^.PNG/, theme)
  await view.unmount()
})

// change-page, "Italics in a proposal or a design"

test('draws italics in medium weight, and bold text as bold with italics in it too', async () => {
  const { view, rows } = await draw([
    {
      kind: 'text',
      spans: [
        { text: 'Alternative:', em: true },
        { text: ' keep ' },
        { text: 'it', em: true, code: true },
        { text: '.' },
      ],
    },
    {
      kind: 'text',
      spans: [
        { text: 'Very ', bold: true },
        { text: 'small', bold: true, em: true },
        { text: ' indeed', em: true },
      ],
    },
    { kind: 'heading', spans: [{ text: 'A ' }, { text: 'title', em: true }] },
    { kind: 'text', spans: [{ text: 'BREAKING', em: true }] },
  ])
  assert.deepEqual(
    [...rows.values()].map((row) => rowShort(row)[1]),
    [
      '<i>Alternative:</i> keep <i><c>it</c></i>.',
      '<b>Very small</b><i> indeed</i>',
      '<b>A title</b>',
      '<i>BREAKING</i>',
    ]
  )
  await view.unmount()
})

// change-page, "Numbered lists in a proposal or a design"

test("starts a numbered list's items with their numbers, muted, in one width, as its last number needs", async () => {
  const items = (count: number) =>
    Array.from({ length: count }, (_, n) => plain(`Item ${n}`))
  const { view, rows } = await draw([
    {
      kind: 'list',
      start: 1,
      items: [
        ...items(9),
        {
          spans: [{ text: 'Ten' }],
          under: [{ kind: 'text', spans: [{ text: 'More' }] }],
        },
      ],
    },
    {
      kind: 'list',
      start: 3,
      items: [{ spans: [], under: [{ kind: 'list', items: items(1) }] }],
    },
  ])
  const shown = [...rows].map(([key, row]) => [key, ...rowShort(row)])
  assert.deepEqual(
    [shown[0], shown[8], shown[9], shown[10]],
    [
      ['p:1:1', 9, '1.', 'Item 0'],
      ['p:1:9', 9, '9.', 'Item 8'],
      ['p:1:10', 9, '10.', 'Ten'],
      // What is under an item starts where its text does.
      ['p:1:10:1', 9 + 24, 'More'],
    ]
  )
  const widths = [...rows.values()]
    .slice(0, 10)
    .map((row) => boxes(row.children)[1]?.props?.width)
  assert.deepEqual(widths, Array(10).fill(markWidth + 8))
  // From the number that the file has, one digit in a bullet's room, and bullets under it.
  assert.deepEqual(shown.slice(11), [
    ['p:2:1', 9, '3.', ''],
    ['p:2:1:1:1', 9 + markWidth - 1, '•', 'Item 0'],
  ])
  assert.equal(boxes(rows.get('p:2:1')?.children)[1]?.props?.width, markWidth)
  const numbers = view
    .findAll({ type: 'Text' })
    .filter(({ text }) => /^\d+\.$/.test(text ?? ''))
  assert.equal(numbers.length, 11)
  assert.ok(
    numbers.every(({ props }) => props.size === 'xs' && props.muted === true)
  )
  await view.unmount()
})

// change-page, "Code blocks in a proposal or a design"

test("draws a code block with its lines and indents, from where its item's text starts", async () => {
  const code = "type Block =\n  | { kind: 'text' }\n\n  | { kind: 'list' }"
  const { view, rows } = await draw([
    { kind: 'code', content: code, language: 'ts' },
    {
      kind: 'list',
      items: [
        {
          spans: [{ text: 'Types:' }],
          under: [{ kind: 'code', content: code }],
        },
      ],
    },
    // Names that Orca doesn't take, which cost the block its colors alone.
    { kind: 'code', content: 'a', language: '{.python}' },
    { kind: 'code', content: '', language: 'x'.repeat(65) },
  ])
  assert.deepEqual(
    [...rows].map(([key, row]) => [key, ...rowShort(row)]),
    [
      ['p:1', 10, `<pre>${code}</pre>`],
      ['p:2:1', 9, '•', 'Types:'],
      ['p:2:1:1', 9 + markWidth, `<pre>${code}</pre>`],
      ['p:3', 10, '<pre>a</pre>'],
      ['p:4', 10, '<pre></pre>'],
    ]
  )
  // In the colors of its language, unwrapped, and as tall as Orca lets one be before it scrolls.
  assert.deepEqual(
    view
      .findAll({ type: 'CodeView' })
      .map(({ props }) => [
        props.language,
        props.wrap ?? false,
        props.maxHeight,
      ]),
    [
      ['ts', false, 'lg'],
      [undefined, false, 'lg'],
      [undefined, false, 'lg'],
      [undefined, false, 'lg'],
    ]
  )
  await view.unmount()
})

// change-page, "Breaking changes in a proposal"

test('draws a bold BREAKING in the danger tone, with the words bold with it', async () => {
  const breaking = async (...spans: ProseSpan[]) => {
    const { view, rows } = await draw([{ kind: 'text', spans }])
    const [row] = [...rows.values()].map(rowShort)
    await view.unmount()
    return row?.[1]
  }
  assert.equal(
    await breaking(
      { text: 'BREAKING', bold: true },
      { text: ' (for the spec): the button is gone.' }
    ),
    '<danger>BREAKING</danger> (for the spec): the button is gone.'
  )
  assert.equal(
    await breaking(
      { text: 'BREAKING: no ', bold: true },
      { text: 'x', bold: true, code: true },
      { text: ' now' }
    ),
    '<danger>BREAKING: no <c>x</c></danger> now'
  )
  assert.equal(
    await breaking({ text: 'Now BREAKING', bold: true }),
    '<danger>Now BREAKING</danger>'
  )
  assert.equal(
    await breaking({ text: 'BREAKING', bold: true, code: true }),
    '<b><c>BREAKING</c></b>',
    'a name in code'
  )
  assert.equal(
    await breaking(
      { text: 'BREAKING' },
      { text: ' UNBREAKING breaking', bold: true }
    ),
    'BREAKING<b> UNBREAKING breaking</b>'
  )
})

// change-page, "Other Markdown in a proposal"

test("hands Markdown to Orca's component, between the rows around it", async () => {
  const table = '| a | b |\n| - | - |\n| 1 | 2 |'
  const { view, rows } = await draw([
    { kind: 'text', spans: [{ text: 'Before' }] },
    { kind: 'markdown', content: table },
    { kind: 'text', spans: [{ text: 'After' }] },
  ])
  assert.deepEqual([...rows.keys()], ['p:1', 'p:2', 'p:3'])
  assert.deepEqual(
    view.findAll({ type: 'Markdown' }).map(({ props }) => props.content),
    [table]
  )
  await view.unmount()
})

/** Every element and text of a drawn tree, as Orca counts a layout. */
const nodeCount = (node: Drawn): number =>
  typeof node === 'string'
    ? 1
    : 1
      + (node.children ?? []).reduce((sum, child) => sum + nodeCount(child), 0)

test('counts at least the nodes it draws, long texts by their length, and draws a text longer than Orca takes', async () => {
  const long = 'word '.repeat(8000)
  const all: ProseBlock[] = [
    { kind: 'text', spans: [{ text: 'One' }] },
    { kind: 'heading', spans: [{ text: 'a', code: true, bold: true }] },
    {
      kind: 'text',
      spans: [
        { text: 'a' },
        { text: 'b', bold: true },
        { text: 'c' },
        { text: 'd', code: true, bold: true },
      ],
    },
    {
      kind: 'text',
      spans: [
        { text: long },
        { text: long, bold: true },
        { text: long, code: true },
      ],
    },
    {
      kind: 'list',
      items: [
        plain('One'),
        { spans: [], under: [{ kind: 'list', items: [plain('Two')] }] },
      ],
    },
    { kind: 'code', content: 'a\n  b', language: 'ts' },
    { kind: 'markdown', content: '1. One' },
  ]
  for (const blocks of [...all.map((block) => [block]), all]) {
    const { view, rows } = await draw(blocks)
    const drawn = [...rows.values()].reduce(
      (sum, row) => sum + nodeCount(row),
      0
    )
    const counted = proseNodes(blocks)
    assert.ok(counted >= drawn, `${counted} counted, ${drawn} drawn`)
    await view.unmount()
  }
  const { view, rows } = await draw(all)
  assert.equal(
    short(rows.get('p:4')),
    `${long}<b>${long}</b>${`<c>${long}</c>`.replace(/^(<c>.{16000})(.{16000})/, '$1</c><c>$2</c><c>')}`
  )
  await view.unmount()
  // Each 100 characters count for a node, so the count also keeps to Orca's 512 KiB.
  assert.ok(proseNodes([{ kind: 'markdown', content: long }]) >= 400)
  assert.ok(proseNodes([{ kind: 'text', spans: [{ text: long }] }]) >= 400)
})
