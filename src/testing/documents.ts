import type { MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, hostError, mockHost } from 'orca/testing'
import type {
  Change,
  ChatsAnswer,
  DocumentAnswer,
  DocumentId,
  ForWorkspace,
} from '../shared/openspec'
import { withHeartbeats } from './async'
import { focus } from './fixtures'
import {
  goBack,
  landed,
  mountCounting,
  openPage,
  pressArtifact,
  pressEntry,
  text,
} from './panel'

/** Moves the panel's heartbeat on by `count` beats, one unless given. */
export type Beat = (count?: number) => void

/** The panels `mountDocuments` mounted: a test that fails before unmounting its own leaves it to `withDocuments`. */
const mounted = new Set<TestPanel>()

/** Runs `use` between heartbeats (see `withHeartbeats`), then checks and unmounts the panels it mounted. */
export function withDocuments(
  use: (beat: Beat) => Promise<void>
): Promise<void> {
  return withHeartbeats(async (beat) => {
    try {
      await use(beat)
      for (const view of mounted)
        assert.deepEqual([view.errors, view.warnings], [[], []])
    } finally {
      for (const view of mounted) await view.unmount()
      mounted.clear()
    }
  })
}

/** Unmounts a panel of `mountDocuments`, as a hidden one is, and gives what it leaves behind for the next. */
export async function hideDocuments(
  view: TestPanel
): Promise<NonNullable<MountOptions['persisted']>> {
  const { plugin, workspace } = view.persisted
  await view.unmount()
  mounted.delete(view)
  return { plugin, workspace }
}

/** What the worker finds of one of a change's documents: its text, another answer, or a function that gives or throws one. */
export type Found =
  | string
  | DocumentAnswer
  | (() => string | DocumentAnswer | Promise<string | DocumentAnswer>)

/** What a test may change of the worktree while the panel shows it (see `mountDocuments`). */
export type DocumentsWorktree = {
  changes: Change[]
  archive: Change[]
  /** By the change's key; none for a change without a proposal. */
  proposals: Record<string, Found>
  /** The same for designs. */
  designs: Record<string, Found>
  /** The chats of the Sessions footer. */
  chats?: ChatsAnswer
  /** What Orca says when it can't open a file. */
  refuses?: string
  /** What opening a file waits for, and fails with. */
  opens?: () => Promise<unknown>
  /** The workspace that the answers about documents name (see `ForWorkspace`). */
  readFor?: string
}

/** Mounts the panel on the worktree "main", whose files are `worktree`. */
export async function mountDocuments(
  worktree: DocumentsWorktree,
  persisted: MountOptions['persisted'] = { plugin: { dataSource: 'worktree' } }
) {
  const host = mockHost({
    requests: {
      ...(worktree.chats === undefined
        ? {}
        : { 'openspec.chats': worktree.chats }),
      'openspec.changes': () => ({
        kind: 'changes',
        changes: worktree.changes,
      }),
      'openspec.archive': () => ({
        kind: 'changes',
        changes: worktree.archive,
        older: 0,
      }),
      'openspec.document': async (input: {
        key: string
        document: DocumentId
      }): Promise<DocumentAnswer & ForWorkspace> => {
        const found = (
          input.document === 'design' ? worktree.designs : worktree.proposals
        )[input.key]
        const given =
          typeof found === 'function'
            ? await found()
            : (found ?? { kind: 'no-document' as const })
        const answer: DocumentAnswer =
          typeof given === 'string' ? { kind: 'document', text: given } : given
        return worktree.readFor === undefined
          ? answer
          : { ...answer, workspaceId: worktree.readFor }
      },
      'openspec.openDocument': async () => {
        await worktree.opens?.()
        if (worktree.refuses !== undefined)
          throw hostError('action_failed', worktree.refuses)
        return { opened: true }
      },
    },
  })
  const { view, draws } = await mountCounting({ host, persisted })
  mounted.add(view)
  await view.emit('workspace.changed', focus('workspace-main'))
  await view.settled()
  return { view, host, draws }
}

/** Shows the view of `document` of the change keyed `key` on its page, opened first, and lets the document land. */
export async function showDocument(
  view: TestPanel,
  { key, document, beat }: { key: string; document: DocumentId; beat: Beat }
) {
  if (!view.find({ testId: `change-page-artifacts-${key}` })) {
    if (view.find({ testId: 'change-page-back' })) await goBack(view)
    await openPage(view, key)
  }
  await pressEntry(view, key, 'artifacts')
  if (document !== 'proposal') await pressArtifact(view, key, document)
  beat()
  await landed(
    view,
    () => text(view, `change-page-view-${key}`) !== `Reading the ${document}…`
  )
}

/** The words of a node, those of its parts side by side joined by a space, with a bullet, an image, as •. */
export const words = (node: TreeSnapshot | string): string => {
  if (typeof node === 'string') return node
  if (node.type === 'Image') return '•'
  if (node.type === 'Markdown') return `<md>${node.props?.content}</md>`
  if (node.type === 'CodeView') return `<pre>${node.props?.code}</pre>`
  const inner = (node.children ?? [])
    .filter((child) => child !== null)
    .map(words)
  return ['Text', 'Code', 'Badge'].includes(node.type)
    ? inner.join('')
    : inner.filter(Boolean).join(' ')
}

/** Whether the text `shown` shows muted. */
export const isMuted = (view: TestPanel, shown: string) =>
  view.findAll({ type: 'Text' }).find((item) => item.text === shown)?.props
    .muted === true
