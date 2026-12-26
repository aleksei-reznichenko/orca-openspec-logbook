import type { TestPanel } from 'orca/testing'
import { assert, mockHost, mount, test } from 'orca/testing'
import type { ForWorkspace, NoteAnswer } from '../../shared/openspec'
import { deferred, mountPanel, noteRequests } from '../../testing'
import type { NoteReadsContext } from './note'
import {
  forgetNote,
  noteReads,
  readNote,
  startNoteReads,
  workspaceNote,
} from './note'

type Answer = NoteAnswer & ForWorkspace

/**
 * Runs `use` with the panel mounted over the sample changes, so it reads no note itself, the reads started where the
 * note can show unless `context` says, and each answered by the next of `answers`. `asked()` says how many there were.
 */
async function withReads(
  answers: (() => Answer | Promise<Answer>)[],
  use: (given: { view: TestPanel; asked: () => number }) => Promise<void>,
  context: Partial<NoteReadsContext> = {}
): Promise<void> {
  const left = [...answers]
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.note': () => {
        const answer = left.shift()
        if (!answer) throw new Error('no answer to give')
        return answer()
      },
    },
  })
  const view = await mountPanel({ host })
  startNoteReads({
    canShow: () => true,
    isForAnotherWorktree: () => false,
    ...context,
  })
  forgetNote()
  try {
    await use({ view, asked: () => noteRequests(host) })
  } finally {
    forgetNote()
    await view.unmount()
  }
}

test('keeps the note a read gave, and none where the workspace has none', async () => {
  await withReads(
    [() => ({ note: 'Payment retries' }), () => ({ note: '' })],
    async () => {
      assert.equal(workspaceNote(), '', 'before the first read')
      await readNote()
      assert.equal(workspaceNote(), 'Payment retries')
      await readNote()
      assert.equal(workspaceNote(), '')
    }
  )
})

test('draws the panel for a new note alone, not for an equal one or a failed read', async () => {
  const answers = ['Payment retries', 'Payment retries', null, 'done']
  const host = mockHost({
    requests: {
      'openspec.note': () => {
        const note = answers.shift()
        if (typeof note !== 'string') throw new Error('no note')
        return { note }
      },
    },
  })
  let draws = 0
  const view = await mount(
    {
      default: () => {
        draws += 1
        return workspaceNote()
      },
    },
    { host }
  )
  startNoteReads({ canShow: () => true, isForAnotherWorktree: () => false })
  forgetNote()
  const drawn: number[] = []
  for (let i = 0; i < 4; i++) {
    draws = 0
    await readNote()
    await view.settled()
    drawn.push(draws)
  }
  assert.deepEqual([drawn, noteRequests(host)], [[1, 0, 0, 1], 4])
  forgetNote()
  await view.unmount()
})

test('runs one read at a time, and one more for all those asked for meanwhile, which end with it', async () => {
  const [first, second] = [deferred<Answer>(), deferred<Answer>()]
  await withReads(
    [() => first.promise, () => second.promise],
    async ({ asked }) => {
      const { finished } = noteReads()
      const ended: string[] = []
      const reads = ['first', 'second', 'third'].map(async (name) => {
        await readNote()
        ended.push(name)
      })
      assert.deepEqual([asked(), noteReads().reading], [1, true])
      first.resolve({ note: 'old' })
      await new Promise((resolve) => setTimeout(resolve, 0))
      // The one that follows runs: the first note shows, and no read has ended.
      assert.deepEqual([workspaceNote(), asked(), ended], ['old', 2, []])
      second.resolve({ note: 'new' })
      await Promise.all(reads)
      assert.deepEqual(
        [workspaceNote(), asked(), ended.length, noteReads()],
        ['new', 2, 3, { reading: false, due: false, finished: finished + 1 }]
      )
    }
  )
})

test('keeps the note when a read fails, and shows the next that works', async () => {
  await withReads(
    [
      () => ({ note: 'Payment retries' }),
      () => Promise.reject(new Error("Orca's command wasn't found.")),
      () => ({ note: 'done' }),
    ],
    async ({ view }) => {
      await readNote()
      const { finished } = noteReads()
      await readNote()
      assert.deepEqual(
        [workspaceNote(), noteReads()],
        [
          'Payment retries',
          { reading: false, due: false, finished: finished + 1 },
        ]
      )
      await readNote()
      assert.equal(workspaceNote(), 'done')
      assert.deepEqual(view.errors, [])
    }
  )
})

test('drops the read that runs as the note is forgotten, with the one due after it', async () => {
  const late = deferred<Answer>()
  await withReads(
    [
      () => ({ note: 'of the last workspace' }),
      () => late.promise,
      () => ({ note: 'of this one' }),
    ],
    async ({ asked }) => {
      await readNote()
      const reads = [readNote(), readNote()]
      forgetNote()
      assert.deepEqual([workspaceNote(), noteReads().reading], ['', false])
      await readNote()
      assert.equal(workspaceNote(), 'of this one')
      late.resolve({ note: 'late' })
      await Promise.all(reads)
      assert.deepEqual([workspaceNote(), asked()], ['of this one', 3])
    }
  )
})

test('changes nothing for an answer read for another workspace', async () => {
  await withReads(
    [
      () => ({ note: 'own', workspaceId: 'a' }),
      () => ({ note: "another's", workspaceId: 'b' }),
    ],
    async () => {
      await readNote()
      await readNote()
      assert.equal(workspaceNote(), 'own')
    },
    { isForAnotherWorktree: ({ workspaceId }) => workspaceId === 'b' }
  )
})

test("reads nothing while the note can't show, nor once more after a read where it no longer can, and is due then", async () => {
  let shows = false
  const slow = deferred<Answer>()
  await withReads(
    [() => slow.promise, () => ({ note: 'after' })],
    async ({ asked }) => {
      await readNote()
      const { reading, due } = noteReads()
      assert.deepEqual([asked(), reading, due], [0, false, true])
      shows = true
      const reads = [readNote(), readNote()]
      shows = false
      slow.resolve({ note: 'before' })
      await Promise.all(reads)
      assert.deepEqual(
        [asked(), workspaceNote(), noteReads().reading, noteReads().due],
        [1, 'before', false, true]
      )
    },
    { canShow: () => shows }
  )
})
