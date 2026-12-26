import { read } from 'orca'
import type { TestPanel } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import type { ChatsAnswer, ForWorkspace } from '../../shared/openspec'
import {
  chatRequests,
  chatsAnswer,
  deferred,
  earlierChat,
  mountPanel,
  openChat,
} from '../../testing'
import {
  footerChoice,
  isChatOpen,
  toggleChat,
  toggleEarlier,
  toggleFooter,
} from './choices'
import type { ChatReadsContext } from './data'
import {
  chatReads,
  forgetChats,
  isChatNews,
  readChats,
  shownChats,
  startChatReads,
  statusOn,
} from './data'
import { sampleChats } from './samples'

type Answer = () =>
  | (ChatsAnswer & ForWorkspace)
  | Promise<ChatsAnswer & ForWorkspace>

/**
 * Runs `use` with the panel mounted over the sample changes, so it reads no chats itself, the reads started in a
 * visible panel unless `context` says, and each answered by the next of `answers`, the last one again after that.
 * `asked()` says how many reads there were.
 */
async function withReads(
  answers: Answer[],
  use: (given: { view: TestPanel; asked: () => number }) => Promise<void>,
  context: Partial<ChatReadsContext> = {}
): Promise<void> {
  let next = 0
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.chats': () => {
        const answer = answers[Math.min(next++, answers.length - 1)]
        if (!answer) throw new Error('no answer to give')
        return answer()
      },
    },
  })
  const view = await mountPanel({ host })
  startChatReads({
    isVisible: () => true,
    isForAnotherWorktree: () => false,
    ...context,
  })
  forgetChats()
  try {
    await use({ view, asked: () => chatRequests(host) })
  } finally {
    forgetChats()
    await view.unmount()
  }
}

/** The ids of the open chats that the footer would show, and the last read's error. */
const shown = () => {
  const now = shownChats(false)
  return now && [now.chats?.open.map(({ id }) => id), now.error]
}

test('shows the chats a read found, and sets nothing for an equal answer', async () => {
  await withReads(
    [
      () => chatsAnswer([openChat('a')]),
      () => chatsAnswer([openChat('a')]),
      () => chatsAnswer([openChat('b')]),
    ],
    async () => {
      assert.equal(shownChats(false), null, 'before the first read')
      await readChats()
      assert.deepEqual(shown(), [['a'], ''])
      const held = shownChats(false)?.chats
      await readChats()
      assert.equal(shownChats(false)?.chats, held, 'the very same object')
      await readChats()
      assert.deepEqual(shown(), [['b'], ''])
    }
  )
})

test('shows nothing without a chat to list, or with nowhere to read from', async () => {
  const nowhere = ['no-worktree', 'no-openspec', 'remote'] as const
  const answers = [
    () => chatsAnswer([]),
    () => chatsAnswer([], [earlierChat('c', 1), earlierChat('d', 2)]),
    ...nowhere.map((kind) => () => ({ kind })),
  ]
  await withReads(answers, async () => {
    await readChats()
    assert.equal(shownChats(false), null)
    await readChats()
    assert.deepEqual(shown(), [[], ''], 'earlier chats alone')
    for (const kind of nowhere) {
      await readChats()
      assert.equal(shownChats(false), null, kind)
    }
  })
})

