import type { OrcaNode } from 'orca'
import { Box, IconButton, Row, read, Spinner, set, Text } from 'orca'
import { dataSource } from '../entities/change'
import { refresh, refreshing } from '../shared/lib'
import { devTools } from './dev-tools'
import { readShown, showGallery, switchData } from './navigation'

/** What Refresh loads while the sample changes show, archived or not: nothing, as they never change. */
const loadNothing = () => Promise.resolve()

/** What Refresh loads while the worktree's changes show: the lists that show, which the worker reads afresh. */
const loadAfresh = () => readShown({ fresh: true })

/**
 * The panel's header: its title, "OpenSpec", going on with a muted "·" and `section`, the name of the
 * page the pane shows, unless that is ''; then the buttons that switch the pane to the component
 * gallery and back, switch between the sample changes and the worktree's, and refresh them. The first
 * two are developer tools, drawn only while `pnpm run dev` runs (see `devTools`).
 *
 * Key: `header`.
 */
export function header(section: string): OrcaNode {
  const galleryShown = read(showGallery)
  const sampleShown = read(dataSource) === 'sample'
  const devToolsShown = read(devTools)
  return (
    <Row key="header" justify="between">
      {/* The title and the buttons keep their size when the row runs short of room. */}
      {/* The title goes on with a muted "·" and the page shown, in the regular weight, 4px
          apart; with no page to name, it reads "OpenSpec" alone. */}
      <Box key="title" direction="row" align="center" gap="sm" shrink={false}>
        <Text size="xs" weight="semibold">
          OpenSpec
        </Text>
        {section ? (
          <Text key="title-dot" size="xs" muted>
            ·
          </Text>
        ) : null}
        {section ? (
          <Text key="title-view" size="xs" muted>
            {section}
          </Text>
        ) : null}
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
              onPress={() => refresh(sampleShown ? loadNothing : loadAfresh)}
            />
          )}
        </Box>
      </Box>
    </Row>
  )
}
