import type { TestPanel } from 'orca/testing'
import { assert, hostError, test } from 'orca/testing'
import { sampleArchivedChanges, sampleChanges } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { Beat, DocumentsWorktree, Found } from '../../testing'
import {
  archived,
  artifacts,
  boxes,
  change,
  changeRequests,
  deferred,
  documentRequests,
  drawn,
  focus,
  goBack,
  group,
  hideDocuments,
  isMuted,
  landed,
  mountDocuments,
  nextRead,
  nodes,
  onPages,
  openPage,
  pressArtifact,
  pressEntry,
  showAll,
  showDocument,
  showTab,
  startOf,
  stripEnd,
  task,
  text,
  withDocuments,
  words,
} from '../../testing'

/** A worktree with one change, "first", whose design is `design`. */
const oneChange = (design?: Found): DocumentsWorktree => ({
  changes: [change('first', [group('1. Work', task('1.1', false))])],
  archive: [],
  proposals: {},
  designs: design === undefined ? {} : { first: design },
})

/** Shows the Design view of the change keyed `key` on its page, opened first, and lets its design land. */
const showDesign = (view: TestPanel, key: string, beat: Beat) =>
  showDocument(view, { key, document: 'design', beat })

/** Mounts a worktree whose one change has the design `design`, and shows it. */
async function mountShown(design: Found, beat: Beat) {
  const worktree = oneChange(design)
  const panel = await mountDocuments(worktree)
  await showDesign(panel.view, 'first', beat)
  return { ...panel, worktree }
}

/** The key of what `part` of the change "first", or of another, is: a section's by `<n>`, a decision's by `<n>:<i>`. */
const idOf = (part: string, at: string, key = 'first') =>
  `change-page-${part}-${key}:${at}`
/** The chevron of the section `at`, such as `3`, or of the decision, such as `3:1`. */
const chevronId = (at: string, key?: string) =>
  idOf(
    at.includes(':') ? 'decision-chevron' : 'design-section-chevron',
    at,
    key
  )
const chevron = (view: TestPanel, at: string) =>
  view.find({ testId: chevronId(at) })
const pressRow = (view: TestPanel, at: string, key?: string) =>
  view.press({ testId: chevronId(at, key) })
const button = (view: TestPanel, key = 'first') =>
  view.find({ testId: `change-page-open-design-${key}` })

/** Every row under the Artifacts row of the change keyed `key`, in order, in words: its sections, decisions and text. */
const rowsUnder = (view: TestPanel, key = 'first') => {
  const row = new RegExp(
    `^change-page-(design-section|design-text|decision|decision-text|view|design-intro|design-whole|design-open-error|design-error)-${key}(:|$)`
  )
  return nodes(view)
    .filter((node) => row.test(node.key ?? ''))
    .map(words)
}

/** The names of the rows of the change "first", sections and decisions, that are open. */
const openRows = (view: TestPanel, key = 'first') =>
  view
    .findAll({ type: 'IconButton' })
    .filter(
      (item) =>
        item.path.includes(`-section-chevron-${key}:`)
        || item.path.includes(`-decision-chevron-${key}:`)
    )
    .flatMap(({ label }) =>
      label?.startsWith('Collapse ') ? [label.slice('Collapse '.length)] : []
    )

const spec = `# Design

## Context

One file shows, where
two are written.

## Goals / Non-Goals

- One set of parts.
- No new button.

## Decisions

Two hold.

### \`missingPage\` says when the warning shows

First, it is quiet.

#### Rejected

- *Alternative:* a line at once.
- *Alternative:* none.

### One request for both

The panel names the file.

### Later

## Risks / Trade-offs

- [Slow] → Fine.
`

const sections = [
  'Context',
  'Goals / Non-Goals',
  'Decisions',
  'Risks / Trade-offs',
]
const decisions = [
  'missingPage says when the warning shows',
  'One request for both',
]

// change-page, "Design view", "Decisions in a design" and "Opening and closing a design's rows"

