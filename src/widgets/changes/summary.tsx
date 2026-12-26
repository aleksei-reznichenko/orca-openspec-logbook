import type { OrcaNode } from 'orca'
import { changeDays, changeKey, factsLine } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import { mutedLine, underTitle } from '../../shared/ui'

/**
 * A change's goal and, after a dot, `facts` about it, as one muted paragraph, `inset` in: what comes under its name in
 * the header of its page and in a list alike, as "Read changes in the worker · created Dec 14", or "Created Dec 14"
 * without a goal. With `bright`, as on its page, the goal is in full color. Null with neither. Its keys start with
 * `id` (see `underTitle`).
 */
export function goalAndFacts({
  id,
  change,
  inset,
  facts,
  bright = false,
}: {
  id: string
  change: Change
  inset: number
  facts: readonly (string | undefined)[]
  bright?: boolean
}): OrcaNode {
  const { goal } = change
  return underTitle({
    id,
    inset,
    subtitle: goal,
    description: factsLine(facts, { start: goal === undefined }),
    bright,
  })
}

/** Whether a change's details in a list start with its goal or its days (see `changeSummary`). */
export function hasGoalOrDays(change: Change): boolean {
  return change.goal !== undefined || changeDays(change).length > 0
}

/**
 * A change's details in a list, as the rows that show under its row, muted and starting on `labelStart`, where the
 * change's name does: its goal and its days (see `goalAndFacts` and `changeDays`), and for a change without tasks "No
 * tasks yet.". One with tasks and none of these shows "No goal recorded.", so its details are never empty. All the
 * rest, its progress, time, artifacts, task groups and proposal, is on the change's page alone (see `changeDetails`).
 *
 * Keys start with `id`, and `<change>` in them is the change's key (see `changeKey`): `<id>-about-<change>` starts
 * those of the goal and days, and the lines are `<id>-no-tasks-<change>` and `<id>-no-goal-<change>`.
 */
export function changeSummary({
  id,
  change,
  labelStart,
}: {
  id: string
  change: Change
  labelStart: number
}): OrcaNode[] {
  const key = changeKey(change)
  const rows: OrcaNode[] = []
  if (hasGoalOrDays(change)) {
    rows.push(
      goalAndFacts({
        id: `${id}-about-${key}`,
        change,
        inset: labelStart,
        facts: changeDays(change),
      })
    )
  }
  if (change.totalTasks === 0)
    rows.push(mutedLine(`${id}-no-tasks-${key}`, labelStart, 'No tasks yet.'))
  else if (rows.length === 0)
    rows.push(
      mutedLine(`${id}-no-goal-${key}`, labelStart, 'No goal recorded.')
    )
  return rows
}
