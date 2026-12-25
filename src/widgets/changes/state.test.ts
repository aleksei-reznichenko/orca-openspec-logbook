import { read, set } from 'orca'
import { assert, test } from 'orca/testing'
import {
  dataSource,
  focusedWorktree,
  panelMemory,
  rememberChange,
  rowAmountChoice,
  rowTasksChoice,
} from '../../entities/change'
import { archived, change } from '../../testing'
import { changeListState, chooseArtifact, chooseView, rowAmount, rowEnd, stepRowAmount, toggleRowTasks } from './state'

/** Starts from nothing remembered, the sample changes showing and no worktree known. */
function reset(): void {
  set(panelMemory, { scopes: {}, recent: [] })
  set(dataSource, 'sample')
  set(focusedWorktree, undefined)
  set(rowAmountChoice, null)
  set(rowTasksChoice, true)
}

const logged = [change('no-log'), { ...change('logged'), busyMs: 60_000 }]

// change-list, "Times or costs while tasks are hidden" and "Remembered choice of tasks"
test('shows the tasks at first, and busy times in place of nothing while they are hidden, leaving the choice alone', () => {
  reset()
  assert.deepEqual(rowEnd(logged), { tasks: true, amount: 'none' })
  toggleRowTasks()
  assert.deepEqual(rowEnd(logged), { tasks: false, amount: 'time' })
  assert.deepEqual([rowAmount(), read(rowAmountChoice)], ['none', null], 'hiding the tasks chooses no amount')
  toggleRowTasks()
  assert.deepEqual(rowEnd(logged), { tasks: true, amount: 'none' }, 'back to neither')
  // Costs stay costs either way.
  set(rowAmountChoice, 'cost')
  assert.deepEqual(rowEnd(logged), { tasks: true, amount: 'cost' })
  toggleRowTasks()
  assert.deepEqual(rowEnd(logged), { tasks: false, amount: 'cost' })
})

// change-list, "Times or costs while tasks are hidden": "Stepping while tasks are hidden", "A choice made meanwhile"
test('steps through nothing, times and costs with the tasks shown, and between times and costs while they are hidden', () => {
  reset()
  const step = () => {
    stepRowAmount(rowEnd(logged))
    return rowEnd(logged).amount
  }
  assert.deepEqual([step(), step(), step()], ['time', 'cost', 'none'])
  toggleRowTasks()
  assert.deepEqual([step(), step(), step()], ['cost', 'time', 'cost'], 'from the times that show in place of nothing')
  toggleRowTasks()
  assert.deepEqual(rowEnd(logged), { tasks: true, amount: 'cost' }, 'what was chosen meanwhile stays')
})

// change-list, "Lists that keep their tasks"
test('keeps the tasks of a list without a busy time, whatever the choice, and hides those of the next one', () => {
  reset()
  toggleRowTasks()
  assert.deepEqual(rowEnd([change('no-log'), archived('2026-12-17-no-log')]), { tasks: true, amount: 'none' })
  assert.deepEqual(rowEnd([]), { tasks: true, amount: 'none' })
  assert.deepEqual(rowEnd(logged), { tasks: false, amount: 'time' })
})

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