test("shows a design's sections as open rows with their text, and its decisions as closed ones, in the file's order", async () => {
  await withDocuments(async (beat) => {
    const { view, host } = await mountShown(spec, beat)
    assert.deepEqual(rowsUnder(view), [
      'Context',
      'One file shows, where two are written.',
      'Goals / Non-Goals 2',
      '• One set of parts.',
      '• No new button.',
      'Decisions 3',
      'Two hold.',
      'missingPage says when the warning shows',
      'One request for both',
      'Later',
      'Risks / Trade-offs 1',
      '• [Slow] → Fine.',
    ])
    assert.deepEqual(openRows(view), sections)
    // "A heading without text"
    assert.deepEqual(
      [
        chevron(view, '3:3')?.label,
        chevron(view, '3:3')?.props.disabled,
        chevron(view, '3:3')?.props.icon,
      ],
      ['Expand Later', true, 'next']
    )
    // A decision opens on its own, a heading in it a bold line, and closes again.
    await pressRow(view, '3:1')
    assert.deepEqual(rowsUnder(view).slice(6, 14), [
      'Two hold.',
      'missingPage says when the warning shows',
      'First, it is quiet.',
      'Rejected',
      '• Alternative: a line at once.',
      '• Alternative: none.',
      'One request for both',
      'Later',
    ])
    const rejected = view
      .findAll({ type: 'Text' })
      .find((item) => item.text === 'Rejected')
    assert.equal(rejected?.props.weight, 'semibold')
    assert.deepEqual(openRows(view), [
      ...sections.slice(0, 3),
      decisions[0],
      sections[3],
    ])
    assert.deepEqual(
      [chevron(view, '3:1')?.label, chevron(view, '3:1')?.props.tooltip],
      ['Collapse missingPage says when the warning shows', 'Collapse']
    )
    await pressRow(view, '3:1')
    assert.deepEqual(openRows(view), sections)
    await pressRow(view, '1')
    assert.deepEqual(openRows(view), sections.slice(1))
    assert.deepEqual(
      [documentRequests(host, { document: 'design' }), documentRequests(host)],
      [['first'], []]
    )
  })
})

test('shows a design without sections, or without decisions, and a heading of another section as it is', async () => {
  await withDocuments(async (beat) => {
    const { view, worktree } = await mountShown(
      '# Design\n\nFirst.\n\nSecond.\n',
      beat
    )
    assert.deepEqual(rowsUnder(view), ['First.', 'Second.'])
    const show = async (design: string) => {
      worktree.designs.first = design
      await view.press({ type: 'IconButton', label: 'Refresh' })
      beat()
      await landed(view)
    }
    // "Decisions without headings"
    await show('## Decisions\n\n- One.\n- Two.\n')
    assert.deepEqual(
      [rowsUnder(view), openRows(view)],
      [['Decisions 2', '• One.', '• Two.'], ['Decisions']]
    )
    // "A heading in another section" and "A section the schema's template doesn't have"
    await show(
      "Before.\n\n## Context\n\n### Today's code\n\nIt works.\n\n## Migration Plan\n\nNone.\n"
    )
    assert.deepEqual(rowsUnder(view), [
      'Before.',
      'Context',
      "Today's code",
      'It works.',
      'Migration Plan',
      'None.',
    ])
    assert.deepEqual(openRows(view), ['Context', 'Migration Plan'])
  })
})

// change-page, "A decision's title"

