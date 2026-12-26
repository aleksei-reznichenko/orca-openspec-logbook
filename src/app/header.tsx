import type { OrcaNode } from 'orca'
import { Box, IconButton, Row, read, Spinner } from 'orca'
import { dataSource, noteSamplesLoaded } from '../entities/change'
import { availableUpdate, checkVersions } from '../entities/release'
import { refresh, refreshing } from '../shared/lib'
import type { PageTitle } from '../shared/ui'
import { devTools } from './dev-tools'
import {
  openGallery,
  readShown,
  showAbout,
  switchAbout,
  switchData,
} from './navigation'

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
 * The panel's header, the top row of every layout: the line of `title`, the title of what shows, in the room the
 * buttons leave, and at its end the buttons that refresh what shows, and that show the About page and leave it;
 * then, right under both, what the title has under its line, which ends under the middle of the last button (see
 * `underTitle`). On the
 * About page, two developer tools come before those buttons while `pnpm run dev` runs
 * (see `devTools`): the switch to the component gallery, and the one between the sample changes and the
 * worktree's. Where there is no title to show, over the component gallery or while no worktree is known,
 * `title` is null and the buttons keep their place.
 *
 * Keys: `header`, `header-line` for the row of the title's line and the buttons, `header-title` for the line's box,
 * `header-buttons` for the buttons', and `about-slot` for the About button's.
 */
export function header(title: PageTitle | null): OrcaNode {
  const sampleShown = read(dataSource) === 'sample'
  const aboutShown = read(showAbout)
  const devToolsShown = aboutShown && read(devTools)
  const update = read(availableUpdate)
  const warns = update !== ''
  const line = (
    <Row key="header-line" align="start" gap="sm">
      {/* The title gives way when the row runs short of room; the buttons keep their size. */}
      <Box key="header-title" grow width={0}>
        {title?.line ?? null}
      </Box>
      <Box
        key="header-buttons"
        direction="row"
        align="center"
        gap="none"
        shrink={false}
      >
        {/* Shows the component gallery in the About page's place. The gallery has no switch of its own:
            the About button leads back. */}
        {devToolsShown ? (
          <IconButton
            key="gallery-switch"
            icon="package"
            size="xs"
            variant="ghost"
            label="Show component gallery"
            onPress={openGallery}
          />
        ) : null}
        {/* Switches the panel between the sample changes and the focused worktree's, which the
            plugin's worker reads; filled while the worktree's changes are the ones that show. */}
        {devToolsShown ? (
          <IconButton
            key="data-switch"
            icon="database"
            size="xs"
            variant={sampleShown ? 'ghost' : 'solid'}
            label={
              sampleShown
                ? "Show this worktree's changes"
                : 'Show sample changes'
            }
            onPress={switchData}
          />
        ) : null}
        {/* A fixed 24x24 slot, the Refresh button's size, so the row doesn't shift when the
            spinner takes the button's place. Refresh reads the worktree's changes again while
            they show, the archived ones too where they do (see `showsArchive`), past what the worker
            remembers of them, and on the About page it checks the versions again. */}
        <Box
          key="refresh-slot"
          width={24}
          height={24}
          align="center"
          justify="center"
          shrink={false}
        >
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton
              icon="refresh"
              size="xs"
              label="Refresh"
              onPress={() =>
                refresh(
                  aboutShown
                    ? checkVersions
                    : sampleShown
                      ? loadSampleChanges
                      : loadAfresh
                )
              }
            />
          )}
        </Box>
        {/* Shows the About page and leaves it; filled while the page shows. While the plugin or its
            timing hook is older than the latest release known, it warns, in its name and in the frame of
            its 24x24 slot, which then takes the fill too, as the button's own would cover the frame. Orca
            1.4.317 draws a button of the warning tone as a plain one; its docs have a later one tint the icon. */}
        <Box
          key="about-slot"
          width={24}
          height={24}
          align="center"
          justify="center"
          shrink={false}
          radius="md"
          {...(warns
            ? { border: 'warning', background: aboutShown ? 'warning' : 'none' }
            : {})}
        >
          <IconButton
            key="about-button"
            icon="info"
            size="xs"
            variant={aboutShown && !warns ? 'solid' : 'ghost'}
            {...(warns ? { tone: 'warning' } : {})}
            label={warns ? `Update available: ${update}` : 'About'}
            onPress={switchAbout}
          />
        </Box>
      </Box>
    </Row>
  )
  return (
    <Box key="header" direction="column" gap="none">
      {line}
      {title?.under ?? null}
    </Box>
  )
}
