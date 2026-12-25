import type { MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import { sampleArchivedChanges, sampleChanges } from '../../entities/change'
import type { Change, ForWorkspace, ProposalAnswer } from '../../shared/openspec'
import {
  archived,
  artifacts,
  boxes,
  change,
  changeRequests,
  deferred,
  drawn,
  focus,
  goBack,
  group,
  guide,
  landed,
  mountCounting,
  nextRead,
  nodes,
  openPage,
  proposalRequests,
  showDetails,
  showTab,
  startOf,
  stripEnd,
  task,
  text,
  withHeartbeats,
} from '../../testing'

type Beat = (count?: number) => void

/** The panels `mountOn` mounted: a test that fails before unmounting its own leaves it to `withProposals`. */
const mounted = new Set<TestPanel>()

/** Runs `use` between heartbeats (see `withHeartbeats`), then checks and unmounts the panels it mounted. */
function withProposals(use: (beat: Beat) => Promise<void>): Promise<void> {
  return withHeartbeats(async (beat) => {
    try {
      await use(beat)
      for (const view of mounted) assert.deepEqual([view.errors, view.warnings], [[], []])
    } finally {
      for (const view of mounted) await view.unmount()
      mounted.clear()
    }
  })
}

/** What the worker finds of a change's `proposal.md`: its text, another answer, or a function that gives or throws one. */
type Found = string | ProposalAnswer | (() => string | ProposalAnswer | Promise<string | ProposalAnswer>)

/** What a test may change of the worktree while the panel shows it (see `mountOn`). */
type Worktree = {
  changes: Change[]
  archive: Change[]
  /** By the change's key; none for a change without a proposal. */
  proposals: Record<string, Found>
  /** What Orca says when it can't open a file. */
  refuses?: string
  /** What opening a file waits for, and fails with. */
  opens?: () => Promise<unknown>
  /** The workspace that the answers about proposals name (see `ForWorkspace`). */
  readFor?: string
}

/** Mounts the panel on the worktree "main", whose files are `worktree`. */
async function mountOn(
  worktree: Worktree,
  persisted: MountOptions['persisted'] = { plugin: { dataSource: 'worktree' } }
) {
  const host = mockHost({
    requests: {
      'openspec.changes': () => ({ kind: 'changes', changes: worktree.changes }),
      'openspec.archive': () => ({ kind: 'changes', changes: worktree.archive, older: 0 }),
      'openspec.proposal': async ({ key }: { key: string }): Promise<ProposalAnswer & ForWorkspace> => {
        const found = worktree.proposals[key]
        const given = typeof found === 'function' ? await found() : (found ?? { kind: 'no-proposal' as const })
        const answer: ProposalAnswer = typeof given === 'string' ? { kind: 'proposal', text: given } : given
        return worktree.readFor === undefined ? answer : { ...answer, workspaceId: worktree.readFor }
      },
      'openspec.openProposal': async () => {
        await worktree.opens?.()
        if (worktree.refuses !== undefined) throw hostError('action_failed', worktree.refuses)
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

/** A worktree with one change, "first", whose proposal is `proposal`. */
const oneChange = (proposal?: Found): Worktree => ({
  changes: [change('first', [group('1. Work', task('1.1', false))])],
  archive: [],
  proposals: proposal === undefined ? {} : { first: proposal },
})

/** Shows the Proposal view of the change keyed `key` in the list, its details shown first, and lets its proposal land. */
async function showProposal(view: TestPanel, key: string, beat: Beat) {
  await showDetails(view, key)
  await view.press({ testId: `changes-artifact-${key}:artifacts` })
  beat()
  await landed(view, () => text(view, `changes-view-${key}`) !== 'Reading the proposal…')
}

/** Mounts a worktree whose one change has the proposal `proposal`, and shows it. */
async function mountShown(proposal: Found, beat: Beat) {
  const worktree = oneChange(proposal)
  const panel = await mountOn(worktree)
  await showProposal(panel.view, 'first', beat)
  return { ...panel, worktree }
}

const button = (view: TestPanel, key: string, id = 'changes') => view.find({ testId: `${id}-open-proposal-${key}` })
const chevron = (view: TestPanel, key: string, n: number, id = 'changes') =>
  view.find({ testId: `${id}-section-chevron-${key}:${n}` })
const pressSection = (view: TestPanel, key: string, n: number, id = 'changes') =>
  view.press({ testId: `${id}-section-chevron-${key}:${n}` })

/** The words of a node, those of its parts side by side joined by a space, with a bullet, an image, as •. */
const words = (node: TreeSnapshot | string): string => {
  if (typeof node === 'string') return node
  if (node.type === 'Image') return '•'
  if (node.type === 'Markdown') return `<md>${node.props?.content}</md>`
  const inner = (node.children ?? []).filter((child) => child !== null).map(words)
  return ['Text', 'Code', 'Badge'].includes(node.type) ? inner.join('') : inner.filter(Boolean).join(' ')
}

/** Every row under the Artifacts row of the change keyed `key`, in order, in words: its sections and their text. */
const rowsUnder = (view: TestPanel, key: string, id = 'changes') => {
  const row = new RegExp(
    `^${id}-(section|section-text|capability|view|proposal-intro|proposal-none|proposal-whole|proposal-open-error|proposal-error)-${key}(:|$)`
  )
  return nodes(view)
    .filter((node) => row.test(node.key ?? ''))
    .map(words)
}

/** The sections' names of the change keyed `key` whose chevron is "Collapse …", so those that are open. */
const openSections = (view: TestPanel, key: string, id = 'changes') =>
  [1, 2, 3, 4, 5].flatMap((n) => {
    const [, name] = /^Collapse (.+)$/.exec(chevron(view, key, n, id)?.label ?? '') ?? []
    return name === undefined ? [] : [name]
  })

/** Whether the text `words` shows muted. */
const isMuted = (view: TestPanel, shown: string) =>
  view.findAll({ type: 'Text' }).find((item) => item.text === shown)?.props.muted === true

const spec = `# Proposal

## Why

The panel shows a line where
the proposal belongs.

## What Changes

- **Reading.** The worker reads \`proposal.md\` on its own.
- **Not covered:**
  - Specs
  - Design

## Capabilities

### New Capabilities

- \`sessions\`: the footer that lists the sessions

### Modified Capabilities

- \`change-list\`: a new requirement for the goal
- \`panel-data\`:
  - one
  - two

## Impact

- \`src/worker.ts\`
`

// change-list, "Proposal view"

test("shows a proposal's sections as open rows with their text, in the file's order", async () => {
  await withProposals(async (beat) => {
    const { view, host } = await mountShown(spec, beat)
    assert.deepEqual(rowsUnder(view, 'first'), [
      'Why',
      'The panel shows a line where the proposal belongs.',
      'What Changes 2',
      '• Reading. The worker reads proposal.md on its own.',
      '• Not covered:',
      '• Specs',
      '• Design',
      'Capabilities 3',
      '• sessions New',
      'the footer that lists the sessions',
      '• change-list Modified',
      'a new requirement for the goal',
      '• panel-data Modified',
      '• one',
      '• two',
      'Impact 1',
      '• src/worker.ts',
    ])
    assert.deepEqual(openSections(view, 'first'), ['Why', 'What Changes', 'Capabilities', 'Impact'])
    assert.deepEqual(proposalRequests(host), ['first'])
    // Drawn as the task groups are: the chevron where a group's is, the guide under its middle, and the divider
    // that ends an open group, but the last one's, which the divider that ends the details stands for.
    const inset = startOf(view, 'changes-section-chevron-first:1')
    const [line, rows] = guide(view, 'changes-section', 'first:1') ?? []
    assert.equal(line, inset + 12)
    assert.deepEqual(rows, ['changes-section-text-first:1:1', 'changes-section-end-first:1'])
    assert.equal(
      startOf(view, 'changes-section-text-first:1:1'),
      inset + 24,
      "the text starts where the section's name does"
    )
    assert.equal(view.find({ testId: 'changes-section-end-first:4' }), null)
    await view.press({ testId: 'changes-artifact-first:tasks' })
    assert.equal(startOf(view, 'changes-group-first:1'), inset)
  })
})

test('shows what comes before the sections above them, and a proposal without sections, or a section without text', async () => {
  await withProposals(async (beat) => {
    const { view, worktree } = await mountShown('# Proposal\n\nFirst.\n\nSecond.\n', beat)
    assert.deepEqual(rowsUnder(view, 'first'), ['First.', 'Second.'])
    assert.equal(startOf(view, 'changes-proposal-intro-first:1'), startOf(view, 'changes-artifact-row-first'))
    const show = async (proposal: string) => {
      worktree.proposals.first = proposal
      await view.press({ type: 'IconButton', label: 'Refresh' })
      beat()
      await landed(view)
    }
    // "A section the schema doesn't name", "A heading inside a code block" and "A section with nothing in it".
    await show(
      'Before.\n\n## Impact\n\n```\n## Not a section\n```\n\n## Rollout\n\nLater.\n\n## Impact\n\n<!-- Files -->\n'
    )
    assert.deepEqual(rowsUnder(view, 'first'), [
      'Before.',
      'Impact',
      '<md>```\n## Not a section\n```</md>',
      'Rollout',
      'Later.',
      'Impact',
    ])
    assert.deepEqual(
      [1, 2, 3].map((n) => chevron(view, 'first', n)?.props.disabled ?? false),
      [false, false, true]
    )
  })
})

test('starts the sections at the left edge of the page, sharing the open ones with the list', async () => {
  await withProposals(async (beat) => {
    const { view } = await mountShown(spec, beat)
    await pressSection(view, 'first', 4)
    await openPage(view, 'first')
    assert.deepEqual(openSections(view, 'first', 'change-page'), ['Why', 'What Changes', 'Capabilities'])
    assert.equal(startOf(view, 'change-page-section-chevron-first:1'), 0)
    assert.equal(startOf(view, 'change-page-artifact-row-first'), 0)
    await pressSection(view, 'first', 1, 'change-page')
    await goBack(view)
    assert.deepEqual(openSections(view, 'first'), ['What Changes', 'Capabilities'])
  })
})

// change-list, "Item count of a proposal's section"

test("counts the items of a section's lists, also in a list that Orca draws, and mutes the count", async () => {
  await withProposals(async (beat) => {
    const { view } = await mountShown(
      '## Why\n\nText.\n\n## What Changes\n\n- a\n  - b\n  - c\n- d\n\nThen:\n\n1. e\n2. f\n\n## Impact\n\n| a |\n| - |\n| b |\n',
      beat
    )
    const counts = [1, 2, 3].map((n) => text(view, `changes-section-count-first:${n}`))
    assert.deepEqual(counts, [undefined, '4', undefined])
    assert.ok(isMuted(view, '4'))
  })
})

// change-list, "Capabilities in a proposal" and "Kinds of capability a proposal has none of"

test('shows a row for each capability, its kind in a badge that keeps its width, and what is said of it in normal text', async () => {
  await withProposals(async (beat) => {
    const { view } = await mountShown(spec, beat)
    const badges = view.findAll({ type: 'Badge' }).filter((item) => item.path.includes('/changes-capability-first:3'))
    assert.deepEqual(
      badges.map(({ text: kind, props }) => [kind, props.tone]),
      [
        ['New', 'accent'],
        ['Modified', undefined],
        ['Modified', undefined],
      ]
    )
    const row = nodes(view).find((node) => node.key === 'changes-capability-first:3:1')
    const [indent, , name, badge] = boxes(row?.children)
    // Its bullet stands where those of a list do, and what is said of it starts under its name, nested items further in.
    const bulletStart = startOf(view, 'changes-section-text-first:2:1:1')
    assert.equal(startOf(view, 'changes-capability-first:3:1'), bulletStart)
    assert.equal(startOf(view, 'changes-capability-first:3:1:1'), bulletStart + 16)
    assert.equal(startOf(view, 'changes-capability-first:3:3:1:1'), bulletStart + 15)
    assert.equal(indent?.props?.shrink, false)
    assert.deepEqual([name?.props, badge?.props?.shrink], [{ grow: true, width: 0 }, false])
    assert.equal(boxes(name?.children)[0]?.props?.truncate, true)
    for (const shown of ['sessions', 'the footer that lists the sessions', 'one'])
      assert.equal(isMuted(view, shown), false, shown)
  })
})

test('shows a reason for having no capability as text, and "None." once with neither', async () => {
  await withProposals(async (beat) => {
    const capabilities = (added: string, modified: string) =>
      `## Capabilities\n\n### New Capabilities\n\n${added}\n\n### Modified Capabilities\n\n${modified}\n`
    for (const [added, modified, rows] of [
      ['None.', '- `a`: b', ['Capabilities 1', '• a Modified', 'b']],
      [
        'None.',
        'None. No requirement changes, so `skip_specs`.',
        ['Capabilities', 'None. No requirement changes, so skip_specs.'],
      ],
      ['None.', 'None.', ['Capabilities', 'None.']],
      ['', '<!-- Names -->', ['Capabilities', 'None.']],
    ] as const) {
      const { view } = await mountShown(capabilities(added, modified), beat)
      assert.deepEqual(rowsUnder(view, 'first'), rows)
      if (rows.at(-1) === 'None.') assert.ok(isMuted(view, 'None.'))
    }
  })
})

// change-list, "Opening and closing a proposal's sections" and "Remembered section choices"

test('keeps the sections the person collapsed over an edit, a hidden panel and a restart, for that change alone', async () => {
  await withProposals(async (beat) => {
    const worktree: Worktree = {
      changes: [change('first'), change('second')],
      archive: [],
      proposals: { first: spec, second: spec },
    }
    const { view } = await mountOn(worktree)
    for (const key of ['first', 'second']) await showProposal(view, key, beat)
    assert.equal(chevron(view, 'first', 1)?.props.tooltip, 'Collapse')
    await pressSection(view, 'first', 1)
    assert.deepEqual(
      [chevron(view, 'first', 1)?.label, chevron(view, 'first', 1)?.props.tooltip],
      ['Expand Why', 'Expand']
    )
    assert.deepEqual(openSections(view, 'second'), ['Why', 'What Changes', 'Capabilities', 'Impact'])
    assert.ok(!rowsUnder(view, 'first').includes('The panel shows a line where the proposal belongs.'))

    // "The proposal changes": the new item shows, and "Why" stays collapsed.
    worktree.proposals.first = spec.replace('- **Reading.**', '- One more.\n- **Reading.**')
    worktree.changes = [{ ...change('first'), lastModified: '2027-01-01T00:00:00.000Z' }, change('second')]
    await nextRead(view, beat)
    assert.ok(rowsUnder(view, 'first').includes('• One more.'))
    assert.deepEqual(openSections(view, 'first'), ['What Changes', 'Capabilities', 'Impact'])

    // "A section the person collapsed": hidden and shown again.
    const { plugin, workspace } = view.persisted
    await view.unmount()
    mounted.delete(view)
    const { view: again } = await mountOn(worktree, { plugin, workspace })
    beat()
    await landed(again, () => chevron(again, 'first', 1) !== null)
    assert.deepEqual(openSections(again, 'first'), ['What Changes', 'Capabilities', 'Impact'])
    assert.deepEqual(openSections(again, 'second'), ['Why', 'What Changes', 'Capabilities', 'Impact'])

    // Opened again, it stays open.
    await pressSection(again, 'first', 1)
    assert.ok(openSections(again, 'first').includes('Why'))
    await pressSection(again, 'first', 1)

    // "A change removed and added again".
    const { changes } = worktree
    worktree.changes = [change('second')]
    await nextRead(again, beat)
    worktree.changes = changes
    await nextRead(again, beat)
    await showProposal(again, 'first', beat)
    assert.ok(openSections(again, 'first').includes('Why'))
  })
})

// change-list, "Sections button"
test("collapses every section from the strip's last button, then opens them all, in the list and on the page", async () => {
  await withProposals(async (beat) => {
    const worktree = oneChange(`${spec}\n## Later\n`)
    const { view } = await mountOn(worktree)
    const toggle = (id = 'changes') => {
      const found = view.find({ testId: `${id}-sections-first` })
      return found && [found.props.icon, found.label, found.props.tooltip]
    }
    const press = (id = 'changes') => view.press({ testId: `${id}-sections-first` })
    const collapse = ['collapse', 'Collapse all sections', 'Collapse all']
    const expand = ['expand', 'Expand all sections', 'Expand all']
    const all = ['Why', 'What Changes', 'Capabilities', 'Impact']
    await showDetails(view, 'first')
    assert.deepEqual([toggle(), Boolean(view.find({ testId: 'changes-groups-first' }))], [null, true])
    await view.press({ testId: 'changes-artifact-first:artifacts' })
    assert.equal(toggle(), null, 'not read yet')
    beat()
    await landed(view, () => chevron(view, 'first', 1) !== null)
    assert.equal(view.find({ testId: 'changes-groups-first' }), null, 'the groups button gives way')

    // Every section starts open; the empty "Later", which can't open, doesn't count.
    assert.deepEqual(
      [chevron(view, 'first', 5)?.label, chevron(view, 'first', 5)?.props.disabled],
      ['Expand Later', true]
    )
    assert.deepEqual([openSections(view, 'first'), toggle()], [all, collapse])
    await press()
    assert.deepEqual([openSections(view, 'first'), toggle()], [[], expand])
    assert.deepEqual(
      rowsUnder(view, 'first').map((row) => row.replace(/ \d+$/, '')),
      [...all, 'Later']
    )
    // The page shares the choice, and the button follows the chevrons: with some open, it opens the rest.
    await view.press({ testId: 'changes-open-first' })
    assert.deepEqual([openSections(view, 'first', 'change-page'), toggle('change-page')], [[], expand])
    await pressSection(view, 'first', 2, 'change-page')
    assert.deepEqual(toggle('change-page'), expand)
    await press('change-page')
    assert.deepEqual([openSections(view, 'first', 'change-page'), toggle('change-page')], [all, collapse])
    await view.press({ testId: 'change-page-back' })
    assert.deepEqual([openSections(view, 'first'), toggle()], [all, collapse])
    await pressSection(view, 'first', 1)
    assert.deepEqual(toggle(), expand)

    // "Another artifact".
    await view.press({ testId: 'changes-artifact-choice-first:design' })
    assert.equal(toggle(), null)
  })
})

test('shows no sections button where no section can be opened', async () => {
  const items = Array.from({ length: 2000 }, (_, n) => `- Item ${n + 1}`).join('\n')
  for (const proposal of [
    'Only a text.\n',
    '## Why\n',
    `## Why\n\n${items}\n`,
    { kind: 'too-long' as const },
    undefined,
  ]) {
    await withProposals(async (beat) => {
      const { view } = await mountOn(oneChange(proposal))
      await showProposal(view, 'first', beat)
      assert.ok(rowsUnder(view, 'first').length > 0)
      assert.equal(view.find({ testId: 'changes-sections-first' }), null)
      assert.ok(view.find({ testId: 'changes-open-first' }), "the page's button stays")
    })
  }
})

test('tells sections of the same name apart', async () => {
  await withProposals(async (beat) => {
    const { view } = await mountShown('## Notes\n\none\n\n## Notes\n\ntwo\n', beat)
    await pressSection(view, 'first', 2)
    assert.deepEqual(rowsUnder(view, 'first'), ['Notes', 'one', 'Notes'])
  })
})

// change-list, "Reading a change's proposal"

test('reads a proposal once its view shows, with "Reading the proposal…" until it lands', async () => {
  await withProposals(async (beat) => {
    const later = deferred<string>()
    const { view, host } = await mountOn(oneChange(() => later.promise))
    await showDetails(view, 'first')
    beat(2)
    await landed(view)
    assert.deepEqual(proposalRequests(host), [], 'not while its Tasks view shows')
    await view.press({ testId: 'changes-artifact-first:artifacts' })
    assert.deepEqual(rowsUnder(view, 'first'), ['Reading the proposal…'])
    beat(2)
    await drawn()
    assert.deepEqual(
      [proposalRequests(host), rowsUnder(view, 'first')],
      [['first'], ['Reading the proposal…']],
      'asked once'
    )
    assert.ok(isMuted(view, 'Reading the proposal…'))
    const start = startOf(view, 'changes-view-first')
    later.resolve(spec)
    await landed(view, () => chevron(view, 'first', 1) !== null)
    assert.equal(start, startOf(view, 'changes-section-chevron-first:1') + 24, "where a section's name starts")
  })
})

test('reads a proposal again when its change was modified, drawing nothing for the same text, and not while hidden', async () => {
  await withProposals(async (beat) => {
    const { view, host, draws, worktree } = await mountShown(spec, beat)
    const modify = (at: string) => {
      worktree.changes = worktree.changes.map((item) => ({ ...item, lastModified: `2027-01-01T00:00:${at}.000Z` }))
    }
    // "Nothing new".
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.equal(proposalRequests(host).length, 1)
    // Another file of the change was modified, such as its timing log: read again, and nothing drawn for it. The
    // minute of the last read, which the header shows, is behind this one, so the changes' read draws nothing else.
    modify('01')
    beat(6)
    await landed(view)
    draws()
    beat()
    await landed(view)
    assert.deepEqual([proposalRequests(host).length, draws()], [2, 0])
    // "An edit while it shows".
    const edited = deferred<string>()
    worktree.proposals.first = () => edited.promise
    modify('02')
    beat(6)
    await drawn()
    await view.settled()
    beat()
    await drawn()
    assert.equal(rowsUnder(view, 'first')[1], 'The panel shows a line where the proposal belongs.', 'kept meanwhile')
    edited.resolve(spec.replace('The panel shows a line', 'The panel shows nothing'))
    await landed(view)
    assert.equal(rowsUnder(view, 'first')[1], 'The panel shows nothing where the proposal belongs.')
    // "A hidden view".
    await view.press({ testId: 'changes-artifact-choice-first:design' })
    modify('03')
    await nextRead(view, beat)
    assert.equal(proposalRequests(host).length, 3)
  })
})

test('says why a read failed, or keeps what an earlier read found, and reads again on Refresh', async () => {
  await withProposals(async (beat) => {
    const denied = "EACCES: permission denied, open '/repo/openspec/changes/first/proposal.md'"
    const fails = () => {
      throw hostError('action_failed', denied)
    }
    const { view, host, worktree } = await mountShown(fails, beat)
    assert.deepEqual(rowsUnder(view, 'first'), [`Couldn't read the proposal: ${denied}`])
    assert.ok(isMuted(view, `Couldn't read the proposal: ${denied}`))
    assert.ok(button(view, 'first'), 'a line that says why it can’t show has the button too')
    const refresh = async () => {
      await view.press({ type: 'IconButton', label: 'Refresh' })
      beat()
      await landed(view)
    }
    worktree.proposals.first = spec
    await refresh()
    assert.equal(rowsUnder(view, 'first')[0], 'Why')
    worktree.proposals.first = fails
    await refresh()
    const again = `Couldn't read the proposal again: ${denied}`
    assert.deepEqual([rowsUnder(view, 'first').slice(0, 2), proposalRequests(host).length], [[again, 'Why'], 3])
    assert.ok(isMuted(view, again))
    assert.equal(startOf(view, 'changes-proposal-error-first'), startOf(view, 'changes-section-chevron-first:1') + 24)
  })
})

test('reads a proposal again by itself after a read that failed, once in each reload, drawing nothing for the same reason', async () => {
  await withProposals(async (beat) => {
    const { view, host, worktree, draws } = await mountShown(spec, beat)
    // "Working again": the one read made for an agent's edit fails, as while the worker restarts.
    worktree.proposals.first = () => {
      throw hostError('worker_unavailable', 'the worker is restarting')
    }
    worktree.changes = [{ ...worktree.changes[0], lastModified: '2027-01-01T00:00:00.000Z' } as Change]
    await nextRead(view, beat)
    assert.match(rowsUnder(view, 'first')[0] ?? '', /^Couldn't read the proposal again: /)
    // It goes on failing: asked for on the beat after each reload alone, and nothing is drawn for the same reason.
    const asked = proposalRequests(host).length
    let onTheirBeat = 0
    for (let i = 0; i < 20; i++) {
      const before = proposalRequests(host).length
      const reloads = changeRequests(host).length
      draws()
      beat()
      await landed(view)
      if (proposalRequests(host).length === before) continue
      onTheirBeat += 1
      assert.deepEqual([proposalRequests(host).length, changeRequests(host).length, draws()], [before + 1, reloads, 0])
    }
    assert.ok(onTheirBeat >= 3 && onTheirBeat <= 4, `${onTheirBeat} requests in 20 beats`)
    assert.equal(proposalRequests(host).length, asked + onTheirBeat)
    worktree.proposals.first = '## Edited\n\nText.\n'
    await nextRead(view, beat)
    assert.deepEqual(rowsUnder(view, 'first'), ['Edited', 'Text.'])
    // "Nothing new": with a read that worked, none is made again.
    const settled = proposalRequests(host).length
    await nextRead(view, beat)
    assert.equal(proposalRequests(host).length, settled)
  })
})

// change-list, "A change without a proposal", and panel-data, "Length of a proposal"

test('says that a change has no proposal yet, until one is written, or that it is too long', async () => {
  await withProposals(async (beat) => {
    const worktree = oneChange()
    const states = artifacts({ proposal: 'ready', specs: 'blocked', design: 'blocked', tasks: 'blocked' })
    const empty = { ...change('first', [], states), lastModified: '2027-01-01T00:00:00.000Z' }
    worktree.changes = [empty]
    const { view } = await mountOn(worktree)
    await showProposal(view, 'first', beat)
    assert.deepEqual([rowsUnder(view, 'first'), button(view, 'first')], [['No proposal yet.'], null])
    assert.ok(isMuted(view, 'No proposal yet.'))
    // "Written while it shows", here with a file no newer than another of the change.
    worktree.proposals.first = spec
    worktree.changes = [{ ...change('first'), lastModified: empty.lastModified }]
    await nextRead(view, beat)
    assert.equal(rowsUnder(view, 'first')[0], 'Why')

    // "Removed while it shows": the change's last-modified time is another file's, and stays.
    delete worktree.proposals.first
    worktree.changes = [empty]
    await nextRead(view, beat)
    assert.deepEqual(rowsUnder(view, 'first'), ['No proposal yet.'])

    const { view: long } = await mountShown({ kind: 'too-long' }, beat)
    assert.deepEqual(rowsUnder(long, 'first'), ['The proposal is too long to show here.'])
    assert.equal(button(long, 'first')?.props.disabled ?? false, false)
  })
})

// panel-data, "Reading one change's proposal": "Another worktree focused", and "Answers for another worktree"

test("shows another worktree's own proposal once Orca focuses it, and drops an answer for a worktree not focused", async () => {
  await withProposals(async (beat) => {
    const { view, host, worktree } = await mountShown(spec, beat)
    // The worker answers for "other" before the panel learns of the focus: nothing changes, and it is read again.
    worktree.readFor = 'workspace-other'
    worktree.proposals.first = '## Other\n\nText.\n'
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view)
    assert.equal(rowsUnder(view, 'first')[0], 'Why')
    const asked = proposalRequests(host).length
    beat()
    await landed(view)
    assert.equal(proposalRequests(host).length, asked + 1)
    await view.emit('workspace.changed', focus('workspace-other'))
    await view.settled()
    assert.ok(!rowsUnder(view, 'first').includes('Why'))
    await showProposal(view, 'first', beat)
    assert.deepEqual(rowsUnder(view, 'first'), ['Other', 'Text.'])
  })
})

// change-list, "Opening a proposal's file"

test("ends the Artifacts row with a button that opens the change's proposal, and keeps its place empty elsewhere", async () => {
  await withProposals(async (beat) => {
    const folder = '2026-12-20-add-change-views'
    const worktree = { ...oneChange(spec), archive: [archived(folder)] }
    worktree.proposals[`archive/${folder}`] = spec
    const { view, host } = await mountOn(worktree)
    await showDetails(view, 'first')
    await view.press({ testId: 'changes-artifact-first:artifacts' })
    assert.deepEqual(stripEnd(view, 'changes-artifact-row-first'), [33, false, []], 'its place while it is read')
    beat()
    await landed(view)
    assert.deepEqual(stripEnd(view, 'changes-artifact-row-first'), [
      33,
      false,
      ['Separator', 'changes-open-proposal-first'],
    ])
    const { label, props } = button(view, 'first') ?? {}
    assert.deepEqual([label, props?.tooltip, props?.icon], ['Open proposal.md', 'Open file', 'open-external'])
    const before = rowsUnder(view, 'first')
    await view.press({ testId: 'changes-open-proposal-first' })
    assert.deepEqual([proposalRequests(host, { open: true }), rowsUnder(view, 'first')], [['first'], before])
    // It names the worktree that shows, for the worker to refuse another (see "Another worktree focused meanwhile").
    const requests = host.callsOf('plugin.request') as { name: string; input?: unknown }[]
    assert.deepEqual(requests.find(({ name }) => name === 'openspec.openProposal')?.input, {
      key: 'first',
      workspaceId: 'workspace-main',
    })
    // "Another artifact".
    await view.press({ testId: 'changes-artifact-choice-first:design' })
    assert.deepEqual(stripEnd(view, 'changes-artifact-row-first'), [33, false, []])
    // "An archived change".
    await showTab(view, 'archived')
    await showProposal(view, `archive/${folder}`, beat)
    await view.press({ testId: `changes-open-proposal-archive/${folder}` })
    assert.deepEqual(proposalRequests(host, { open: true }), ['first', `archive/${folder}`])
  })
})

test("shows a sample change's own proposal at once, its button disabled, asking the worker for nothing", async () => {
  await withProposals(async (beat) => {
    const { view, host } = await mountOn(oneChange(), {})
    for (const { name } of sampleChanges) {
      await view.press({ testId: 'tab-active' })
      if (!view.find({ testId: `changes-row-${name}` })) continue
      await showDetails(view, name)
      await view.press({ testId: `changes-artifact-${name}:artifacts` })
      assert.ok(rowsUnder(view, name).length > 4, name)
      assert.equal(button(view, name)?.props.disabled, true)
    }
    await showTab(view, 'archived')
    for (const { name } of sampleArchivedChanges) {
      await showDetails(view, `archive/${name}`)
      await view.press({ testId: `changes-artifact-archive/${name}:artifacts` })
      assert.ok(rowsUnder(view, `archive/${name}`).length > 4, name)
    }
    beat(2)
    await landed(view)
    assert.deepEqual([changeRequests(host), proposalRequests(host)], [[], []])
  })
})

// change-list, "A proposal's file that can't be opened"

test("says under the Artifacts row why a file couldn't be opened, until the next press or until the view is left", async () => {
  await withProposals(async (beat) => {
    const { view, worktree } = await mountShown(spec, beat)
    const reason = 'the change has no proposal.md'
    const line = `Couldn't open the proposal: ${reason}`
    worktree.refuses = reason
    await view.press({ testId: 'changes-open-proposal-first' })
    assert.deepEqual(rowsUnder(view, 'first').slice(0, 2), [line, 'Why'])
    assert.ok(isMuted(view, line))
    beat(2)
    await landed(view)
    assert.equal(rowsUnder(view, 'first')[0], line, 'while the view shows')
    // "Pressed again".
    worktree.refuses = undefined
    await view.press({ testId: 'changes-open-proposal-first' })
    assert.equal(rowsUnder(view, 'first')[0], 'Why')
    // Left for another artifact, then shown again.
    worktree.refuses = reason
    await view.press({ testId: 'changes-open-proposal-first' })
    await view.press({ testId: 'changes-artifact-choice-first:design' })
    beat()
    await landed(view)
    await view.press({ testId: 'changes-artifact-choice-first:proposal' })
    assert.equal(rowsUnder(view, 'first')[0], 'Why')
  })
})

test('shows no failure of a press made in another worktree', async () => {
  await withProposals(async (beat) => {
    const { view, worktree } = await mountShown(spec, beat)
    // Both worktrees have a change "first" on its Proposal view.
    await view.emit('workspace.changed', focus('workspace-other'))
    await showProposal(view, 'first', beat)
    await view.emit('workspace.changed', focus('workspace-main'))
    beat()
    await landed(view)
    /** Presses the button, and gives what fails the press. An act awaited meanwhile would wait for that. */
    const press = async () => {
      const later = deferred<unknown>()
      worktree.opens = () => later.promise
      const pressed = view.press({ testId: 'changes-open-proposal-first' })
      await drawn()
      return async () => {
        later.reject(hostError('action_failed', 'no window'))
        await pressed
        await landed(view)
      }
    }
    const failInMain = await press()
    const focused = view.emit('workspace.changed', focus('workspace-other'))
    await drawn()
    beat()
    await drawn()
    await failInMain()
    await focused
    assert.equal(rowsUnder(view, 'first')[0], 'Why')
    // One made here still shows.
    const failHere = await press()
    await failHere()
    assert.equal(rowsUnder(view, 'first')[0], "Couldn't open the proposal: no window")
  })
})

test('draws a proposal whole whose links would each take a long address, as it is written', async () => {
  await withProposals(async (beat) => {
    // Few enough items to be drawn in parts, were it not for the addresses: 80,000 characters.
    const items = Array.from({ length: 40 }, (_, n) => `- see [item ${n}][x]`).join('\n')
    const written = `## Why\n\n${items}\n\n[x]: https://example.com/${'a'.repeat(1980)}`
    const { view } = await mountShown(written, beat)
    // `withProposals` checks that Orca warned of nothing, as it does for a text over what its Markdown takes.
    assert.deepEqual(rowsUnder(view, 'first'), [`<md>${written}</md>`])
  })
})

// change-list, "A proposal of many parts"

/** How many elements and texts are drawn, as Orca counts them. */
const layoutSize = (view: TestPanel) =>
  nodes(view).reduce(
    (sum, node) => sum + 1 + (node.children ?? []).filter((child) => typeof child === 'string').length,
    0
  )

test("draws a proposal of too many parts whole, as Orca's Markdown", async () => {
  await withProposals(async (beat) => {
    const items = Array.from({ length: 2000 }, (_, n) => `- Item ${n + 1}`).join('\n')
    const { view } = await mountShown(`# Proposal\n\n## Why\n\nText.\n\n## What Changes\n\n${items}\n`, beat)
    assert.deepEqual(rowsUnder(view, 'first'), [`<md>## Why\n\nText.\n\n## What Changes\n\n${items}</md>`])
    assert.equal(startOf(view, 'changes-proposal-whole-first:1'), startOf(view, 'changes-artifact-row-first'))
    await view.press({ testId: 'changes-artifact-first:tasks' })
    assert.ok(view.find({ testId: 'changes-group-first:1' }), 'the panel goes on updating')
  })
})

test('expands only as many changes on their Proposal view as fit, before and after their proposals land', async () => {
  await withProposals(async (beat) => {
    const hundred = Array.from({ length: 100 }, (_, n) => archived(`2026-12-17-change-${String(n).padStart(3, '0')}`))
    const keys = hundred.map(({ name }) => `archive/${name}`)
    // As many parts as a proposal drawn in rows can have.
    const items = Array.from({ length: 46 }, (_, n) => `- **Item ${n}** is \`one\``).join('\n')
    const worktree: Worktree = {
      changes: [],
      archive: hundred,
      proposals: Object.fromEntries(keys.map((key) => [key, `## What Changes\n\n${items}\n`])),
    }
    const memory = {
      scopes: {
        'worktree:workspace-main': {
          changes: Object.fromEntries(keys.map((key) => [key, { details: false, view: 'artifacts' }])),
          tab: 'archived',
        },
      },
      recent: ['worktree:workspace-main'],
    }
    const { view, host } = await mountOn(worktree, { plugin: { dataSource: 'worktree', lastTab: 'archived', memory } })
    await landed(view)
    /** Presses the button that expands the first changes, and gives how many it said it would. */
    const expandFirst = async () => {
      const tooltip = String(view.find({ testId: 'changes-toggle' })?.props.tooltip)
      await view.press({ testId: 'changes-toggle' })
      return Number(/^Expand first (\d+)$/.exec(tooltip)?.[1])
    }
    const unread = await expandFirst()
    assert.ok(unread >= 3, `${unread} fit`)
    beat()
    await landed(view)
    assert.equal(proposalRequests(host).length, unread)
    assert.equal(rowsUnder(view, keys[unread - 1]).length, 47, 'in rows')
    assert.ok(layoutSize(view) <= 4500, `${layoutSize(view)} for ${unread} changes`)
    // And once they are read: as many fit as their proposals leave room for.
    await view.press({ testId: 'changes-toggle' })
    const known = await expandFirst()
    beat()
    await landed(view)
    assert.ok(known >= unread, `${known} fit once ${unread} are read`)
    assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 2500, `${layoutSize(view)} for ${known} changes`)
  })
})
