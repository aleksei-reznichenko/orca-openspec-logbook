import { read, set } from 'orca'
import { assert, test } from 'orca/testing'
import {
  changeView,
  focusedWorktree,
  forgetGone,
  movePage,
  panelMemory,
  rememberChange,
  rememberedScopes,
  rememberTab,
  shownMemory,
  shownPage,
  shownScope,
  showPage,
} from './memory'
import { dataSource } from './source'

/** Starts from nothing remembered, the sample changes showing and no worktree known. */
function reset(): void {
  set(panelMemory, { scopes: {}, recent: [] })
  set(dataSource, 'sample')
  set(focusedWorktree, undefined)
}

test('names the scope of the changes that show: the sample ones, or the focused worktree by its id or branch', () => {
  reset()
  assert.equal(read(shownScope), 'sample')
  set(focusedWorktree, { id: 'wt-1', branch: 'main' })
  assert.equal(
    read(shownScope),
    'sample',
    "the worktree doesn't matter while the sample changes show"
  )
  set(dataSource, 'worktree')
  assert.equal(read(shownScope), 'worktree:wt-1')
  set(focusedWorktree, { branch: 'main' })
  assert.equal(read(shownScope), 'worktree-branch:main', 'no id: its branch')
  set(focusedWorktree, null)
  assert.equal(read(shownScope), '', 'no worktree focused')
  set(focusedWorktree, undefined)
  assert.equal(read(shownScope), '', 'no context yet')
})

test("remembers a change's choices under the scope that shows, and forgets a change left with none", () => {
  reset()
  rememberChange('add-data-worker', (memory) => ({ ...memory, details: false }))
  rememberChange('archive/2026-12-17-tidy-up', (memory) => ({
    ...memory,
    groups: { '1. Work\n0': true },
  }))
  rememberChange('add-data-worker', (memory) => ({ ...memory, view: 'design' }))
  assert.deepEqual(read(shownMemory), {
    changes: {
      'add-data-worker': { details: false, view: 'design' },
      'archive/2026-12-17-tidy-up': { groups: { '1. Work\n0': true } },
    },
  })
  rememberChange('archive/2026-12-17-tidy-up', (memory) => ({
    ...memory,
    details: undefined,
    tasks: [],
    view: '',
  }))
  assert.deepEqual(
    read(shownMemory).changes['archive/2026-12-17-tidy-up'],
    { groups: { '1. Work\n0': true } },
    'no field undefined or empty'
  )
  rememberChange('add-data-worker', (memory) => ({
    ...memory,
    details: undefined,
    view: undefined,
  }))
  assert.deepEqual(
    Object.keys(read(shownMemory).changes),
    ['archive/2026-12-17-tidy-up'],
    'no choice left: gone'
  )

  // Another scope holds its own choices, and the sample changes' stay as they were.
  set(dataSource, 'worktree')
  set(focusedWorktree, { id: 'wt-1', branch: 'main' })
  assert.deepEqual(read(shownMemory), { changes: {} })
  rememberChange('add-data-worker', () => ({ tasks: ['2:1'] }))
  assert.deepEqual(read(shownMemory).changes, {
    'add-data-worker': { tasks: ['2:1'] },
  })
  assert.deepEqual(read(panelMemory).recent, ['worktree:wt-1', 'sample'])
  set(dataSource, 'sample')
  assert.deepEqual(Object.keys(read(shownMemory).changes), [
    'archive/2026-12-17-tidy-up',
  ])
})

test("forgets a change's view with its other choices once a read no longer finds it", () => {
  reset()
  rememberChange('add-data-worker', () => ({ view: 'design' }))
  rememberChange('update-readme', () => ({ view: 'time' }))
  rememberChange('archive/2026-12-17-tidy-up', () => ({ view: 'specs' }))
  forgetGone({ found: ['update-readme'], archived: false })
  assert.deepEqual(read(shownMemory).changes, {
    'update-readme': { view: 'time' },
    'archive/2026-12-17-tidy-up': { view: 'specs' },
  })
})

