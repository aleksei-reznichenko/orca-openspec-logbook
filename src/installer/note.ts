// Reading a workspace's note, the Notes field of its details in Orca, by Orca's CLI: the plugin API gives it nowhere.
// Nothing here changes a note, and only what the panel shows of one leaves this file.
import { shortened } from '../shared/openspec'
import { findOrca } from './programs'
import type { Machine } from './versions'
import { isRecord, parsed, reasonOf } from './versions'

/** How long Orca's CLI may take. It takes less than 0.1 s, but waits for an Orca that is busy. */
const NOTE_TIMEOUT_MS = 10_000

/**
 * The first paragraph of `text`, as it is written, Markdown or not: its lines up to the first blank one, but for
 * blank ones before it, with a space for each line break and each run of spaces. '' for a text without one.
 */
export function firstParagraph(text: string): string {
  const lines = text.split(/\r\n?|\n/)
  const isBlank = (line: string) => line.trim() === ''
  const start = lines.findIndex((line) => !isBlank(line))
  if (start === -1) return ''
  const rest = lines.slice(start)
  const end = rest.findIndex(isBlank)
  return (end === -1 ? rest : rest.slice(0, end))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * What names the workspace `id`, as the plugin API gives it, to Orca's CLI: the id itself, `identity:…` or
 * `folder:…`, or, for a worktree without an identity, whose id is a bare one, `id:…`.
 */
const selectorOf = (id: string) =>
  /^(?:identity|folder):/.test(id) ? id : `id:${id}`

/** Why Orca's CLI failed: what the error it answered with says, or else what it printed as one. */
function failureOf(answer: unknown, stderr: string, timedOut: boolean): string {
  const error = isRecord(answer) ? answer.error : undefined
  return !timedOut && isRecord(error) && typeof error.message === 'string'
    ? error.message
    : // Without its other output, which is no reason, and could hold a note.
      reasonOf({ stdout: '', stderr, timedOut })
}

/**
 * The note of the workspace `workspaceId`: the first paragraph of its Notes field (see `firstParagraph`), cut when it
 * is very long (see `shortened`), or '' without one. It rejects, with a reason that holds nothing of the note, when
 * Orca's CLI isn't found, fails, takes too long or answers in a form other than the one known here.
 */
export async function readNote(
  { env, platform, run }: Pick<Machine, 'env' | 'platform' | 'run'>,
  workspaceId: string
): Promise<string> {
  const orca = findOrca(env, platform)
  if (orca === null) throw new Error("Orca's command wasn't found.")
  const { code, stdout, stderr, timedOut } = await run(
    orca,
    ['worktree', 'show', '--worktree', selectorOf(workspaceId), '--json'],
    { timeoutMs: NOTE_TIMEOUT_MS }
  )
  const answer = parsed(stdout)
  if (code !== 0) throw new Error(failureOf(answer, stderr, timedOut))
  const result = isRecord(answer) ? answer.result : undefined
  const worktree = isRecord(result) ? result.worktree : undefined
  const comment = isRecord(worktree) ? worktree.comment : undefined
  if (typeof comment !== 'string')
    throw new Error("Orca's command answered without the workspace's notes.")
  return shortened(firstParagraph(comment))
}
