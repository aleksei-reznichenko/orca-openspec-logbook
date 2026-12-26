import { readFileSync } from 'node:fs'
import { Box } from 'orca'
import { assert, mount, test } from 'orca/testing'
import { boxes, nodes } from '../../testing'
import { childInset, type LeafMark, treeNode } from './tree'

test("starts a child's lead under its parent's label: a chevron 10px before it, a mark 1px, never before the edge", () => {
  assert.equal(
    childInset(24, 'chevron'),
    14,
    "a group's chevron under a change's name, in the list"
  )
  assert.equal(
    childInset(38, 'mark'),
    37,
    "a task's mark under its group's title, in the list"
  )
  assert.equal(
    childInset(0, 'chevron'),
    0,
    "a group's chevron on a change's page, at the left edge"
  )
})

/** The texts a leaf with `mark` draws before its text, and their tones, in a mounted panel. */
async function markOf(
  mark: LeafMark
): Promise<{ text: string; muted?: unknown; tone?: unknown }[]> {
  const view = await mount(() => (
    <Box>{treeNode({ key: 'leaf', lead: { mark }, text: 'Label' })}</Box>
  ))
  const row = view.find({ testId: 'leaf' })
  assert.ok(row, 'the row shows')
  return view
    .findAll({ type: 'Text' })
    .filter((text) => text.text !== 'Label')
    .map((text) => ({
      text: text.text,
      muted: text.props.muted,
      tone: text.props.tone,
    }))
}

test("draws a leaf's mark: a green dot when done, a muted circle when not", async () => {
  assert.deepEqual(await markOf({ done: true }), [
    { text: '●', muted: undefined, tone: 'success' },
  ])
  assert.deepEqual(await markOf({ done: false }), [
    { text: '○', muted: true, tone: undefined },
  ])
})

test('draws the dot that pulses, full or small, as one image around the same middle, in the yellow of the theme', async () => {
  const file = (theme: 'dark' | 'light') =>
    `src/shared/ui/yellow-dot-${theme}.png`
  for (const [pulse, width] of [
    ['full', 9],
    ['small', 6],
  ] as const) {
    const mark = { dot: 'warning', pulse } as const
    const view = await mount(() => (
      <Box>{treeNode({ key: 'leaf', lead: { mark }, text: 'Label' })}</Box>
    ))
    // The mark's box, as any other's, in it the dot's, and in that the image's.
    const drawn = () =>
      boxes(nodes(view).find(({ key }) => key === 'leaf')?.children)[0]
    assert.deepEqual([drawn()?.props?.width, drawn()?.props?.height], [16, 24])
    const place = boxes(drawn()?.children)[0]
    assert.deepEqual(place?.props, {
      direction: 'row',
      width: 10,
      justify: 'center',
      shrink: false,
    })
    assert.deepEqual(boxes(place?.children)[0]?.props, { width, shrink: false })
    // One file for both sizes: Orca would load a second one at every other beat.
    const images = () =>
      nodes(view)
        .filter(({ type }) => type === 'Image')
        .map(({ props }) => props)
    assert.deepEqual(images(), [{ src: file('dark'), alt: '' }])
    await view.emit('theme', { colorScheme: 'light' })
    assert.deepEqual(images(), [{ src: file('light'), alt: '' }])
    assert.deepEqual([view.errors, view.warnings], [[], []])
    await view.unmount()
  }
  // From the plugin's folder, where the tests run.
  for (const theme of ['dark', 'light'] as const)
    assert.match(readFileSync(file(theme), 'utf8'), /^.PNG/, theme)
})

test('draws a dot in its tone, or muted, a bullet, muted, and a blank mark as nothing', async () => {
  assert.deepEqual(await markOf({ dot: 'warning' }), [
    { text: '●', muted: undefined, tone: 'warning' },
  ])
  assert.deepEqual(await markOf({ dot: 'muted' }), [
    { text: '●', muted: true, tone: undefined },
  ])
  assert.deepEqual(await markOf({ kind: 'bullet' }), [
    { text: '•', muted: true, tone: undefined },
  ])
  assert.deepEqual(await markOf({ kind: 'blank' }), [])
})

test("draws a bullet larger than the rows' text, in Orca's largest and boldest", async () => {
  const view = await mount(() => (
    <Box>
      {treeNode({
        key: 'leaf',
        lead: { mark: { kind: 'bullet' } },
        text: 'Label',
      })}
    </Box>
  ))
  const looks = view
    .findAll({ type: 'Text' })
    .map(({ text, props }) => [text, props.size, props.weight])
  assert.deepEqual(looks, [
    ['•', 'md', 'semibold'],
    ['Label', 'xs', undefined],
  ])
  await view.unmount()
})