test("forgets a change's chosen artifact with its other choices once a read no longer finds it", () => {
  reset()
  rememberChange('add-data-worker', () => ({
    view: 'artifacts',
    artifact: 'design',
  }))
  rememberChange('update-readme', () => ({ view: 'tasks', artifact: 'specs' }))
  assert.deepEqual(
    read(shownMemory).changes['update-readme'],
    { view: 'tasks', artifact: 'specs' },
    'the artifact is kept while another view shows'
  )
  rememberChange('update-readme', (memory) => ({
    ...memory,
    view: undefined,
    artifact: '',
  }))
  assert.equal(
    read(shownMemory).changes['update-readme'],
    undefined,
    'no artifact left, nor any other choice: gone'
  )
  forgetGone({ found: [], archived: false })
  assert.deepEqual(read(shownMemory).changes, {})
})

test("reads a change's view and artifact as the two-level strip shows them, views saved before it included", () => {
  assert.deepEqual(
    changeView({}),
    { view: undefined, artifact: undefined },
    'nothing chosen'
  )
  assert.deepEqual(changeView({ view: 'tasks', artifact: 'specs' }), {
    view: 'tasks',
    artifact: 'specs',
  })
  assert.deepEqual(changeView({ view: 'artifacts', artifact: 'design' }), {
    view: 'artifacts',
    artifact: 'design',
  })
  assert.deepEqual(changeView({ view: 'spent' }), {
    view: 'spent',
    artifact: undefined,
  })
  assert.deepEqual(
    changeView({ view: 'time' }),
    { view: 'spent', artifact: undefined },
    'the Time view, before'
  )
  assert.deepEqual(
    changeView({ view: 'design' }),
    { view: 'artifacts', artifact: 'design' },
    'an artifact, before'
  )
  assert.deepEqual(
    changeView({ view: 'proposal', artifact: 'specs' }),
    { view: 'artifacts', artifact: 'specs' },
    'an artifact stored already wins'
  )
})

test('drops writes while no scope is known', () => {
  reset()
  set(dataSource, 'worktree')
  rememberChange('add-data-worker', () => ({ details: true, view: 'design' }))
  assert.deepEqual(read(panelMemory), { scopes: {}, recent: [] })
})

test(`remembers the ${rememberedScopes} scopes written last, and forgets the one written before them`, () => {
  reset()
  set(dataSource, 'worktree')
  const ids = Array.from({ length: rememberedScopes + 1 }, (_, n) => `wt-${n}`)
  for (const id of ids) {
    set(focusedWorktree, { id, branch: 'main' })
    rememberChange('add-data-worker', () => ({ details: true }))
  }
  const { scopes, recent } = read(panelMemory)
  assert.equal(recent.length, rememberedScopes)
  assert.deepEqual(
    recent[0],
    `worktree:wt-${rememberedScopes}`,
    'the last written first'
  )
  assert.ok(!('worktree:wt-0' in scopes), 'the first forgotten')
  assert.deepEqual(Object.keys(scopes).sort(), [...recent].sort())
  // Writing an older scope again moves it to the front, and keeps it.
  set(focusedWorktree, { id: 'wt-1', branch: 'main' })
  rememberChange('add-data-worker', () => ({ view: 'tasks' }))
  assert.equal(read(panelMemory).recent[0], 'worktree:wt-1')
  assert.equal(read(panelMemory).recent.length, rememberedScopes)
})

test("remembers which branches of a change's Spent footer are open, with its other choices", () => {
  reset()
  rememberChange('add-data-worker', () => ({
    footer: { models: true, wall: false },
  }))
  rememberChange('update-readme', () => ({ footer: {} }))
  assert.deepEqual(
    read(shownMemory).changes,
    { 'add-data-worker': { footer: { models: true, wall: false } } },
    'none: gone'
  )
  forgetGone({ found: [], archived: false })
  assert.deepEqual(read(shownMemory).changes, {})
})

