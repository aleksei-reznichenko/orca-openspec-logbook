// The Archived tab's page (src/pages/archived/page.tsx), mounted in the panel. What it has alike with the
// Active page is tested with that one, in src/pages/active/page.test.tsx.

import { assert, test } from 'orca/testing'
import {
  change,
  done,
  emptyState,
  listed,
  mountWith,
  noArchived,
  pressEmptySwitch,
  reload,
  showTab,
  sixArchived,
  tabs,
  tabsOn,
} from '../../testing'

test('shows an empty state without archived changes, whose button goes back to the active ones', async () => {
  const active = [change('add-view-switcher'), change('update-readme')]
  const view = await mountWith(active, [])
  assert.equal(emptyState(view), null, 'not while the active ones show')
  await showTab(view, 'archived')
  // Neither active change has tasks, so the Active tab lists them all (see `activeView`).
  assert.deepEqual(
    [emptyState(view), tabs(view)],
    [noArchived, tabsOn('archived', 'Active')]
  )
  assert.deepEqual(
    [view.find({ testId: 'changes-list' }), listed(view)],
    [null, []],
    'without the active ones'
  )
  await reload(view, active, sixArchived())
  assert.equal(emptyState(view), null, 'gone once there is one')
  await reload(view, active, [])
  await pressEmptySwitch(view)
  assert.deepEqual(
    [listed(view), emptyState(view), tabs(view)],
    [['add-view-switcher', 'update-readme'], null, tabsOn('active', 'Active')]
  )
  await done(view)
})
