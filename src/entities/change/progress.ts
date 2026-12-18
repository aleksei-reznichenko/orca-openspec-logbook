import type { Change, TaskGroup } from '../../shared/openspec'

/** The groups the list shows: those with tasks, in their order. A section of notes has none. */
export function shownGroups(change: Change): readonly TaskGroup[] {
  return change.taskGroups.filter((group) => group.tasks.length > 0)
}

/** The group holding the change's first unchecked task, or undefined when every task is checked. */
export function currentGroup(change: Change): TaskGroup | undefined {
  return shownGroups(change).find((group) => group.tasks.some((task) => !task.done))
}

/** Whether a change has tasks left: one unchecked task at least. A change without tasks has none. */
export function hasTasksLeft(change: Change): boolean {
  return change.completedTasks < change.totalTasks
}

/**
 * The first incomplete change among `changes`: the first active one with an unchecked task, or
 * undefined when there is none. A change without tasks has none to check, and the work on an
 * archived one is over, so neither is ever the current one.
 */
export function currentChange(changes: readonly Change[]): Change | undefined {
  return changes.find((change) => !change.archived && hasTasksLeft(change))
}

/**
 * Whether a change is done: every one of its tasks checked, as the CLI's "complete" status says. A
 * change without tasks isn't, as its work is still to plan.
 */
export function isDone(change: Change): boolean {
  return change.status === 'complete'
}

/** The tasks of all `changes`: how many of them are checked, and how many there are. */
export function taskCounts(changes: readonly Change[]): { checked: number; total: number } {
  return {
    checked: changes.reduce((sum, change) => sum + change.completedTasks, 0),
    total: changes.reduce((sum, change) => sum + change.totalTasks, 0),
  }
}