test("remembers a change's phase choices with its other choices, and forgets them with it", () => {
  reset()
  rememberChange('add-data-worker', () => ({
    phases: { explore: true, apply: false },
  }))
  rememberChange('update-readme', () => ({ phases: {} }))
  assert.deepEqual(
    read(shownMemory).changes,
    { 'add-data-worker': { phases: { explore: true, apply: false } } },
    'none: gone'
  )
  forgetGone({ found: [], archived: false })
  assert.deepEqual(read(shownMemory).changes, {})
})

test("remembers a change's section choices with its other choices, and forgets them with it", () => {
  reset()
  rememberChange('add-data-worker', () => ({
    sections: { 'Impact\n0': false, 'Impact\n1': true },
  }))
  rememberChange('update-readme', () => ({ sections: {} }))
  assert.deepEqual(
    read(shownMemory).changes,
    {
      'add-data-worker': {
        sections: { 'Impact\n0': false, 'Impact\n1': true },
      },
    },
    'none: gone'
  )
  forgetGone({ found: [], archived: false })
  assert.deepEqual(read(shownMemory).changes, {})
})

test("remembers a change's design choices apart from its proposal's, and forgets them with it", () => {
  reset()
  const design = { 'Impact\n0': true, 'Decisions\n0\nOne request\n0': true }
  rememberChange('add-data-worker', () => ({
    sections: { 'Impact\n0': false },
  }))
  rememberChange('add-data-worker', (memory) => ({ ...memory, design }))
  rememberChange('update-readme', () => ({ design: {} }))
  assert.deepEqual(
    read(shownMemory).changes,
    { 'add-data-worker': { sections: { 'Impact\n0': false }, design } },
    'none: gone'
  )
  forgetGone({ found: [], archived: false })
  assert.deepEqual(read(shownMemory).changes, {})
})

test("moves the page left open to its change's new key, with every choice about it", () => {
  reset()
  const [from, to] = ['tidy-up', 'archive/2026-12-24-tidy-up']
  const choices = {
    details: true,
    groups: { '1. Work\n0': true },
    tasks: ['1:1'],
    view: 'artifacts',
    artifact: 'design',
    phases: { apply: false },
    footer: { models: true },
    sections: { 'Why\n0': false },
    design: { 'Decisions\n0': false },
  }
  rememberChange(from, () => choices)
  rememberChange('update-readme', () => ({ view: 'spent' }))
  rememberTab('active')
  showPage(from)
  movePage(from, to)
  assert.equal(read(shownPage), to)
  assert.deepEqual(read(shownMemory), {
    changes: { 'update-readme': { view: 'spent' }, [to]: choices },
    tab: 'active',
    page: to,
  })
  // And back.
  movePage(to, from)
  assert.deepEqual(
    [read(shownPage), read(shownMemory).changes[from]],
    [from, choices]
  )
  assert.equal(read(shownMemory).changes[to], undefined)
})

test("keeps the choices already made about a page's new key only where the page brings none", () => {
  reset()
  const [from, to] = ['tidy-up', 'archive/2026-12-24-tidy-up']
  rememberChange(to, () => ({ details: true }))
  showPage(from)
  movePage(from, to)
  assert.deepEqual(read(shownMemory).changes, { [to]: { details: true } })
  rememberChange(from, () => ({ view: 'spent' }))
  showPage(from)
  movePage(from, to)
  assert.deepEqual(read(shownMemory).changes, { [to]: { view: 'spent' } })
})

test('moves a page opened before any worktree was known, which has no choices yet', () => {
  reset()
  set(dataSource, 'worktree')
  showPage('tidy-up')
  movePage('tidy-up', 'archive/2026-12-24-tidy-up')
  assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
  assert.deepEqual(read(panelMemory), { scopes: {}, recent: [] })
  showPage('')
})
