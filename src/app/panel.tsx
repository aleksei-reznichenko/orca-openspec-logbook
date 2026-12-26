import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { startDrawing } from '../entities/change'
import type { Route } from './routes'
import { route, routeTable } from './routes'
import { today } from './setup'

/**
 * The panel: the route's page, drawn in its layout (see `routeTable`). Each pass starts afresh the
 * note of the Spent views and the documents' views it draws, whose times and texts are read for them (see
 * `refreshTimes` and `refreshDocuments`). It reads the
 * local day and the time zone for their changes alone: Orca draws the panel again when an atom the last
 * pass read changes, and what the pages work out from the clock and the zone is right again, after
 * midnight or a change of zone, only once they are drawn (see `today`).
 */
export default function Panel(): OrcaNode {
  startDrawing()
  read(today)
  const current = read(route)
  // TypeScript can't tie a table entry to the route it is called with, so it is called as one that
  // takes any route: the entry for `current.page` takes `current`.
  const draw = routeTable[current.page] as (route: Route) => OrcaNode
  return draw(current)
}
