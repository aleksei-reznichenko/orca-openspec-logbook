import type { OrcaNode } from 'orca'
import { read } from 'orca'
import type { Route } from './routes'
import { route, routeTable } from './routes'

/** The panel: the route's page, drawn in its layout (see `routeTable`). */
export default function Panel(): OrcaNode {
  const current = read(route)
  // TypeScript can't tie a table entry to the route it is called with, so it is called as one that
  // takes any route: the entry for `current.page` takes `current`.
  const draw = routeTable[current.page] as (route: Route) => OrcaNode
  return draw(current)
}
