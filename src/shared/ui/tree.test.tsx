import { Box } from 'orca'
import { assert, mount, test } from 'orca/testing'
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

test("draws an artifact's mark as a muted hollow diamond, and a blank mark as nothing", async () => {
  assert.deepEqual(await markOf({ kind: 'artifact' }), [{ text: '◇', muted: true, tone: undefined }])
  assert.deepEqual(await markOf({ kind: 'blank' }), [])
})
