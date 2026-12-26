import { read } from 'orca'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mockHost, test } from 'orca/testing'
import { workspaceNote } from '../entities/workspace'
import { refreshing } from '../shared/lib'
import type {
  ChangesAnswer,
  ForWorkspace,
  ListInput,
  NoteAnswer,
  Unchanged,
} from '../shared/openspec'
import {
  boxes,
  change,
  chatsAnswer,
  closeGallery,
  deferred,
  drawn,
  emptyState,
  focus,
  goBack,
  group,
  mountCounting,
  mountPanel,
  nodes,
  noteRequests,
  openGallery,
  openPage,
  pressAbout,
  pressDataSwitch,
  task,
  text,
  withHeartbeats,
} from '../testing'

// panel-data, "Keeping a note current", "Another workspace's note" and "A note that can't be read": when the focused
// workspace's note is read, and what of it shows.

const main = 'workspace-main'
type Answer = NoteAnswer & ForWorkspace

/** The note that shows under the workspace's name: what comes before the facts there, or '' for none. */
const shown = (view: TestPanel) =>
  /^(?:(.*)\s· )?1 active\s· synced/.exec(
    text(view, 'worktree-title-description') ?? ''
  )?.[1] ?? ''

/**
 * Runs `use` with the counting panel on the worktree `main`, with one change, "add-notes", whose list the worker
 * sends once, or as `changes` says, and whose note `note` gives, and with heartbeats that `beat` steps, and `beatHeld`
 * while the test holds an answer back, which `beat` would wait for. `asked()` says how many reads of the note there
 * were since it was last asked, or since the panel opened.
 */