test("shows a decision's whole title, on lines of its own, one step in from its section's", async () => {
  await withDocuments(async (beat) => {
    const title =
      "The dashboard is under the tabs on the lists, and above them on a change's page"
    const { view } = await mountShown(
      `## Decisions\n\n### ${title}\n\nText.\n\n### B\n\nMore.\n`,
      beat
    )
    await pressRow(view, '1:1')
    const row = nodes(view).find((node) => node.key === idOf('decision', '1:1'))
    // Its parts stand at the top, so the chevron is level with the first line, and the text wraps in the room left.
    assert.equal(row?.props?.align, 'start')
    const column = boxes(row?.children).find(
      (node) => node.key === idOf('decision-title', '1:1')
    )
    assert.deepEqual(column?.props, {
      grow: true,
      width: 0,
      gap: 'none',
      paddingY: 'xs',
    })
    const shown = view
      .findAll({ type: 'Text' })
      .find((item) => item.text === title)
    assert.deepEqual(
      [shown?.props.truncate ?? false, shown?.props.weight],
      [false, 'medium']
    )
    // The chevron starts under the section's title, and the text under the decision's.
    const section = startOf(view, chevronId('1'))
    const decision = startOf(view, chevronId('1:1'))
    assert.equal(
      decision,
      section + 24 - 10,
      "under the section's title, by eye"
    )
    assert.equal(
      startOf(view, `${idOf('decision-text', '1:1')}:1`),
      decision + 24,
      "under the decision's title"
    )
    // Its text ends with a divider before the next decision, and the last one's with the section's.
    await pressRow(view, '1:2')
    const keys = nodes(view).map((node) => node.key)
    assert.deepEqual(
      ['1:1', '1:2'].map((at) => keys.includes(idOf('decision-end', at))),
      [true, false]
    )
    assert.ok(keys.includes(idOf('design-section-end', '1')))
  })
})

test('takes a title of any length and form', async () => {
  await withDocuments(async (beat) => {
    const { view } = await mountShown(
      `## Decisions\n\n### ${'word '.repeat(400)}\n\nText.\n\n### See [it](https://example.com)\n\nText.\n\n###\n\nText.\n`,
      beat
    )
    const [, first, second] = rowsUnder(view)
    assert.equal(first?.length, 1001)
    assert.equal(second, 'See [it](https://example.com)')
    assert.ok((chevron(view, '1:1')?.label ?? '').length < 250)
    await pressRow(view, '1:1')
    assert.equal(rowsUnder(view)[2], 'Text.')
  })
})

// change-page, "Item count of a design's section"

test("ends the Decisions row with the number of its decisions, and the others with their lists' items, muted", async () => {
  await withDocuments(async (beat) => {
    const seven = Array.from(
      { length: 7 },
      (_, n) =>
        `### Decision ${n}\n\n- *Alternative:* a.\n- *Alternative:* b.\n`
    )
    const risks = '- [a] → b\n'.repeat(4)
    const { view } = await mountShown(
      `## Context\n\nText.\n\n## Decisions\n\n${seven.join('\n')}\n## Risks / Trade-offs\n\n${risks}`,
      beat
    )
    const counts = ['1', '2', '3'].map((n) =>
      text(view, idOf('design-section-count', n))
    )
    assert.deepEqual(counts, [undefined, '7', '4'])
    assert.ok(isMuted(view, '7'))
  })
})

// change-page, "Design button", "Design button's next step" and "Design button's tooltip and name"

const toggleId = 'change-page-design-rows-first'
/** The button's icon, name and tooltip, or null while the strip has none. */
const toggle = (view: TestPanel) => {
  const found = view.find({ testId: toggleId })
  return found && [found.props.icon, found.label, found.props.tooltip]
}
const outline = ['expand', 'Expand the sections alone', 'Expand sections']
const expand = ['expand', 'Expand all sections and decisions', 'Expand all']
const collapse = ['collapse', 'Collapse all sections', 'Collapse all']

