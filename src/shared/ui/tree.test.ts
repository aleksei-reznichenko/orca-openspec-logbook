import { assert, test } from 'orca/testing'
import { childInset } from './tree'

test("starts a child's lead under its parent's label: a chevron 10px before it, a mark 1px, never before the edge", () => {
  assert.equal(childInset(24, 'chevron'), 14, "a group's chevron under a change's name, in the list")
  assert.equal(childInset(38, 'mark'), 37, "a task's mark under its group's title, in the list")
  assert.equal(childInset(0, 'chevron'), 0, "a group's chevron on a change's page, at the left edge")
})
