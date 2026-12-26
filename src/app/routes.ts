import type { OrcaNode } from 'orca'
import { derived, read } from 'orca'
import { readChangeKey } from '../entities/change'
import { aboutPage } from '../pages/about'
import { activePage } from '../pages/active'
import { activeChangePage } from '../pages/active-change'
import { archivedPage } from '../pages/archived'
import { archivedChangePage } from '../pages/archived-change'
import { galleryPage } from '../pages/gallery'
import { specsPage } from '../pages/specs'
import { changeListState } from '../widgets/changes'
import { bareLayout, changeLayout, tabsLayout } from './layouts'
import type { Tab } from './navigation'
import {
  activeView,
  back,
  open,
  openChange,
  showAbout,
  showAllActive,
  showGallery,
  shownTab,
  showTab,
} from './navigation'

/**
 * What the pane shows: a tab's page, the page of a change, active or archived, by its key (see
 * `changeKey`), the component gallery or the About page.
 */
export type Route =
  | { page: Tab }
  | { page: 'active-change' | 'archived-change'; key: string }
  | { page: 'gallery' | 'about' }

/**
 * The route, from what the person chose: the gallery or the About page while either shows, over everything
 * else; otherwise the page of the change open, an archived one's when its key says so (see `readChangeKey`);
 * otherwise the tab shown.
 */
export const route = derived((): Route => {
  if (read(showGallery)) return { page: 'gallery' }
  if (read(showAbout)) return { page: 'about' }
  const key = read(openChange)
  if (key === '') return { page: read(shownTab) }
  if (readChangeKey(key).archived) return { page: 'archived-change', key }
  return { page: 'active-change', key }
})

/**
 * What the list and the change pages remember of the changes, one state for all four, so a change's
 * page shows its groups and tasks as the list left them, and the list shows them as the page did.
 */
const changesList = changeListState()

/** Each page, drawn in its layout (see layouts.tsx) for its route, with what it is given. */
export const routeTable: {
  [P in Route['page']]: (route: Route & { page: P }) => OrcaNode
} = {
  active: () =>
    tabsLayout({
      tab: 'active',
      ...activePage({
        state: changesList,
        listing: read(activeView),
        onOpen: open,
        onShowArchived: () => showTab('archived'),
        onShowAll: showAllActive,
      }),
    }),
  archived: () =>
    tabsLayout({
      tab: 'archived',
      ...archivedPage({
        state: changesList,
        onOpen: open,
        onShowActive: () => showTab('active'),
      }),
    }),
  specs: () => tabsLayout({ tab: 'specs', ...specsPage() }),
  'active-change': ({ key }) =>
    changeLayout(activeChangePage({ key, state: changesList, onBack: back })),
  'archived-change': ({ key }) =>
    changeLayout(archivedChangePage({ key, state: changesList, onBack: back })),
  gallery: () => bareLayout({ page: 'gallery', title: null, ...galleryPage() }),
  about: () => bareLayout({ page: 'about', ...aboutPage() }),
}
