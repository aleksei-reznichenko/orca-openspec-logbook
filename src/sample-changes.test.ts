import { assert, test } from 'orca/testing'
import { sampleChanges } from './sample-changes'

test("every sample change's counts match its tasks", () => {
  for (const change of sampleChanges) {
    const tasks = change.taskGroups.flatMap((group) => group.tasks)
    assert.equal(change.totalTasks, tasks.length, `${change.name}: total`)
    assert.equal(change.completedTasks, tasks.filter((task) => task.done).length, `${change.name}: checked`)
    const status = change.totalTasks === 0 ? 'no-tasks' : change.completedTasks === change.totalTasks ? 'complete' : 'in-progress'
    assert.equal(change.status, status, `${change.name}: status, as the CLI derives it`)
  }
})

test('the sample changes cover each case of the change list, newest first', () => {
  assert.deepEqual(
    sampleChanges.map((change) => [change.name, `${change.completedTasks}/${change.totalTasks}`]),
    [
      ['add-view-switcher', '0/0'],
      ['add-openspec-panel', '16/16'],
      ['add-data-worker', '2/11'],
      ['update-readme', '0/2']
    ]
  )
  const times = sampleChanges.map((change) => Date.parse(change.lastModified))
  assert.deepEqual([...times].sort((a, b) => b - a), times, 'newest first')
  // The archived change's notes-only section comes through as a group without tasks.
  const panel = sampleChanges.find((change) => change.name === 'add-openspec-panel')
  assert.deepEqual(panel?.taskGroups.at(-1), { title: 'Workflow follow-up', tasks: [] })
  const statuses = new Set(sampleChanges.flatMap((change) => change.artifacts.map((artifact) => artifact.status)))
  assert.deepEqual([...statuses].sort(), ['blocked', 'done', 'ready', 'skipped'], 'every artifact state appears')
})