test("draws a branch's text a little bolder than a leaf's, open, closed or empty, and its prefix as it was", async () => {
  const chevron = (open: boolean) => ({
    key: 'chevron',
    open,
    label: 'Toggle',
    onToggle: () => undefined,
  })
  const children = {
    key: 'children',
    guideKey: 'guide',
    rows: () => treeNode({ key: 'leaf', lead, text: 'Leaf' }),
  }
  const lead = { mark: { kind: 'blank' } } as const
  const looks = async (open: boolean, empty = false) => {
    const branch = {
      key: 'branch',
      lead: { chevron: chevron(open) },
      prefix: '1.',
      text: 'Branch',
    }
    const view = await mount(() => (
      <Box>{treeNode({ ...branch, children: { ...children, empty } })}</Box>
    ))
    const texts = view
      .findAll({ type: 'Text' })
      .map(({ text, props }) => [text, props.size, props.weight])
    await view.unmount()
    return texts
  }
  const branch = [
    ['1.', 'xs', undefined],
    ['Branch', 'xs', 'medium'],
  ]
  assert.deepEqual(await looks(true), [...branch, ['Leaf', 'xs', undefined]])
  assert.deepEqual(await looks(false), branch)
  assert.deepEqual(await looks(true, true), branch)

  // On one line with muted text, or wrapping, its own text alone is bolder.
  const chevronLead = { chevron: chevron(false) }
  for (const more of [
    { inlinePrefix: true, after: 'after' },
    { wrap: { key: 'wrap', after: 'after' } },
  ]) {
    const view = await mount(() => (
      <Box>
        {treeNode({
          key: 'branch',
          lead: chevronLead,
          prefix: '1.',
          text: 'Branch',
          ...more,
        })}
      </Box>
    ))
    const drawn = nodes(view).filter(({ type }) => type === 'Text')
    const texts = drawn.map(({ props }) => [
      props?.muted ?? false,
      props?.weight,
    ])
    assert.deepEqual(texts, [
      [false, 'medium'],
      [true, 'regular'],
      [true, 'regular'],
    ])
    await view.unmount()
  }
})

test('puts a tail right after the text, which is shortened before it, in a box that keeps its width', async () => {
  /** What the row's label draws, with `tail` for its mark or without one. */
  const labelOf = async (tail?: LeafMark, prefix?: string) => {
    const row = treeNode({
      key: 'row',
      lead: { mark: { kind: 'bullet' } },
      text: 'Label',
      ...(prefix === undefined ? {} : { prefix }),
      ...(tail ? { tail: { key: 'tail', mark: tail } } : {}),
      trailing: null,
    })
    const view = await mount(() => <Box>{row}</Box>)
    assert.deepEqual([view.errors, view.warnings], [[], []])
    const drawn = nodes(view).find(({ key }) => key === 'row')
    // The mark's box, then the label's: a box, in it a row, and in that the label and what trails it.
    const label = boxes(
      boxes(boxes(drawn?.children)[1]?.children)[0]?.children
    )[0]
    await view.unmount()
    return label
  }
  const marked = await labelOf({ dot: 'warning' })
  assert.deepEqual(marked?.props, {
    grow: true,
    width: 0,
    direction: 'row',
    align: 'center',
    gap: 'xs',
  })
  const [name, mark] = boxes(marked?.children)
  // The text alone gives way: its box can shrink to nothing, and the mark's can't shrink.
  assert.deepEqual(
    [name?.props, boxes(name?.children)[0]?.props],
    [{ minWidth: 0 }, { size: 'xs', truncate: true }]
  )
  const box = { direction: 'row', width: 12, justify: 'center', shrink: false }
  assert.deepEqual(
    [mark?.key, mark?.props, boxes(mark?.children).length],
    ['tail', box, 1]
  )
  // One that is out keeps its box.
  const out = boxes((await labelOf({ kind: 'blank' }))?.children)[1]
  assert.deepEqual(
    [out?.key, out?.props, boxes(out?.children)],
    ['tail', box, []]
  )
  // Without a tail, the text alone, in the box that takes the row's room, as in every other row.
  const alone = await labelOf()
  assert.deepEqual(alone?.props, { grow: true, width: 0 })
  assert.deepEqual(
    boxes(alone?.children).map(({ type, props }) => [type, props]),
    [['Text', { size: 'xs', truncate: true }]]
  )
  // After a prefix, the tail still follows the text.
  const [before, rest] = boxes(
    (await labelOf({ dot: 'muted' }, '1.'))?.children
  )
  assert.deepEqual(
    [before?.props, boxes(rest?.children).map(({ key }) => key)[1]],
    [{ shrink: false }, 'tail']
  )
})