test("steps the design's rows from the strip's last button: everything open, everything closed, the sections alone", async () => {
  await withDocuments(async (beat) => {
    const { view } = await mountDocuments(oneChange(spec))
    await openPage(view, 'first')
    await pressEntry(view, 'first', 'artifacts')
    await pressArtifact(view, 'first', 'design')
    assert.equal(toggle(view), null, 'not read yet')
    beat()
    await landed(view)
    assert.deepEqual(stripEnd(view, 'change-page-artifacts-first').at(-1), [
      'Separator',
      toggleId,
    ])
    const press = () => view.press({ testId: toggleId })
    // "Stepping through the rows". "Later", which can't open, doesn't count.
    const everything = [...sections.slice(0, 3), ...decisions, sections[3]]
    assert.deepEqual([openRows(view), toggle(view)], [sections, expand])
    await press()
    assert.deepEqual([openRows(view), toggle(view)], [everything, collapse])
    await press()
    assert.deepEqual([openRows(view), toggle(view)], [[], outline])
    await press()
    assert.deepEqual([openRows(view), toggle(view)], [sections, expand])

    // "One decision left"
    await pressRow(view, '3:2')
    assert.deepEqual(toggle(view), expand)
    await press()
    assert.deepEqual([openRows(view), toggle(view)], [everything, collapse])
    // "One section collapsed"
    await pressRow(view, '1')
    assert.deepEqual(toggle(view), outline)
    await press()
    assert.deepEqual(openRows(view), sections)

    // Everything closed keeps the decisions closed once a section is opened by hand.
    await press()
    await press()
    await pressRow(view, '3')
    assert.deepEqual([openRows(view), toggle(view)], [['Decisions'], outline])

    // Another artifact has its own button, or none.
    await pressArtifact(view, 'first', 'specs')
    assert.equal(toggle(view), null)
  })
})

test('steps a design without decisions between all of its sections and none, and shows no button with nothing to open', async () => {
  await withDocuments(async (beat) => {
    const { view } = await mountShown(
      '## Context\n\nText.\n\n## Decisions\n\n- One.\n',
      beat
    )
    const press = () => view.press({ testId: toggleId })
    assert.deepEqual(toggle(view), collapse)
    await press()
    assert.deepEqual(
      [openRows(view), toggle(view)],
      [[], ['expand', 'Expand all sections', 'Expand all']]
    )
    await press()
    assert.deepEqual(
      [openRows(view), toggle(view)],
      [['Context', 'Decisions'], collapse]
    )
  })
  const items = Array.from({ length: 2000 }, (_, n) => `- Item ${n + 1}`).join(
    '\n'
  )
  for (const design of [
    'Only a text.\n',
    '## Context\n',
    `## Decisions\n\n${items}\n`,
    { kind: 'too-long' as const },
    undefined,
  ]) {
    await withDocuments(async (beat) => {
      const { view } = await mountDocuments(oneChange(design))
      await showDesign(view, 'first', beat)
      assert.ok(rowsUnder(view).length > 0)
      assert.equal(toggle(view), null)
    })
  }
})

// change-page, "Remembered design choices" and "Opening and closing a design's rows": "The design changes"

test('keeps the rows the person opened or closed over an edit, a hidden panel and a restart, for that change alone', async () => {
  await withDocuments(async (beat) => {
    const worktree: DocumentsWorktree = {
      changes: [change('first'), change('second')],
      archive: [],
      proposals: { first: '## Context\n\nText.\n' },
      designs: { first: spec, second: spec },
    }
    const { view } = await mountDocuments(worktree)
    await showDesign(view, 'first', beat)
    await pressRow(view, '3:2')
    await pressRow(view, '1')
    const chosen = [
      'Goals / Non-Goals',
      'Decisions',
      'One request for both',
      'Risks / Trade-offs',
    ]
    assert.deepEqual(openRows(view), chosen)
    await showDesign(view, 'second', beat)
    assert.deepEqual(openRows(view, 'second'), sections)

    // "The design changes": one more decision, closed, and the others as they were.
    worktree.designs.first = spec.replace(
      '### Later\n',
      '### Later\n\n### One more\n\nText.\n'
    )
    worktree.changes = [
      { ...change('first'), lastModified: '2027-01-01T00:00:00.000Z' },
      change('second'),
    ]
    await nextRead(view, beat)
    await showDesign(view, 'first', beat)
    await landed(view)
    assert.ok(rowsUnder(view).includes('One more'))
    assert.deepEqual(openRows(view), chosen)

    // "A section of the same name": the proposal's "Context" is another one, and open.
    await pressArtifact(view, 'first', 'proposal')
    beat()
    await landed(view)
    assert.deepEqual(openRows(view), ['Context'])

    // "Hidden and shown again"
    await pressArtifact(view, 'first', 'design')
    const { view: again } = await mountDocuments(
      worktree,
      await hideDocuments(view)
    )
    beat()
    await landed(again, () => chevron(again, '1') !== null)
    assert.deepEqual(openRows(again), chosen)

    // "A change removed and added again", its page closed, as an open one keeps its change's choices.
    await goBack(again)
    const { changes } = worktree
    worktree.changes = [change('second')]
    await nextRead(again, beat)
    worktree.changes = changes
    await nextRead(again, beat)
    await showDesign(again, 'first', beat)
    assert.deepEqual(openRows(again), sections)
  })
})

