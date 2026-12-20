// The layouts the pages show in (src/app/layouts.tsx), in the mounted panel: the tabs under the title row,
// and the header on a change's page.

import type { TreeSnapshot } from 'orca/testing'
import { assert, mount, test } from 'orca/testing'
import { sampleArchivedChanges } from '../entities/change'
import * as panel from '../panel'
import {
  boxes,
  change,
  done,
  emptyState,
  goBack,
  group,
  listed,
  look,
  mountWith,
  nodes,
  openPage,
  reload,
  sampleTodo,
  showTab,
  sixArchived,
  stripEnd,
  tabs,
  tabsOn,
  task,
  text,
  worker,
} from '../testing'

test('shows the active changes, the archived ones or the specs, one at a time, from the tabs under the title', async () => {
  const readme = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([worker(), readme], sixArchived().slice(0, 2))
  const active = ['add-data-worker', 'update-readme']
  assert.deepEqual([listed(view), tabs(view)], [active, tabsOn('active')], 'the active ones until a press')
  await showTab(view, 'archived')
  assert.deepEqual([listed(view), tabs(view)], [['archive/2026-12-17-f', 'archive/2026-12-16-d'], tabsOn('archived')])
  // Nothing reads the specs yet: a placeholder says so, without a button to another tab.
  await showTab(view, 'specs')
  assert.deepEqual([listed(view), tabs(view)], [[], tabsOn('specs')])
  assert.deepEqual(emptyState(view), ['file-text', 'Nothing to show yet', 'Specs will show up here.', undefined])
  await showTab(view, 'active')
  assert.deepEqual([listed(view), emptyState(view), tabs(view)], [active, null, tabsOn('active')])
  await done(view)
})

test('names the Active tab after its state, which a press on the tab while it shows steps from "Todo" to "Done", "Active" and "Todo" again', async () => {
  const tidyUp = change('tidy-up', [group('1. Work', task('1.1', true))])
  const view = await mountWith([worker(), tidyUp, change('add-view-switcher')], sixArchived().slice(0, 1))
  const toDo = ['add-data-worker']
  // "Todo" while any change has tasks left: those alone, neither the done one nor the one without tasks.
  assert.deepEqual([tabs(view), listed(view)], [tabsOn('active'), toDo])
  for (const [name, shown] of [
    ['Done', ['tidy-up']],
    ['Active', ['add-data-worker', 'tidy-up', 'add-view-switcher']],
    ['Todo', toDo],
  ] as const) {
    await showTab(view, 'active')
    assert.deepEqual([tabs(view), listed(view)], [tabsOn('active', name), shown], name)
  }
  // From another tab, a press only shows the Active tab, in the state it was left in.
  await showTab(view, 'active')
  await showTab(view, 'archived')
  assert.deepEqual(tabs(view), tabsOn('archived', 'Done'))
  await showTab(view, 'active')
  assert.deepEqual([tabs(view), listed(view)], [tabsOn('active', 'Done'), ['tidy-up']])
  await done(view)
})

test("draws the tabs as it draws a change's artifacts, right under the title row", async () => {
  // With a timing log, so the change's Spent is enabled, as the panel's own tabs are.
  const view = await mountWith([{ ...worker(), busyMs: 60_000 }])
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  assert.deepEqual(
    boxes(nodes(view)[0]?.children).map((child) => child.key),
    ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body']
  )
  /**
   * A tab's look, but for its largest width, its share of the row, which depends on how many tabs there are,
   * and whether it shrinks, which depends on whether its name is the longest (see below).
   */
  const tabLook = (tab: TreeSnapshot) => {
    const { maxWidth, shrink, ...props } = tab.props ?? {}
    return look({ ...tab, props })
  }
  /**
   * A strip of tabs: its layout and that of what it holds, its indent, its row and its buttons' box but
   * for its width, which depends on how many buttons there are, then that width, then each tab's look.
   */
  const strip = (key: string) => {
    const [indent, row, end] = boxes(node(key)?.children)
    const { width, ...endLayout } = end?.props ?? {}
    return {
      layout: [node(key)?.props, indent?.props, row?.props, endLayout],
      endWidth: width,
      tabs: boxes(row?.children).map(tabLook),
    }
  }
  const own = strip('tabs')
  // The longest name, Archived, is shortened first, until the others take more than a third of the row.
  assert.deepEqual(
    boxes(boxes(node('tabs')?.children)[1]?.children).map((tab) => [tab.props?.shrink, tab.props?.maxWidth]),
    [
      [false, '33%'],
      [undefined, undefined],
      [false, '33%'],
    ]
  )
  await openPage(view, 'add-data-worker')
  // Its strip: Tasks, the current one, as Active is the tab that shows, then Spent and Artifacts.
  const artifacts = strip('change-page-artifacts-add-data-worker')
  assert.deepEqual([own.tabs.length, artifacts.tabs.length], [3, 3])
  assert.deepEqual(own.layout, artifacts.layout, 'in the same row, with the same gaps and room for buttons')
  assert.deepEqual([own.endWidth, artifacts.endWidth], [33, 33], "one button's room in each: the groups' on the page")
  assert.deepEqual(own.tabs, artifacts.tabs, 'the first filled, and the names of the others muted')
  assert.notDeepEqual(own.tabs[0], own.tabs[1])
  // Between the last tab and the buttons, a vertical divider as tall as the tabs, 4px from each.
  // Orca's vertical Separator needs its row to have a height.
  const end = boxes(node('change-page-artifacts-add-data-worker')?.children)[2]
  assert.deepEqual(
    [end?.props?.direction, end?.props?.justify, end?.props?.gap, end?.props?.height],
    ['row', 'end', 'xs', 24]
  )
  assert.deepEqual(
    boxes(end?.children).map((child) => [child.type, child.props?.orientation]),
    [
      ['Separator', 'vertical'],
      ['IconButton', undefined],
    ]
  )
  await done(view)
})

