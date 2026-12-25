import { read, set } from 'orca'
import { assert, test } from 'orca/testing'
import { dataSource, focusedWorktree, panelMemory, rememberChange } from '../../entities/change'
import { changeListState, chooseArtifact, chooseView } from './state'

/** Starts from nothing remembered, the sample changes showing and no worktree known. */
function reset(): void {
  set(panelMemory, { scopes: {}, recent: [] })
  set(dataSource, 'sample')
  set(focusedWorktree, undefined)
}

// change-page, "Artifacts row": "The last choice comes back"
test("keeps the artifact chosen in a change's Artifacts row while another view shows, so Artifacts shows it again", () => {
  reset()
  const state = changeListState()
  chooseArtifact('add-data-worker', 'design')
  assert.equal(read(state.views)['add-data-worker'], 'artifacts', 'choosing an artifact shows the Artifacts view')
  assert.equal(read(state.artifacts)['add-data-worker'], 'design')
  chooseView('add-data-worker', 'tasks')
  assert.equal(read(state.views)['add-data-worker'], 'tasks')
  assert.equal(read(state.artifacts)['add-data-worker'], 'design', 'kept while Tasks shows')
  chooseView('add-data-worker', 'artifacts')
  assert.equal(read(state.views)['add-data-worker'], 'artifacts')
  assert.equal(read(state.artifacts)['add-data-worker'], 'design', 'and shown again')
  assert.equal(read(state.artifacts)['update-readme'], undefined, 'another change has none')
})

// change-page, "Remembered view": "A view saved before the Artifacts entry"
test('reads views saved before the strip had two levels as it shows them now, and keeps them through a press', () => {
  reset()
  rememberChange('add-data-worker', () => ({ view: 'design' }))
  rememberChange('update-readme', () => ({ view: 'time' }))
  const state = changeListState()
  assert.deepEqual(read(state.views), { 'add-data-worker': 'artifacts', 'update-readme': 'spent' })
  assert.deepEqual(read(state.artifacts), { 'add-data-worker': 'design' })
  chooseView('add-data-worker', 'tasks')
  assert.equal(read(state.artifacts)['add-data-worker'], 'design', "pressing Tasks keeps the saved view's artifact")
})
