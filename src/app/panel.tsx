import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { startDrawing } from '../entities/change'
import type { Route } from './routes'
import { route, routeTable } from './routes'

/**
 * The panel: the route's page, drawn in its layout (see `routeTable`). Each pass starts afresh the
 * note of the Spent views it draws, whose times are read for them (see `refreshTimes`).
 */
export default function Panel(): OrcaNode {
  startDrawing()
  const current = read(route)
  // TypeScript can't tie a table entry to the route it is called with, so it is called as one that
  // takes any route: the entry for `current.page` takes `current`.
  const draw = routeTable[current.page] as (route: Route) => OrcaNode
  return draw(current)
}
