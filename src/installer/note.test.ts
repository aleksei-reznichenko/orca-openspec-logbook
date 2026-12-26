import { assert, test } from 'orca/testing'
import type { Run } from '../testing'
import { ended, onMachine } from '../testing'
import { firstParagraph, readNote } from './note'
import type { Ended } from './programs'

const id = 'identity:wt2:local:1fd75e4d'

/** What `orca worktree show --json` answers for a workspace with the notes `comment`, as Orca 1.4.323 does, less its other fields. */
const shown = (comment?: unknown) =>
  ended(
    JSON.stringify({
      id: '7cd9b1e9',
      ok: true,
      result: {
        worktree: {
          id: 'd574d96d::/work/app',
          identity: { key: 'wt2:local:1fd75e4d', executionHostId: 'local' },
          path: '/work/app',
          displayName: 'app',
          ...(comment === undefined ? {} : { comment }),
          linkedIssue: null,
        },
      },
      _meta: { runtimeId: '560ab792' },
    })
  )

/** Whether an error's message is `reason`, whole. */
const saying = (reason: string) => (error: unknown) =>
  error instanceof Error && error.message === reason

/** The note read where Orca's CLI ends as `end`, and the calls of it. */
async function noteFrom(
  end: Ended,
  workspaceId = id
): Promise<{ note: string; runs: Run[] }> {
  let read = { note: '', runs: [] as Run[] }
  await onMachine({ answer: () => end }, async (machine, runs) => {
    read = { note: await readNote(machine, workspaceId), runs }
  })
  return read
}

test("gives the first paragraph of a workspace's notes, as it is written", async () => {
  const link =
    'Retry **failed** payments, see [the issue](https://example.com/12)'
  for (const [notes, note] of [
    ['Payment retries', 'Payment retries'],
    [
      'Retry failed payments\nwith a growing delay\n\nUse the mock bank.',
      'Retry failed payments with a growing delay',
    ],
    [link, link],
    ['# Payment bug\n\nRetry failed payments.', '# Payment bug'],
    [
      '- [ ] Retry failed payments\n- [ ] Log each retry',
      '- [ ] Retry failed payments - [ ] Log each retry',
    ],
    ['', ''],
    [' \n\t\n\n', ''],
    // Blank lines before it, spaces around and inside its lines, and Windows' line breaks.
    [
      '\n \n  Payment   retries \r\n\tdone\r\n \r\nMore',
      'Payment retries done',
    ],
  ] as const) {
    assert.equal(firstParagraph(notes), note, JSON.stringify(notes))
    assert.equal((await noteFrom(shown(notes))).note, note)
  }
})

test('cuts a note over 300 characters, so that Orca takes the layout', async () => {
  const whole = 'a'.repeat(300)
  assert.equal((await noteFrom(shown(whole))).note, whole)
  const { note } = await noteFrom(shown('b'.repeat(20_000)))
  assert.equal(note, `${'b'.repeat(299)}…`)
  // Where a space comes last, it goes too.
  const spaced = await noteFrom(shown(`${'c'.repeat(298)} ${'d'.repeat(50)}`))
  assert.equal(spaced.note, `${'c'.repeat(298)}…`)
})

test('asks Orca for the one workspace, by a selector its command takes', async () => {
  for (const [workspaceId, selector] of [
    [id, id],
    ['folder:0b1c', 'folder:0b1c'],
    // A worktree without an identity.
    ['d574d96d::/work/my app', 'id:d574d96d::/work/my app'],
  ] as const) {
    const { runs } = await noteFrom(shown('Payment retries'), workspaceId)
    assert.deepEqual(runs, [
      {
        program: 'orca',
        args: ['worktree', 'show', '--worktree', selector, '--json'],
        cwd: undefined,
      },
    ])
  }
})

test("rejects when Orca's command can't give the notes, with a reason that holds none of them", async () => {
  const secret = 'a private note'
  const error = (message: string, answerId: string) =>
    ended(
      JSON.stringify({
        id: answerId,
        ok: false,
        error: { code: 'selector_not_found', message },
      }),
      1
    )
  for (const [end, reason] of [
    // The same reason each time, though each answer has an id of its own.
    [error('selector_not_found', '0f26b648'), 'selector_not_found'],
    [error('selector_not_found', '1a37c759'), 'selector_not_found'],
    [ended(secret, 1, 'Orca is not running'), 'Orca is not running'],
    [ended(secret, 1), 'It gave no reason.'],
    [
      { ...ended(secret, null), timedOut: true },
      'It took too long and was stopped.',
    ],
    [ended(secret), "Orca's command answered without the workspace's notes."],
    [shown(), "Orca's command answered without the workspace's notes."],
    [shown([secret]), "Orca's command answered without the workspace's notes."],
  ] as const)
    await assert.rejects(noteFrom(end), saying(reason))

  await onMachine({ programs: ['claude'] }, async (machine, runs) => {
    await assert.rejects(
      readNote(machine, id),
      saying("Orca's command wasn't found.")
    )
    assert.deepEqual(runs, [])
  })
})