test('tells rows of the same name apart', async () => {
  await withDocuments(async (beat) => {
    const { view } = await mountShown(
      '## Decisions\n\n### A\n\none\n\n### A\n\ntwo\n\n## Decisions\n\n### A\n\nthree\n',
      beat
    )
    await pressRow(view, '1:2')
    assert.deepEqual(rowsUnder(view), [
      'Decisions 2',
      'A',
      'A',
      'two',
      'Decisions 1',
      'A',
    ])
  })
})

// change-page, "Reading a change's design"

test('reads a design once its view shows, and again when its change was modified, drawing nothing for the same text', async () => {
  await withDocuments(async (beat) => {
    const later = deferred<string>()
    const worktree = oneChange(() => later.promise)
    worktree.proposals.first = '## Why\n\nText.\n'
    const { view, host, draws } = await mountDocuments(worktree)
    const asked = () => documentRequests(host, { document: 'design' }).length
    // "The proposal alone": its view shows, and the design's never did.
    await showDocument(view, { key: 'first', document: 'proposal', beat })
    const modify = (at: string) => {
      worktree.changes = worktree.changes.map((item) => ({
        ...item,
        lastModified: `2027-01-01T00:00:${at}.000Z`,
      }))
    }
    modify('01')
    await nextRead(view, beat)
    assert.deepEqual([documentRequests(host).length, asked()], [2, 0])

    // "Showing the view"
    await pressArtifact(view, 'first', 'design')
    assert.deepEqual(rowsUnder(view), ['Reading the design…'])
    beat(2)
    await drawn()
    assert.deepEqual(
      [asked(), rowsUnder(view)],
      [1, ['Reading the design…']],
      'asked once'
    )
    assert.ok(isMuted(view, 'Reading the design…'))
    const start = startOf(view, 'change-page-view-first')
    later.resolve(spec)
    await landed(view, () => chevron(view, '1') !== null)
    assert.equal(
      start,
      startOf(view, chevronId('1')) + 24,
      "where a section's name starts"
    )
    await pressRow(view, '3:2')

    // Another file of the change was modified, such as its timing log.
    worktree.designs.first = spec
    modify('02')
    beat(6)
    await landed(view)
    draws()
    beat()
    await landed(view)
    assert.deepEqual([asked(), draws()], [2, 0])

    // "An edit while it shows", with that decision open.
    const edited = deferred<string>()
    worktree.designs.first = () => edited.promise
    modify('03')
    beat(6)
    await drawn()
    await view.settled()
    beat()
    await drawn()
    assert.ok(
      rowsUnder(view).includes('The panel names the file.'),
      'kept meanwhile'
    )
    edited.resolve(
      spec.replace('The panel names the file.', 'The worker does.')
    )
    await landed(view)
    assert.ok(rowsUnder(view).includes('The worker does.'))
    // The proposal was read for its own view alone.
    assert.equal(documentRequests(host).length, 2)
  })
})

// change-page, "A design that can't be read"

