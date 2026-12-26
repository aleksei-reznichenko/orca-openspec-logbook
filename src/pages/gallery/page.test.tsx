import type {
  TestElement,
  TestPanel,
  TestQuery,
  TreeSnapshot,
} from 'orca/testing'
import { assert, test } from 'orca/testing'
import { mountPanel, openGallery } from '../../testing'
import { galleryNames, iconNames } from './page'

/** Every match of `query` inside the gallery sample `name`; the two chevron trees share labels. */
function allIn(view: TestPanel, name: string, query: TestQuery): TestElement[] {
  return view
    .findAll(query)
    .filter((element) => element.path.includes(`/gallery-${name}/`))
}

/** The one match of `query` inside the gallery sample `name`, or null. */
function oneIn(
  view: TestPanel,
  name: string,
  query: TestQuery
): TestElement | null {
  const found = allIn(view, name, query)
  assert.ok(
    found.length <= 1,
    `${JSON.stringify(query)} matches ${found.length} elements in ${name}`
  )
  return found[0] ?? null
}

/** Presses the one match of `query` inside the gallery sample `name`. */
async function pressIn(
  view: TestPanel,
  name: string,
  query: TestQuery
): Promise<void> {
  const target = oneIn(view, name, query)
  assert.ok(target, `${JSON.stringify(query)} is in ${name}`)
  await view.press(target)
}

/** Mounts the panel and shows the component gallery, from its switch on the About page. */
async function mountGallery(): Promise<TestPanel> {
  const view = await mountPanel()
  await openGallery(view)
  return view
}

/** The drawn nodes under the one keyed `key` (itself included) that pass `match`. Unlike find and
 *  findAll, the drawn tree also holds layout boxes. */
function nodesUnder({
  node,
  key,
  match,
  inside = false,
}: {
  node: TreeSnapshot | string | null
  key: string
  match: (node: TreeSnapshot) => boolean
  inside?: boolean
}): TreeSnapshot[] {
  if (node === null || typeof node === 'string') return []
  const within = inside || node.key === key
  return [
    ...(within && match(node) ? [node] : []),
    ...(node.children ?? []).flatMap((child) =>
      nodesUnder({ node: child, key, match, inside: within })
    ),
  ]
}

