import type { Change } from '../../shared/openspec'
import { splitArchiveName } from '../../shared/openspec'

/**
 * What the panel knows a change by: the path of its folder under `openspec/changes`, `archive/<name>`
 * for an archived change and `<name>` for an active one. An active and an archived change can be in
 * folders of the same name, but as a folder's name can't hold a slash, their keys never meet.
 */
export function changeKey(change: Pick<Change, 'name' | 'archived'>): string {
  return change.archived ? `archive/${change.name}` : change.name
}

/**
 * What a change's key (see `changeKey`) says of it: whether it is archived, and its name as the panel
 * shows it, an archived change's with its date apart (see `splitArchiveName`).
 */
export function readChangeKey(key: string): {
  archived: boolean
  date?: string
  name: string
} {
  const folder = 'archive/'
  return key.startsWith(folder)
    ? { archived: true, ...splitArchiveName(key.slice(folder.length)) }
    : { archived: false, name: key }
}

/**
 * Whether an archived change's folder named `folder` is where OpenSpec archives the active change `name`: a
 * folder of that name after an archive date (see `splitArchiveName`), or of that name alone, as OpenSpec puts no
 * second date before a name that starts with one, and a folder moved by hand may have none.
 */
export function isArchiveOf(folder: string, name: string): boolean {
  return folder === name || splitArchiveName(folder).name === name
}