test('says why a read of a design failed, over what an earlier one found, and reads it again by itself', async () => {
  await withDocuments(async (beat) => {
    const denied =
      "EACCES: permission denied, open '/repo/openspec/changes/first/design.md'"
    const fails = () => {
      throw hostError('action_failed', denied)
    }
    const { view, worktree } = await mountShown(fails, beat)
    assert.deepEqual(rowsUnder(view), [`Couldn't read the design: ${denied}`])
    assert.ok(isMuted(view, `Couldn't read the design: ${denied}`))
    assert.ok(button(view), 'the file can be opened')
    // "Working again", without a press: once more after each reload.
    worktree.designs.first = spec
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.equal(rowsUnder(view)[0], 'Context')
    worktree.designs.first = fails
    worktree.changes = [
      {
        ...worktree.changes[0],
        lastModified: '2027-01-01T00:00:00.000Z',
      } as Change,
    ]
    await nextRead(view, beat)
    const again = `Couldn't read the design again: ${denied}`
    assert.deepEqual(rowsUnder(view).slice(0, 2), [again, 'Context'])
    assert.ok(isMuted(view, again))
    worktree.designs.first = spec
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.equal(rowsUnder(view)[0], 'Context')
  })
})

// change-page, "A change without a design", and panel-data, "Length of a design"

test('says that a change has no design yet, until one is written, or that it is too long', async () => {
  await withDocuments(async (beat) => {
    const worktree = oneChange()
    const states = artifacts({
      proposal: 'done',
      specs: 'ready',
      design: 'ready',
      tasks: 'blocked',
    })
    const empty = {
      ...change('first', [], states),
      lastModified: '2027-01-01T00:00:00.000Z',
    }
    worktree.changes = [empty]
    const { view } = await mountDocuments(worktree)
    await showDesign(view, 'first', beat)
    assert.deepEqual(
      [rowsUnder(view), button(view)],
      [['No design yet.'], null]
    )
    assert.ok(isMuted(view, 'No design yet.'))
    // "Written while it shows", here with a file no newer than another of the change.
    worktree.designs.first = spec
    worktree.changes = [
      { ...change('first'), lastModified: empty.lastModified },
    ]
    await nextRead(view, beat)
    assert.equal(rowsUnder(view)[0], 'Context')

    const { view: long } = await mountShown({ kind: 'too-long' }, beat)
    assert.deepEqual(rowsUnder(long), ['The design is too long to show here.'])
    assert.equal(button(long)?.props.disabled ?? false, false)
  })
})

// panel-data, "Reading one change's design": "Another worktree focused"

test("shows another worktree's own design once Orca focuses it", async () => {
  await withDocuments(async (beat) => {
    const { view, worktree } = await mountShown(spec, beat)
    worktree.readFor = 'workspace-other'
    worktree.designs.first = '## Other\n\nText.\n'
    await view.emit('workspace.changed', focus('workspace-other'))
    await view.settled()
    assert.ok(!rowsUnder(view).includes('Context'))
    await showDesign(view, 'first', beat)
    assert.deepEqual(rowsUnder(view), ['Other', 'Text.'])
  })
})

// change-page, "Opening a design's file"