test('tells how the chat on a change is doing: on the one it logged on last, the most urgent chat', async () => {
  const answers: Answer[] = [
    () =>
      chatsAnswer(
        [
          openChat('asks', {
            status: 'needs-you',
            changes: ['shared', 'left'],
          }),
          openChat('works', { status: 'working', changes: ['own', 'shared'] }),
          openChat('works-too', { status: 'working', changes: ['shared'] }),
          openChat('archived', {
            changes: ['archive/2026-12-24-gone', 'gone', 'left'],
          }),
          openChat('rests', { changes: ['quiet'] }),
          openChat('explores'),
        ],
        [earlierChat('closed', 1, 'finished')]
      ),
    () => chatsAnswer([openChat('rests', { changes: ['shared'] })]),
    () => ({ kind: 'no-worktree' }),
  ]
  const keys = ['shared', 'own', 'quiet', 'left', 'gone', 'finished', 'unknown']
  const statuses = () => keys.map((key) => statusOn(key, false))
  await withReads(answers, async () => {
    const none = keys.map(() => undefined)
    assert.deepEqual(statuses(), none, 'before the first read')
    await readChats()
    assert.deepEqual(statuses(), [
      'needs-you',
      'working',
      'idle',
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    await readChats()
    assert.deepEqual(
      statuses(),
      ['idle', ...none.slice(1)],
      'the others were closed'
    )
    await readChats()
    assert.deepEqual(statuses(), none, 'nowhere to read from')
    // The sample chats answer for the sample changes, whatever was read.
    const samples = [
      'add-view-switcher',
      'add-data-worker',
      'show-change-time',
    ].map((key) => statusOn(key, true))
    assert.deepEqual(samples, ['needs-you', 'working', undefined])
  })
})

test('reads one at a time, and once more for any number of reads asked for meanwhile', async () => {
  const [first, second] = [deferred<ChatsAnswer>(), deferred<ChatsAnswer>()]
  await withReads(
    [() => first.promise, () => second.promise],
    async ({ asked }) => {
      const all = readChats()
      assert.deepEqual(chatReads(), { reading: true, due: false })
      for (let i = 0; i < 3; i++) await readChats()
      assert.equal(asked(), 1)
      assert.deepEqual(chatReads(), { reading: true, due: true })
      first.resolve(chatsAnswer([openChat('a')]))
      second.resolve(chatsAnswer([openChat('b')]))
      await all
      assert.equal(asked(), 2)
      assert.deepEqual(shown(), [['b'], ''])
      assert.deepEqual(chatReads(), { reading: false, due: false })
    }
  )
})

test('reads nothing while the panel is hidden, and is due once it shows', async () => {
  let visible = false
  const running = deferred<ChatsAnswer>()
  const answers = [() => running.promise, () => chatsAnswer([openChat('b')])]
  await withReads(
    answers,
    async ({ asked }) => {
      await readChats()
      assert.deepEqual(
        [asked(), chatReads()],
        [0, { reading: false, due: true }]
      )
      visible = true
      const all = readChats()
      // Asked for again during that read, then hidden before it ends.
      await readChats()
      visible = false
      running.resolve(chatsAnswer([openChat('a')]))
      await all
      assert.deepEqual(
        [asked(), chatReads()],
        [1, { reading: false, due: true }]
      )
      assert.deepEqual(shown(), [['a'], ''])
      visible = true
      await readChats()
      assert.deepEqual(
        [asked(), chatReads()],
        [2, { reading: false, due: false }]
      )
    },
    { isVisible: () => visible }
  )
})

test('keeps the last chats when a read fails, with the reason, until one works again', async () => {
  const fail = (message: string) => () => {
    throw hostError('action_failed', message)
  }
  await withReads(
    [
      fail('first'),
      () => chatsAnswer([openChat('a')]),
      fail('later'),
      () => chatsAnswer([openChat('a')]),
    ],
    async () => {
      await readChats()
      assert.deepEqual(shown(), [undefined, 'first'], 'no chats yet')
      await readChats()
      assert.deepEqual(shown(), [['a'], ''])
      await readChats()
      assert.deepEqual(shown(), [['a'], 'later'])
      assert.equal(chatReads().reading, false)
      await readChats()
      assert.deepEqual(
        shown(),
        [['a'], ''],
        'an equal answer takes the reason away'
      )
    }
  )
})

test('drops an answer for another worktree, and a read still running as the chats are forgotten', async () => {
  const late = deferred<ChatsAnswer>()
  await withReads(
    [
      () => ({ ...chatsAnswer([openChat('mine')]), workspaceId: 'here' }),
      () => ({ ...chatsAnswer([openChat('theirs')]), workspaceId: 'there' }),
      () => late.promise,
      () => ({ ...chatsAnswer([openChat('next')]), workspaceId: 'here' }),
    ],
    async ({ asked }) => {
      await readChats()
      await readChats()
      assert.deepEqual(shown(), [['mine'], ''])
      const running = readChats()
      forgetChats()
      assert.equal(shownChats(false), null)
      // The next read starts at once, not after the one dropped.
      await readChats()
      assert.equal(asked(), 4)
      late.resolve(chatsAnswer([openChat('late')]))
      await running
      assert.deepEqual(shown(), [['next'], ''])
    },
    { isForAnotherWorktree: ({ workspaceId }) => workspaceId === 'there' }
  )
})

test("tells an agent's news from the state the footer shows already", async () => {
  const open = [
    openChat('a', { status: 'working' }),
    openChat('b', { status: 'needs-you' }),
  ]
  const running = deferred<ChatsAnswer>()
  await withReads(
    [
      () => chatsAnswer(open),
      () => running.promise,
      () => ({ kind: 'remote' }),
    ],
    async () => {
      assert.equal(
        isChatNews({ sessionId: 'a', state: 'working' }),
        true,
        'nothing read yet'
      )
      await readChats()
      assert.equal(isChatNews({ sessionId: 'a', state: 'working' }), false)
      assert.equal(isChatNews({ sessionId: 'b', state: 'blocked' }), false)
      assert.equal(isChatNews({ sessionId: 'b', state: 'waiting' }), false)
      assert.equal(isChatNews({ sessionId: 'a', state: 'done' }), true)
      assert.equal(
        isChatNews({ sessionId: 'c', state: 'working' }),
        true,
        'a chat not listed'
      )
      assert.equal(
        isChatNews({ state: 'working' }),
        true,
        'one without a session yet'
      )
      // The read that runs may have looked before the state changed back.
      const all = readChats()
      assert.equal(isChatNews({ sessionId: 'a', state: 'working' }), true)
      running.resolve(chatsAnswer(open))
      await all
      await readChats()
      assert.equal(
        isChatNews({ sessionId: 'a', state: 'working' }),
        false,
        'nowhere to read from'
      )
    }
  )
})

test('shows the sample chats with the sample changes, and keeps what the person chose for the footer', async () => {
  await withReads([() => chatsAnswer([openChat('a')])], async ({ view }) => {
    await readChats()
    assert.equal(shownChats(true)?.chats, sampleChats)
    assert.deepEqual(read(footerChoice), { open: true, earlier: false })
    toggleFooter()
    toggleEarlier()
    assert.deepEqual(read(footerChoice), { open: false, earlier: true })
    await view.settled()
    assert.deepEqual(
      (view.persisted.plugin as Record<string, unknown>).sessions,
      { open: false, earlier: true }
    )
    toggleFooter()
    toggleEarlier()
    assert.deepEqual(read(footerChoice), { open: true, earlier: false })
  })
})

test('remembers the last 50 chats whose changes were hidden, and none that show again', async () => {
  await withReads([() => chatsAnswer([])], async () => {
    assert.equal(isChatOpen('chat-0'), true, 'until the person hides them')
    for (let n = 0; n < 51; n++) toggleChat(`chat-${n}`)
    assert.deepEqual(
      [isChatOpen('chat-0'), isChatOpen('chat-1'), isChatOpen('chat-50')],
      [true, false, false]
    )
    toggleChat('chat-1')
    assert.deepEqual(
      [isChatOpen('chat-1'), read(footerChoice).closedChats?.length],
      [true, 49]
    )
    assert.deepEqual(
      [read(footerChoice).open, read(footerChoice).earlier],
      [true, false]
    )
  })
})