test('shows every catalog component under its name, without warnings', async () => {
  const view = await mountGallery()
  assert.equal(galleryNames.length, 39)
  for (const name of galleryNames) {
    assert.ok(view.find({ testId: `gallery-${name}` }), `${name} is shown`)
  }
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('opens folders and selects files in the hand-built tree', async () => {
  const view = await mountGallery()
  const tree = () =>
    view.find({ testId: 'gallery-Tree, hand-built at 12px' })?.text ?? ''
  assert.equal(
    tree(),
    'Tree, hand-built at 12px openspec changes add-view-switcher 0/8 add-openspec-panel 16/16 specs',
    'openspec and changes start open'
  )
  await view.press({ type: 'Button', text: 'specs' })
  assert.equal(
    tree(),
    'Tree, hand-built at 12px openspec changes add-view-switcher 0/8 add-openspec-panel 16/16 specs sidebar-panel',
    'specs opens'
  )
  await view.press({ type: 'Button', text: 'changes' })
  assert.equal(
    tree(),
    'Tree, hand-built at 12px openspec changes specs sidebar-panel',
    'changes closes'
  )
  await view.press({ type: 'Button', text: 'sidebar-panel' })
  assert.equal(
    view.find({ type: 'Button', text: 'sidebar-panel' })?.props.variant,
    'solid',
    'a pressed file is filled'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('opens and closes folders from chevrons or names, and opens files by name, in the chevron-and-link tree', async () => {
  const view = await mountGallery()
  const title = 'Tree, chevron and link at 12px'
  const tree = () => view.find({ testId: `gallery-${title}` })?.text ?? ''
  assert.equal(
    tree(),
    `${title} openspec changes ○ add-view-switcher 0/8 ● add-openspec-panel 16/16 specs`,
    'openspec and changes start open'
  )
  await pressIn(view, title, { type: 'IconButton', label: 'Expand specs' })
  assert.equal(
    tree(),
    `${title} openspec changes ○ add-view-switcher 0/8 ● add-openspec-panel 16/16 specs ○ sidebar-panel`,
    'the chevron opens specs'
  )
  await view.press({ type: 'Link', text: 'changes' })
  assert.equal(
    tree(),
    `${title} openspec changes specs ○ sidebar-panel`,
    'the name closes changes'
  )
  await view.press({ type: 'Link', text: 'sidebar-panel' })
  assert.equal(
    tree(),
    `${title} openspec changes specs ○ sidebar-panel Opened: sidebar-panel`,
    'a file name opens the file'
  )
  assert.equal(
    oneIn(view, title, { type: 'IconButton', label: 'Expand sidebar-panel' }),
    null,
    'files have no chevron'
  )
  // Visible files now: sidebar-panel (no count) only, since changes is closed. Open it again to
  // see one file that is done and one that is not.
  await pressIn(view, title, { type: 'IconButton', label: 'Expand changes' })
  const circles = allIn(view, title, { type: 'Text', text: '○' })
  assert.equal(
    circles.length,
    2,
    'add-view-switcher 0/8 and sidebar-panel (no count) show a circle'
  )
  assert.ok(
    circles.every((circle) => circle.props.muted === true),
    'the circles are muted'
  )
  assert.equal(
    oneIn(view, title, { type: 'IconButton', label: 'File' }),
    null,
    'files have no icon button'
  )
  const dots = allIn(view, title, { type: 'Text', text: '●' })
  assert.equal(dots.length, 1, 'only the done file shows a filled dot')
  assert.equal(
    dots[0]?.props.tone,
    'success',
    'add-openspec-panel 16/16 shows a green dot'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows and hides a file's details from the expander after its count", async () => {
  const view = await mountGallery()
  const title = 'Tree, chevron and link at 12px'
  const tree = () => view.find({ testId: `gallery-${title}` })?.text ?? ''
  const closed = `${title} openspec changes ○ add-view-switcher 0/8 ● add-openspec-panel 16/16 specs`
  assert.equal(tree(), closed, 'details start closed')
  assert.equal(
    oneIn(view, title, {
      type: 'IconButton',
      label: 'Show details for add-view-switcher',
    })?.props.icon,
    'expand'
  )
  await pressIn(view, title, {
    type: 'IconButton',
    label: 'Show details for add-view-switcher',
  })
  assert.equal(
    tree(),
    `${title} openspec changes ○ add-view-switcher 0/8 Details will show up here. ● add-openspec-panel 16/16 specs`,
    'the placeholder opens under add-view-switcher only'
  )
  assert.equal(
    oneIn(view, title, {
      type: 'IconButton',
      label: 'Hide details for add-view-switcher',
    })?.props.icon,
    'collapse'
  )
  await pressIn(view, title, {
    type: 'IconButton',
    label: 'Hide details for add-view-switcher',
  })
  assert.equal(tree(), closed, 'details close again')
  assert.equal(
    oneIn(view, title, {
      type: 'IconButton',
      label: 'Show details for changes',
    }),
    null,
    'folders have no details expander'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('opens folders and selects files from their rows, and shows details, in the list-row tree', async () => {
  const view = await mountGallery()
  const title = 'Tree, chevron and list row'
  const tree = () => view.find({ testId: `gallery-${title}` })?.text ?? ''
  const rows = [
    'openspec',
    'changes',
    'add-view-switcher',
    'add-openspec-panel',
    'specs',
  ]
  /** The row's own icon: a folder's chevron. */
  const icon = (key: string) =>
    view.find({ testId: `list-item-${key}` })?.props.icon
  /** The marks drawn inside the row of `key` as text: a file's circle or dot. */
  const mark = (key: string) =>
    allIn(view, title, { type: 'Text', text: /^[○●]$/ }).filter((text) =>
      text.path.includes(`/list-item-${key}/`)
    )
  const start = `${title} openspec changes ○ add-view-switcher 0/8 ● add-openspec-panel 16/16 specs`
  assert.equal(tree(), start, 'openspec and changes start open')
  // Every row has one mark inside it: Orca's chevron icon on folders (down when open), and on files
  // a green dot when done or a muted circle.
  assert.deepEqual(rows.map(icon), [
    'expand',
    'expand',
    undefined,
    undefined,
    'next',
  ])
  assert.deepEqual(
    rows.map((key) => mark(key).map((text) => text.text)),
    [[], [], ['○'], ['●'], []]
  )
  assert.equal(mark('add-openspec-panel')[0]?.props.tone, 'success')
  assert.equal(mark('add-view-switcher')[0]?.props.muted, true)
  assert.deepEqual(
    ['add-view-switcher', 'add-openspec-panel'].map(
      (key) => mark(key)[0]?.props.size
    ),
    ['sm', 'sm'],
    'circles are 14px like the names'
  )
  // Names are 14px and counts stay 12px.
  assert.equal(
    oneIn(view, title, { type: 'Text', text: 'add-view-switcher' })?.props.size,
    'sm'
  )
  assert.equal(
    oneIn(view, title, { type: 'Text', text: 'changes' })?.props.size,
    'sm'
  )
  assert.equal(
    oneIn(view, title, { type: 'Text', text: '0/8' })?.props.size,
    'xs'
  )
  // Each row's content is 20px tall, so its text centres on the chevron Orca sets 2px down.
  assert.equal(
    nodesUnder({
      node: view.tree(),
      key: `gallery-${title}`,
      match: (node) => node.props?.height === 20,
    }).length,
    rows.length
  )
  // The only buttons outside the rows are the files' details expanders.
  assert.deepEqual(
    allIn(view, title, { type: 'IconButton' }).map((button) => button.key),
    ['list-details-add-view-switcher', 'list-details-add-openspec-panel']
  )

  await view.press({ testId: 'list-item-specs' })
  assert.equal(tree(), `${start} ○ sidebar-panel`, 'the row opens specs')
  assert.equal(icon('specs'), 'expand', 'its chevron turns down')
  await view.press({ testId: 'list-item-changes' })
  assert.equal(
    tree(),
    `${title} openspec changes specs ○ sidebar-panel`,
    'the row closes changes'
  )
  assert.equal(icon('changes'), 'next', 'its chevron turns right')

  await view.press({ testId: 'list-item-sidebar-panel' })
  assert.equal(
    view.find({ testId: 'list-item-sidebar-panel' })?.props.current,
    true,
    'a pressed file is selected'
  )
  assert.notEqual(
    view.find({ testId: 'list-item-specs' })?.props.current,
    true,
    'a folder is never selected'
  )
  await view.press({ testId: 'list-item-changes' })
  await view.press({ testId: 'list-item-add-view-switcher' })
  assert.equal(
    view.find({ testId: 'list-item-add-view-switcher' })?.props.current,
    true,
    'selecting another file moves the fill'
  )
  assert.notEqual(
    view.find({ testId: 'list-item-sidebar-panel' })?.props.current,
    true
  )

  assert.equal(
    view.find({ testId: 'list-details-add-view-switcher' })?.props.icon,
    'expand'
  )
  await view.press({ testId: 'list-details-add-view-switcher' })
  assert.match(
    tree(),
    /add-view-switcher 0\/8 Details will show up here\. ● add-openspec-panel/,
    'details open under the file'
  )
  assert.equal(
    view.find({ testId: 'list-details-add-view-switcher' })?.props.icon,
    'collapse'
  )
  await view.press({ testId: 'list-details-add-view-switcher' })
  assert.ok(
    !tree().includes('Details will show up here'),
    'details close again'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows every icon in an icon button, with its name', async () => {
  const view = await mountGallery()
  const title = 'Icons, each in an IconButton'
  const buttons = allIn(view, title, { type: 'IconButton' })
  assert.equal(iconNames.length, 55)
  assert.deepEqual(
    buttons.map((button) => button.props.icon),
    [...iconNames],
    'one button per icon, in order'
  )
  assert.deepEqual(
    buttons.map((button) => button.label),
    [...iconNames],
    'each labelled with its name'
  )
  assert.deepEqual(
    allIn(view, title, { type: 'Text' }).map((text) => text.text),
    [title, ...iconNames],
    'each name is written beside its icon'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('selects rows and opens their details in the list-row table', async () => {
  const view = await mountGallery()
  const keys = [
    'add-view-switcher',
    'add-openspec-panel',
    'add-data-worker',
    'show-change-time',
    'update-readme',
  ]
  const rows = () =>
    view
      .findAll({ type: 'ListItem' })
      .filter((row) => row.key?.startsWith('list-table-'))
  const selection = () => rows().map((row) => row.props.current === true)
  const icons = () => rows().map((row) => row.props.icon)
  const table = () => view.find({ testId: 'list-table-table' })?.text ?? ''
  assert.ok(
    view
      .find({ testId: 'list-table-table' })
      ?.path.includes('/gallery-Table, list rows at 12px/'),
    'in its gallery sample'
  )
  assert.equal(
    view.find({ testId: 'list-table-head' }),
    null,
    'it has no header row'
  )
  assert.ok(
    table().startsWith('add-view-switcher 0/0 ○'),
    'so it starts with its first row'
  )
  assert.deepEqual(
    rows().map((row) => row.key),
    keys.map((key) => `list-table-${key}`)
  )
  assert.deepEqual(
    rows().map((row) => row.text),
    [
      'add-view-switcher 0/0 ○',
      'add-openspec-panel 16/16 ●',
      'add-data-worker 4/11 ○',
      'show-change-time 7/11 ○',
      'update-readme 0/2 ○',
    ],
    'each row: its name and count, then its mark, with no time'
  )
  // Names and marks are 12px, like the counts.
  assert.deepEqual(
    view
      .findAll({ type: 'Text' })
      .filter(
        (text) =>
          text.path.includes('list-table-add-openspec-panel')
          && ['add-openspec-panel', '16/16', '●'].includes(text.text)
      )
      .map((text) => [text.text, text.props.size]),
    [
      ['add-openspec-panel', 'xs'],
      ['16/16', 'xs'],
      ['●', 'xs'],
    ]
  )
  // Each row starts with Orca's list-row icon: a chevron, pointing right while its details are
  // closed. The table has no buttons.
  assert.deepEqual(icons(), ['next', 'next', 'next', 'next', 'next'])
  assert.deepEqual(
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/list-table-table/')),
    []
  )
  // Orca sets a row's icon 2px down, centred 10px down; 20px of content centres the text there too.
  assert.equal(
    nodesUnder({
      node: view.tree(),
      key: 'list-table-table',
      match: (node) => node.props?.height === 20,
    }).length,
    5,
    "each row's text is centred on its chevron"
  )

  // A press selects the row and opens its details under it.
  await view.press({ testId: 'list-table-add-openspec-panel' })
  assert.deepEqual(
    selection(),
    [false, true, false, false, false],
    'a pressed row is selected'
  )
  assert.deepEqual(
    icons(),
    ['next', 'expand', 'next', 'next', 'next'],
    'its chevron points down'
  )
  assert.match(
    table(),
    /add-openspec-panel 16\/16 ● Details will show up here\. add-data-worker/,
    'the details open under that row'
  )
  // An empty 32px spacer (the row's 8px padding, its 16px icon, an 8px gap) lines the details up
  // with the name.
  const spacers = nodesUnder({
    node: view.tree(),
    key: 'list-table-table',
    match: (node) => node.props?.width === 32 && !node.children?.length,
  })
  assert.equal(spacers.length, 1, 'lined up with the name')

  // Each row's details open on their own; a press on an open row closes them and keeps it selected.
  await view.press({ testId: 'list-table-add-view-switcher' })
  assert.deepEqual(selection(), [true, false, false, false, false])
  assert.deepEqual(
    icons(),
    ['expand', 'expand', 'next', 'next', 'next'],
    'the first row opens too'
  )
  assert.equal(table().split('Details will show up here.').length - 1, 2)
  await view.press({ testId: 'list-table-add-view-switcher' })
  assert.deepEqual(
    selection(),
    [true, false, false, false, false],
    'a second press keeps the row selected'
  )
  assert.deepEqual(
    icons(),
    ['next', 'expand', 'next', 'next', 'next'],
    'and closes its details'
  )
  await view.press({ testId: 'list-table-add-openspec-panel' })
  assert.deepEqual(selection(), [false, true, false, false, false])
  assert.deepEqual(icons(), ['next', 'next', 'next', 'next', 'next'])
  assert.ok(!table().includes('Details will show up here'))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("sorts the Changes view's rows in Orca's Table", async () => {
  const view = await mountGallery()
  const table = () => {
    const found = oneIn(view, "Table, Orca's own", { type: 'Table' })
    assert.ok(found, "Orca's Table is shown")
    return found
  }
  assert.deepEqual(
    view.rowsOf(table()),
    [
      'add-view-switcher',
      'add-openspec-panel',
      'add-data-worker',
      'show-change-time',
      'update-readme',
    ],
    'newest first'
  )
  await view.sort(table(), 'name')
  assert.deepEqual(
    view.rowsOf(table()),
    [
      'add-data-worker',
      'add-openspec-panel',
      'add-view-switcher',
      'show-change-time',
      'update-readme',
    ],
    'a header click sorts by name'
  )
  assert.equal(
    view.find({ testId: 'gallery-Table, built from list rows' }),
    null,
    'the list-row table is in the Changes view, not here'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})