async function withNote(
  note: () => Answer | Promise<Answer>,
  use: (given: {
    view: TestPanel
    draws: () => number
    asked: () => number
    beat: (seconds?: number) => Promise<void>
    beatHeld: (seconds: number) => Promise<void>
  }) => Promise<void>,
  changes: () => ChangesAnswer = () => ({
    kind: 'changes',
    changes: [
      change('add-notes', [
        group('1. Work', task('1.1', true), task('1.2', false)),
      ]),
    ],
    version: 'v1',
  })
): Promise<void> {
  await withHeartbeats(async (step) => {
    const host = mockHost({
      requests: {
        'openspec.mode': { dev: true },
        'openspec.changes': (input: unknown): ChangesAnswer | Unchanged =>
          (input as ListInput | undefined)?.have === 'v1'
            ? { kind: 'unchanged' }
            : changes(),
        'openspec.chats': chatsAnswer([]),
        'openspec.note': note,
      },
    })
    const { view, draws } = await mountCounting({
      host,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    await view.emit('workspace.changed', focus(main))
    await view.settled()
    let before = 0
    const asked = () => {
      const now = noteRequests(host)
      const since = now - before
      before = now
      return since
    }
    assert.equal(asked(), 1, 'as the panel opens')
    draws()
    // One at a time, so a read that a beat starts lands before the next.
    const beats = async (seconds: number, land: () => Promise<void>) => {
      for (let i = 0; i < seconds; i++) {
        step()
        await land()
      }
    }
    try {
      await use({
        view,
        draws,
        asked,
        beat: (seconds = 1) => beats(seconds, () => view.settled()),
        beatHeld: (seconds) => beats(seconds, drawn),
      })
      assert.deepEqual(view.errors, [])
    } finally {
      // Left mounted by a test that fails, it would fail the next ones too.
      await view.unmount()
    }
  })
}

/** Whether a busy indicator shows anywhere. */
const isBusy = (view: TestPanel) => view.find({ type: 'Spinner' }) !== null

test('reads the note every five heartbeats, and draws nothing while it stays the same', async () => {
  let note = 'Payment retries'
  await withNote(
    () => ({ note }),
    async ({ view, draws, asked, beat }) => {
      assert.equal(shown(view), 'Payment retries')
      await beat(4)
      assert.equal(asked(), 0)
      await beat(16)
      assert.deepEqual([asked(), draws()], [4, 0], 'four reads learned nothing')

      // "A note edited while the panel shows".
      note = 'Payment retries, done'
      const busy: boolean[] = []
      for (let i = 0; i < 5; i++) {
        await beat()
        busy.push(isBusy(view))
      }
      assert.deepEqual(
        [shown(view), busy.includes(true)],
        ['Payment retries, done', false]
      )
      assert.ok(view.find({ testId: 'changes-row-add-notes' }), 'in place')

      // "A note cleared".
      note = ''
      await beat(5)
      assert.equal(shown(view), '')
    }
  )
})

test('shows the new note as Refresh ends, whose spinner stays until it was read', async () => {
  const slow = deferred<Answer>()
  let reads = 0
  await withNote(
    () => (++reads === 1 ? { note: 'old' } : slow.promise),
    async ({ view, asked }) => {
      const pressing = view.press({ role: 'button', label: 'Refresh' })
      await drawn()
      assert.deepEqual([asked(), shown(view), isBusy(view)], [1, 'old', true])
      slow.resolve({ note: 'new' })
      await pressing
      assert.deepEqual([shown(view), isBusy(view)], ['new', false])
    }
  )
})

test('gives the Refresh button back within 2 seconds while Orca is slow, and shows the note once it is there', async () => {
  const slow = deferred<Answer>()
  let reads = 0
  await withNote(
    () => (++reads === 1 ? { note: 'old' } : slow.promise),
    async ({ view }) => {
      const at = performance.now()
      const pressing = view.press({ role: 'button', label: 'Refresh' })
      await drawn()
      assert.equal(isBusy(view), true)
      while (read(refreshing) && performance.now() - at < 4000) await drawn()
      const took = performance.now() - at
      assert.ok(took > 1500 && took < 3000, `${took} ms`)
      // The kit no longer draws by itself for an answer held back this long.
      const drawing = view.rerender()
      await drawn()
      assert.deepEqual([isBusy(view), shown(view)], [false, 'old'])
      slow.resolve({ note: 'new' })
      await Promise.all([pressing, drawing])
      await view.settled()
      assert.equal(shown(view), 'new')
    }
  )
})

test('reads the note on the first heartbeat after it can show, however soon that is after it was asked for', async () => {
  // The panel opens hidden, and shows before any heartbeat.
  await withHeartbeats(async (step) => {
    const host = mockHost({
      requests: {
        'openspec.mode': { dev: true },
        'openspec.changes': { kind: 'changes', changes: [change('add-notes')] },
        'openspec.chats': chatsAnswer([]),
        'openspec.note': { note: 'Payment retries' },
      },
    })
    const view = await mountPanel({
      host,
      visible: false,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    try {
      await view.emit('workspace.changed', focus(main))
      await view.setVisible(true)
      assert.equal(noteRequests(host), 0)
      step()
      await view.settled()
      assert.deepEqual(
        [noteRequests(host), shown(view)],
        [1, 'Payment retries']
      )
    } finally {
      await view.unmount()
    }
  })
  // Orca focuses a workspace while the About page shows, which closes before the next heartbeat.
  let workspaceId = main
  await withNote(
    () => ({ note: `of ${workspaceId}`, workspaceId }),
    async ({ view, asked, beat }) => {
      await pressAbout(view)
      workspaceId = 'workspace-other'
      await view.emit('workspace.changed', focus(workspaceId))
      await pressAbout(view)
      assert.deepEqual([asked(), shown(view)], [0, ''])
      await beat()
      assert.deepEqual([asked(), shown(view)], [1, 'of workspace-other'])
    }
  )
})

test('reads no note while the panel is hidden, and reads it on the first heartbeat after', async () => {
  let note = 'old'
  await withNote(
    () => ({ note }),
    async ({ view, asked, beat }) => {
      await view.setVisible(false)
      note = 'new'
      await beat(10)
      assert.equal(asked(), 0)
      await view.setVisible(true)
      await beat()
      assert.deepEqual([asked(), shown(view)], [1, 'new'])
      // From then on, every five.
      await beat(4)
      assert.equal(asked(), 0)
      await beat()
      assert.equal(asked(), 1)
    }
  )
})

test("reads no note while a change's page, the About page, the gallery or the sample changes show, and reads it within a second of the tabs' return", async () => {
  let note = 'Payment retries'
  await withNote(
    () => ({ note }),
    async ({ view, asked, beat }) => {
      const covers: [
        name: string,
        cover: () => Promise<unknown>,
        uncover: () => Promise<unknown>,
      ][] = [
        [
          "a change's page",
          () => openPage(view, 'add-notes'),
          () => goBack(view),
        ],
        ['the About page', () => pressAbout(view), () => pressAbout(view)],
        ['the gallery', () => openGallery(view), () => closeGallery(view)],
      ]
      for (const [name, cover, uncover] of covers) {
        const last = note
        await cover()
        await beat()
        note = `after ${name}`
        // Refresh there reads the changes, not the note.
        if (name === "a change's page")
          await view.press({ role: 'button', label: 'Refresh' })
        await beat(10)
        assert.equal(asked(), 0, name)
        await uncover()
        assert.equal(shown(view), last, 'the note last read, at once')
        await beat()
        assert.deepEqual([asked(), shown(view)], [1, `after ${name}`])
      }

      // The sample changes have no note, and the worktree's is read anew at once.
      await pressDataSwitch(view)
      await beat(10)
      assert.deepEqual([asked(), workspaceNote()], [0, ''])
      await pressDataSwitch(view)
      assert.deepEqual([asked(), shown(view)], [1, note])
    }
  )
})

test("drops the note with its workspace's name as Orca focuses another, and an answer that comes late for it", async () => {
  const [late, next] = [deferred<Answer>(), deferred<Answer>()]
  const answers = [
    { note: 'Payment retries', workspaceId: main },
    late.promise,
    next.promise,
  ]
  await withNote(
    () => {
      const answer = answers.shift()
      if (!answer) throw new Error('no answer to give')
      return answer
    },
    async ({ view, asked, beatHeld }) => {
      await beatHeld(5)
      assert.deepEqual([asked(), shown(view)], [1, 'Payment retries'])
      const focusing = view.emit('workspace.changed', focus('workspace-other'))
      await drawn()
      assert.deepEqual(
        [text(view, 'worktree-title')?.startsWith('workspace-other'), asked()],
        [true, 1]
      )
      assert.equal(shown(view), '', 'gone with the name')
      late.resolve({ note: 'Payment retries', workspaceId: main })
      await drawn()
      assert.equal(shown(view), '')
      next.resolve({ note: '', workspaceId: 'workspace-other' })
      await focusing
      assert.equal(shown(view), '')
    }
  )
})

test('keeps the note as the same workspace changes its branch or its name, also where the next read fails', async () => {
  let fails = false
  await withNote(
    () =>
      fails
        ? Promise.reject(new Error('Orca is not running'))
        : { note: 'Payment retries', workspaceId: main },
    async ({ view, asked }) => {
      fails = true
      for (const [branch, displayName] of [
        ['other', main],
        ['other', 'renamed'],
      ] as const) {
        await view.emit('workspace.changed', {
          context: { workspaceId: main, branch, displayName, terminals: [] },
        })
        await view.settled()
        assert.equal(asked(), 1, 'read again at once')
        assert.match(
          text(view, 'worktree-title-description') ?? '',
          /^Payment retries · branch other · 1 active/
        )
      }
    }
  )
})

test('changes nothing for a note read for a workspace the panel does not follow yet', async () => {
  let answer = { note: 'mine', workspaceId: main }
  await withNote(
    () => answer,
    async ({ view, beat }) => {
      // The worker answers for the new focus before Orca tells the panel.
      answer = { note: 'theirs', workspaceId: 'workspace-other' }
      await beat(5)
      assert.equal(shown(view), 'mine')
      await view.emit('workspace.changed', focus('workspace-other'))
      assert.equal(shown(view), 'theirs')
    }
  )
})

test("shows everything as for a workspace without a note, with no warning, where the note can't be read", async () => {
  await withNote(
    () => Promise.reject(new Error("Orca's command wasn't found.")),
    async ({ view, draws, asked, beat }) => {
      assert.equal(shown(view), '')
      assert.ok(view.find({ testId: 'changes-row-add-notes' }))
      assert.equal(view.find({ type: 'Callout' }), null)
      await beat(10)
      assert.deepEqual([asked(), draws()], [2, 0])
    }
  )
})

test('keeps the note through a read that fails', async () => {
  let fails = false
  await withNote(
    () =>
      fails
        ? Promise.reject(new Error('Orca is not running'))
        : { note: 'Payment retries' },
    async ({ view, asked, beat }) => {
      fails = true
      await beat(5)
      assert.deepEqual([asked(), shown(view)], [1, 'Payment retries'])
      assert.equal(view.find({ type: 'Callout' }), null)
    }
  )
})

test('shows the changes before a note that takes long, reads them on meanwhile, and asks for no second note', async () => {
  const slow = deferred<Answer>()
  let notes = 0
  let lists = 0
  await withNote(
    () => (++notes === 2 ? slow.promise : { note: 'Payment retries' }),
    async ({ view, asked, beat, beatHeld }) => {
      // As Orca focuses a workspace, the panel reads as it does when it opens.
      const focusing = view.emit('workspace.changed', focus('workspace-other'))
      await drawn()
      assert.ok(view.find({ testId: 'changes-row-add-notes' }))
      assert.deepEqual([asked(), shown(view), isBusy(view)], [1, '', false])
      const before = lists
      await beatHeld(12)
      assert.deepEqual([asked(), lists - before], [0, 2])
      slow.resolve({ note: 'Late, but here' })
      await focusing
      assert.equal(shown(view), 'Late, but here')
      // Five heartbeats after the read ended.
      await beat(4)
      assert.equal(asked(), 0)
      await beat()
      assert.equal(asked(), 1)
    },
    () => {
      lists += 1
      return {
        kind: 'changes',
        changes: [change('add-notes', [group('1. Work', task('1.1', false))])],
      }
    }
  )
})

// sidebar-panel, "Note under the workspace's name", "Facts under the title row" and "Width of the lines under a
// title": how the note is drawn.

/**
 * The panel on the workspace "OSLB-6", on the branch "aleksei/OSLB-6", with the note `note`, over the two active
 * changes "add-notes" and "tidy-up", the first with a goal, or what else `changes` answers.
 */
async function mountNoted(
  note: string,
  changes: ChangesAnswer = {
    kind: 'changes',
    changes: [
      {
        ...change('add-notes', [group('1. Work', task('1.1', false))]),
        goal: 'Show the notes',
      },
      change('tidy-up'),
    ],
  }
): Promise<TestPanel> {
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': changes,
      'openspec.archive': { kind: 'changes', changes: [], older: 0 },
      'openspec.chats': chatsAnswer([]),
      'openspec.note': { note },
    },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await view.emit('workspace.changed', {
    context: {
      workspaceId: main,
      branch: 'aleksei/OSLB-6',
      displayName: 'OSLB-6',
      terminals: [],
    },
  })
  await view.settled()
  return view
}

/** What stands under the title's line: its parts, each as [width, grows, keeps its width], and its one paragraph. */
function underTitle(view: TestPanel) {
  const [box, end, ...others] = boxes(
    nodes(view).find(({ key }) => key === 'worktree-title-under')?.children
  )
  assert.equal(others.length, 0)
  const paragraphs = boxes(box?.children)
  assert.equal(paragraphs.length, 1)
  return {
    parts: [box, end].map((part) => [
      part?.props?.width,
      part?.props?.grow ?? false,
      part?.props?.shrink ?? true,
    ]),
    paragraph: paragraphs[0],
  }
}

/** The words under the title, where the harness makes the no-break spaces plain, less the time of the last sync. */
const words = (view: TestPanel) =>
  text(view, 'worktree-title-description')?.replace(/\d{2}:\d{2}$/, '14:32')

test("shows the workspace's note under its name, in full color, and the facts right after it, muted", async () => {
  // "A note longer than a line": 80 characters.
  const note =
    'Retry the payments that failed, with a growing delay, and log each retry we make'
  assert.equal(note.length, 80)
  const view = await mountNoted(note)
  assert.equal(
    words(view),
    `${note} · branch aleksei/OSLB-6 · 2 active · synced 14:32`
  )
  const { parts, paragraph } = underTitle(view)
  const looks = (item: TreeSnapshot | undefined) => [
    item?.type,
    item?.props?.size,
    item?.props?.muted ?? false,
    item?.props?.truncate ?? false,
  ]
  // One text that wraps, never cut, whose first words are the note, and in it the facts.
  assert.deepEqual(
    [
      looks(paragraph),
      paragraph?.children?.[0],
      looks(boxes(paragraph?.children)[0]),
    ],
    [['Text', 'xs', false, false], note, ['Text', 'xs', true, false]]
  )
  // From the panel's left edge to the middle of the header's last button, under the row of the name, its badge and
  // the header's buttons.
  assert.deepEqual(parts, [
    [0, true, true],
    [12, false, false],
  ])
  const header = nodes(view).find(({ key }) => key === 'header')
  assert.deepEqual(
    boxes(header?.children).map(({ key }) => key),
    ['header-line', 'worktree-title-under']
  )
  assert.equal(text(view, 'worktree-title'), 'OSLB-6 Workspace')
  // "Scrolling the list": in the header, not in what scrolls.
  const path = view.find({ testId: 'worktree-title-description' })?.path
  assert.ok(path?.includes('/header/') && !path.includes('/active-body/'))

  // "Each tab".
  for (const tab of ['archived', 'specs', 'active']) {
    await view.press({ testId: `tab-${tab}` })
    assert.ok(words(view)?.startsWith(`${note} · branch`), tab)
  }

  // "A change's page": its goal and its facts, as for any workspace.
  await openPage(view, 'add-notes')
  assert.equal(text(view, 'worktree-title-description'), undefined)
  assert.match(
    text(view, 'change-page-description') ?? '',
    /^Show the notes · .*synced \d{2}:\d{2}$/
  )
  assert.ok(!JSON.stringify(view.tree()).includes(note))
  await goBack(view)

  // "The sample changes".
  await pressDataSwitch(view)
  assert.match(
    text(view, 'worktree-title-description') ?? '',
    /^\d+ active · \d+ archived · loaded \d{2}:\d{2}$/
  )
  assert.ok(!JSON.stringify(view.tree()).includes(note))
  assert.deepEqual([view.errors, view.warnings], [[], []])
  await view.unmount()
})

test('shows the facts right under the name of a workspace without a note, starting with a capital', async () => {
  const view = await mountNoted('')
  assert.equal(words(view), 'Branch aleksei/OSLB-6 · 2 active · synced 14:32')
  const { paragraph } = underTitle(view)
  assert.deepEqual(
    [paragraph?.props?.muted, boxes(paragraph?.children)],
    [true, []]
  )
  await view.unmount()
})

test('shows the note as it is written, signs of Markdown and all', async () => {
  const note =
    '- [ ] Retry **failed** payments, see [the issue](https://example.com/12)'
  const view = await mountNoted(note)
  assert.equal(underTitle(view).paragraph?.children?.[0], note)
  await view.unmount()
})

test("shows the note over the tab's empty state where there is nowhere to read changes from", async () => {
  const view = await mountNoted('Payment retries', { kind: 'no-openspec' })
  assert.match(words(view) ?? '', /^Payment retries · branch aleksei\/OSLB-6/)
  assert.ok(emptyState(view))
  await view.unmount()
})