test('gives each tab a scrolling body of its own, so that a press opens another one at its top', async () => {
  const view = await mountWith([worker()], sixArchived())
  /** What scrolls, as [its key, whether it fills the height left]. Orca keeps a box's scroll position by its key. */
  const scrolling = () =>
    nodes(view)
      .filter((node) => node.props?.scroll === 'y')
      .map((node) => [node.key, node.props?.grow])
  // The Active tab shows first: a press on it would step it to its next state.
  assert.deepEqual(scrolling(), [['active-body', true]])
  for (const tab of ['archived', 'specs', 'active'] as const) {
    await showTab(view, tab)
    assert.deepEqual(scrolling(), [[`${tab}-body`, true]])
  }
  await done(view)
})

test('ends the tabs with the changes button while the tab lists changes, active or archived, and keeps its room otherwise', async () => {
  const view = await mountWith([worker()], sixArchived())
  const button = ['Separator', 'changes-toggle']
  // The divider goes with it, but not their 33px, so that a press on a tab doesn't move the tabs.
  for (const [tab, shown] of [
    ['archived', button],
    ['specs', []],
    ['active', button],
  ] as const) {
    await showTab(view, tab)
    assert.deepEqual(stripEnd(view, 'tabs'), [33, false, shown], tab)
  }
  // Each tab goes by its own list.
  await reload(view, [], sixArchived())
  assert.deepEqual([stripEnd(view, 'tabs'), listed(view)], [[33, false, []], []])
  await showTab(view, 'archived')
  assert.deepEqual(stripEnd(view, 'tabs'), [33, false, button])
  await reload(view, [worker()])
  assert.deepEqual([stripEnd(view, 'tabs'), listed(view)], [[33, false, []], []])
  await done(view)
})

test("shows the tabs neither on a change's page nor under the component gallery", async () => {
  const view = await mountWith([worker()], sixArchived())
  await showTab(view, 'archived')
  await openPage(view, 'archive/2026-12-17-f')
  assert.deepEqual(tabs(view), [], "not on a change's page")
  await goBack(view)
  assert.deepEqual(tabs(view), tabsOn('archived'), 'and back as they were left')
  await view.press({ testId: 'gallery-switch' })
  assert.deepEqual(tabs(view), [], 'nor under the component gallery')
  await done(view)
})

test('opens on the tab the person left showing, and on the active changes until the first press', async () => {
  const view = await mount(panel)
  const samples = sampleTodo
  const archivedSamples = sampleArchivedChanges.map((item) => `archive/${item.name}`)
  assert.deepEqual([listed(view), tabs(view)], [samples, tabsOn('active')], '"First show"')
  await showTab(view, 'archived')
  // The archived sample changes alone, each by its name without its date, and nothing read for them.
  assert.deepEqual([listed(view), view.host.callsOf('plugin.request')], [archivedSamples, []])
  assert.deepEqual(
    archivedSamples.map((key) => text(view, `changes-row-${key}`)),
    ['pin-header-and-scroll-body 5', 'show-archive-dates 3', 'try-html-panel 2/3', 'note-panel-limits']
  )
  let kept = view.persisted.plugin
  assert.equal(kept.shownTab, 'archived', 'the choice is kept')
  await done(view)

  // "After a restart": the next run of the panel opens on it, until the person chooses another.
  const next = [
    ['specs', 'archived', archivedSamples],
    ['active', 'specs', []],
    ['archived', 'active', samples],
  ] as const
  for (const [tab, opensOn, changes] of next) {
    const again = await mount(panel, { persisted: { plugin: kept } })
    assert.deepEqual([tabs(again), listed(again)], [tabsOn(opensOn), changes])
    await showTab(again, tab)
    kept = again.persisted.plugin
    assert.equal(kept.shownTab, tab)
    await done(again)
  }
})

// The header on a change's page.

test('reads "OpenSpec · Changes" in the header on a change\'s page, "· Changes" muted, thin and spaced', async () => {
  const view = await mountWith([worker(3)])
  // The title's texts, as [text, size, weight, muted].
  const title = () =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/header/title/'))
      .map((item) => [item.text, item.props.size, item.props.weight, item.props.muted ?? false])
  const headerButtons = () =>
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/header-buttons/'))
      .map((button) => button.label)
  // The list of the sample changes reads "OpenSpec · Sample".
  const sample = [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Sample', 'xs', undefined, true],
  ]
  assert.deepEqual(title(), sample, 'the list: "OpenSpec · Sample"')

  await openPage(view, 'add-data-worker')
  // "·" and "Changes" are texts of their own, muted and in the regular weight, 4px apart.
  assert.deepEqual(title(), [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Changes', 'xs', undefined, true],
  ])
  assert.equal(view.find({ testId: 'title' })?.props.gap, 'sm')
  assert.equal(view.find({ testId: 'title' })?.text, 'OpenSpec · Changes')
  assert.deepEqual(
    headerButtons(),
    ['Show component gallery', "Show this worktree's changes", 'Refresh'],
    'the buttons stay as they are'
  )

  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(title(), sample, 'and "OpenSpec · Sample" again')
  await done(view)
})
