import type { Change, TaskGroup } from '../../shared/openspec'

/** The groups the list shows: those with tasks, in their order. A section of notes has none. */
export function shownGroups(change: Change): readonly TaskGroup[] {
  return change.taskGroups.filter((group) => group.tasks.length > 0)
}

/** The group holding the change's first unchecked task, or undefined when every task is checked. */
export function currentGroup(change: Change): TaskGroup | undefined {
  return shownGroups(change).find((group) => group.tasks.some((task) => !task.done))
}

/**
 * The first incomplete change among `changes`: the first active one with an unchecked task, or
 * undefined when there is none. A change without tasks has none to check, and the work on an
 * archived one is over, so neither is ever the current one.
 */
export function currentChange(changes: readonly Change[]): Change | undefined {
  return changes.find((change) => !change.archived && change.completedTasks < change.totalTasks)
}

/** The tasks of all `changes`: how many of them are checked, and how many there are. */
export function taskCounts(changes: readonly Change[]): { checked: number; total: number } {
  return {
    checked: changes.reduce((sum, change) => sum + change.completedTasks, 0),
    total: changes.reduce((sum, change) => sum + change.totalTasks, 0),
  }
}
