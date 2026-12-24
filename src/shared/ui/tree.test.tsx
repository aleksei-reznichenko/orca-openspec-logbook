import { readFileSync } from 'node:fs'
import { Box } from 'orca'
import { assert, mount, test } from 'orca/testing'
import { boxes, nodes } from '../../testing'
import { childInset, type LeafMark, treeNode } from './tree'

test("starts a child's lead under its parent's label: a chevron 10px before it, a mark 1px, never before the edge", () => {
  assert.equal(childInset(24, 'chevron'), 14, "a group's chevron under a change's name, in the list")
  assert.equal(childInset(38, 'mark'), 37, "a task's mark under its group's title, in the list")
  assert.equal(childInset(0, 'chevron'), 0, "a group's chevron on a change's page, at the left edge")
})

/** The texts a leaf with `mark` draws before its text, and their tones, in a mounted panel. */
async function markOf(mark: LeafMark): Promise<{ text: string; muted?: unknown; tone?: unknown }[]> {
  const view = await mount(() => <Box>{treeNode({ key: 'leaf', lead: { mark }, text: 'Label' })}</Box>)
  const row = view.find({ testId: 'leaf' })
  assert.ok(row, 'the row shows')
  return view
    .findAll({ type: 'Text' })
    .filter((text) => text.text !== 'Label')
    .map((text) => ({ text: text.text, muted: text.props.muted, tone: text.props.tone }))
}

test("draws a leaf's mark: a green dot when done, a muted circle when not", async () => {
  assert.deepEqual(await markOf({ done: true }), [{ text: '●', muted: undefined, tone: 'success' }])
  assert.deepEqual(await markOf({ done: false }), [{ text: '○', muted: true, tone: undefined }])
})

test('draws a blue dot as an image, full or small around the same middle, in a box as wide as a dot', async () => {
  for (const [small, width] of [
    [false, 9],
    [true, 7],
  ] as const) {
    const view = await mount(() => (
      <Box>{treeNode({ key: 'leaf', lead: { mark: { dot: 'blue', small } }, text: 'Label' })}</Box>
    ))
    // The mark's box, as any other's, in it the dot's, and in that the image's.
    const mark = boxes(nodes(view).find(({ key }) => key === 'leaf')?.children)[0]
    assert.deepEqual([mark?.props?.width, mark?.props?.height], [16, 24])
    const dot = boxes(mark?.children)[0]
    assert.deepEqual(dot?.props, { direction: 'row', width: 10, justify: 'center', shrink: false })
    const own = boxes(dot?.children)[0]
    assert.deepEqual(own?.props, { width, shrink: false })
    // One file for both sizes: Orca would load a second one at every other beat.
    const images = boxes(own?.children).map(({ type, props }) => [type, props])
    assert.deepEqual(images, [['Image', { src: 'src/shared/ui/blue-dot.png', alt: '' }]])
    assert.deepEqual([view.errors, view.warnings], [[], []])
    await view.unmount()
  }
  // From the plugin's folder, where the tests run.
  assert.match(readFileSync('src/shared/ui/blue-dot.png', 'utf8'), /^.PNG/)
})

test('draws a dot in its tone or muted, a bullet, muted, and a blank mark as nothing', async () => {
  assert.deepEqual(await markOf({ dot: 'warning' }), [{ text: '●', muted: undefined, tone: 'warning' }])
  assert.deepEqual(await markOf({ dot: 'muted' }), [{ text: '●', muted: true, tone: undefined }])
  assert.deepEqual(await markOf({ kind: 'bullet' }), [{ text: '•', muted: true, tone: undefined }])
  assert.deepEqual(await markOf({ kind: 'blank' }), [])
})