test("ends the Artifacts row with a button that opens the change's design, in the place of the proposal's", async () => {
  await withDocuments(async (beat) => {
    const folder = '2026-12-20-add-change-views'
    const worktree = { ...oneChange(spec), archive: [archived(folder)] }
    worktree.proposals.first = '## Why\n\nText.\n'
    worktree.designs[`archive/${folder}`] = spec
    const { view, host } = await mountDocuments(worktree)
    // "From Proposal to Design"
    await showDocument(view, { key: 'first', document: 'proposal', beat })
    const row = 'change-page-artifact-row-first'
    assert.deepEqual(stripEnd(view, row), [
      33,
      false,
      ['Separator', 'change-page-open-proposal-first'],
    ])
    await pressArtifact(view, 'first', 'design')
    assert.deepEqual(
      stripEnd(view, row),
      [33, false, []],
      'its place while it is read'
    )
    beat()
    await landed(view)
    assert.deepEqual(stripEnd(view, row), [
      33,
      false,
      ['Separator', 'change-page-open-design-first'],
    ])
    const { label, props } = button(view) ?? {}
    assert.deepEqual(
      [label, props?.tooltip, props?.icon],
      ['Open design.md', 'Open file', 'open-external']
    )
    const before = rowsUnder(view)
    const opened = () =>
      documentRequests(host, { document: 'design', open: true })
    await view.press({ testId: 'change-page-open-design-first' })
    assert.deepEqual(
      [opened(), documentRequests(host, { open: true }), rowsUnder(view)],
      [['first'], [], before]
    )
    // It names the worktree that shows, for the worker to refuse another (see "Another worktree focused meanwhile").
    const requests = host.callsOf('plugin.request') as {
      name: string
      input?: unknown
    }[]
    assert.deepEqual(
      requests.find(({ name }) => name === 'openspec.openDocument')?.input,
      {
        key: 'first',
        document: 'design',
        workspaceId: 'workspace-main',
      }
    )
    // An archived change
    await goBack(view)
    await showTab(view, 'archived')
    await showDesign(view, `archive/${folder}`, beat)
    await view.press({ testId: `change-page-open-design-archive/${folder}` })
    assert.deepEqual(opened(), ['first', `archive/${folder}`])
  })
})

// change-page, "A design's file that can't be opened"

test("says under the Artifacts row why a design couldn't be opened, until the next press or until the view is left", async () => {
  await withDocuments(async (beat) => {
    const { view, worktree } = await mountShown(spec, beat)
    const reason = 'the change has no design.md'
    const line = `Couldn't open the design: ${reason}`
    worktree.refuses = reason
    const press = () => view.press({ testId: 'change-page-open-design-first' })
    await press()
    assert.deepEqual(rowsUnder(view).slice(0, 2), [line, 'Context'])
    assert.ok(isMuted(view, line))
    worktree.refuses = undefined
    await press()
    assert.equal(rowsUnder(view)[0], 'Context')
    // "Leaving the view": the Proposal view shows no such line, and neither does this one later.
    worktree.refuses = reason
    await press()
    await pressArtifact(view, 'first', 'proposal')
    assert.equal(
      view
        .findAll({ type: 'Text' })
        .filter((item) => item.text?.startsWith("Couldn't open")).length,
      0
    )
    beat()
    await landed(view)
    await pressArtifact(view, 'first', 'design')
    assert.equal(rowsUnder(view)[0], 'Context')
  })
})

// panel-data, "Sample changes' designs"

test("shows a sample change's own design at once, its button disabled, asking the worker for nothing", async () => {
  await withDocuments(async (beat) => {
    const { view, host } = await mountDocuments(oneChange(), {})
    let withDesign = 0
    const look = async (key: string, { artifacts: all }: Change) => {
      const status = all.find(({ id }) => id === 'design')?.status
      await pressEntry(view, key, 'artifacts')
      await pressArtifact(view, key, 'design')
      if (status !== 'done')
        return assert.deepEqual(
          [rowsUnder(view, key), button(view, key)],
          [['No design yet.'], null]
        )
      withDesign += 1
      assert.ok(rowsUnder(view, key).length > 4, key)
      assert.equal(button(view, key)?.props.disabled, true)
    }
    await showAll(view)
    const active = new Map(sampleChanges.map((item) => [item.name, item]))
    await onPages(view, [...active.keys()], (key) =>
      look(key, active.get(key) as Change)
    )
    await showTab(view, 'archived')
    const past = new Map(
      sampleArchivedChanges.map((item) => [`archive/${item.name}`, item])
    )
    await onPages(view, [...past.keys()], (key) =>
      look(key, past.get(key) as Change)
    )
    assert.equal(withDesign, 7)
    beat(2)
    await landed(view)
    assert.deepEqual(
      [changeRequests(host), documentRequests(host, { document: 'design' })],
      [[], []]
    )
  })
})
