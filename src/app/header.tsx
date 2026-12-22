import type { OrcaNode } from 'orca'
import { Box, IconButton, Row, read, Spinner, set } from 'orca'
import { dataSource, noteSamplesLoaded } from '../entities/change'
import { refresh, refreshing } from '../shared/lib'
import { devTools } from './dev-tools'
import { readShown, showGallery, switchData } from './navigation'

/**
 * What Refresh loads while the sample changes show, archived or not: nothing, as they never change. It
 * only notes the time they were loaded (see `samplesLoadedAt`).
 */
const loadSampleChanges = () => {
  noteSamplesLoaded()
  return Promise.resolve()
}

/** What Refresh loads while the worktree's changes show: the lists that show, which the worker reads afresh. */
const loadAfresh = () => readShown({ fresh: true })

/**
 * The panel's header, the top row of every layout: `title`, the title row of what shows, in the room the
 * buttons leave; then, at the end of its first line, the buttons that switch the pane to the component
 * gallery and back, switch between the sample changes and the worktree's, and refresh them. The first two
 * are developer tools, drawn only while `pnpm run dev` runs (see `devTools`). Where there is no title to
 * show, over the component gallery or while no worktree is known, `title` is null and the buttons keep
 * their place.
 *
 * Keys: `header`, `header-title` for the title's box and `header-buttons` for the buttons'.
 */
export function header(title: OrcaNode): OrcaNode {
  const galleryShown = read(showGallery)
  const sampleShown = read(dataSource) === 'sample'
  const devToolsShown = read(devTools)
  return (
    <Row key="header" align="start" gap="sm">
      {/* The title gives way when the row runs short of room; the buttons keep their size. */}
      <Box key="header-title" grow width={0}>
        {title}
      </Box>
      <Box key="header-buttons" direction="row" align="center" gap="none" shrink={false}>
        {/* Switches the pane to the component gallery and back; filled while the gallery shows. */}
        {devToolsShown ? (
          <IconButton
            key="gallery-switch"
            icon="package"
            size="xs"
            variant={galleryShown ? 'solid' : 'ghost'}
            label={galleryShown ? 'Hide component gallery' : 'Show component gallery'}
            onPress={() => set(showGallery, !galleryShown)}
          />
        ) : null}
        {/* Switches the panel between the sample changes and the focused worktree's, which the
            plugin's worker reads; filled while the worktree's changes show. */}
        {devToolsShown ? (
          <IconButton
            key="data-switch"
            icon="database"
            size="xs"
            variant={sampleShown ? 'ghost' : 'solid'}
            label={sampleShown ? "Show this worktree's changes" : 'Show sample changes'}
            onPress={switchData}
          />
        ) : null}
        {/* A fixed 24x24 slot, the Refresh button's size, so the row doesn't shift when the
            spinner takes the button's place. Refresh reads the worktree's changes again while
            they show, the archived ones too while the Archived tab does, past what the worker
            remembers of them. */}
        <Box key="refresh-slot" width={24} height={24} align="center" justify="center" shrink={false}>
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton
              icon="refresh"
              size="xs"
              label="Refresh"
              onPress={() => refresh(sampleShown ? loadSampleChanges : loadAfresh)}
            />
          )}
        </Box>
      </Box>
    </Row>
  )
}
