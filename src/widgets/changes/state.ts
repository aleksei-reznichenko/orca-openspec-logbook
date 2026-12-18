import type { Atom } from 'orca'
import { atom } from 'orca'

/**
 * What a change list remembers: the artifact opened last, as `<change>/<artifact>`, the changes
 * whose details the person showed (true) or hid (false) themselves, by `<change>`, the task groups
 * the person opened (true) or collapsed (false) themselves, by `groupKey`, and the tasks showing
 * their details, as `<change>:<n>:<i>` for the ith task of the nth shown group. `<change>` is the
 * change's key (see `changeKey`), so an active and an archived change in folders of the same name
 * each keep their own. Changes missing from `detailChoices` follow the current change, and groups
 * missing from `groupChoices` the current group, so a list nobody has touched shows the work to do
 * next.
 */
export type ChangeListState = {
  opened: Atom<string>
  detailChoices: Atom<Readonly<Record<string, boolean>>>
  groupChoices: Atom<Readonly<Record<string, boolean>>>
  taskDetails: Atom<readonly string[]>
}

/** State for one change list, with nothing opened or chosen. Create it once, outside rendering. */
export function changeListState(): ChangeListState {
  return {
    opened: atom(''),
    detailChoices: atom<Readonly<Record<string, boolean>>>({}),
    groupChoices: atom<Readonly<Record<string, boolean>>>({}),
    taskDetails: atom<readonly string[]>([]),
  }
}
