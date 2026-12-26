import { atom } from 'orca'

/** Which changes the panel shows: the sample changes, or the focused worktree's. */
export type DataSource = 'sample' | 'worktree'

/**
 * The person's choice on the header's data switch, kept across panel runs and Orca restarts, so the
 * panel opens on the changes chosen last: the sample changes until the switch is first pressed.
 */
export const dataSource = atom<DataSource>('dataSource', 'sample', {
  persist: 'plugin',
})
