import { Box, EmptyState, IconButton, Row, Separator, Spinner, Text, read } from 'orca'
import { refresh, refreshing } from './refresh'

/** Nothing to load until the data change replaces this with a request to the plugin's worker. */
const loadNothing = () => Promise.resolve()

export default function Panel() {
  // The root fills Orca's panel container exactly, so only the body scrolls and the header
  // above it stays in place.
  return (
    <Box direction="column" height="100%" gap="sm">
      <Row key="header" justify="between">
        <Text size="xs" weight="semibold">
          OpenSpec
        </Text>
        {/* A fixed 24x24 slot, the Refresh button's size, so the row doesn't shift when the
            spinner takes the button's place. */}
        <Box key="refresh-slot" width={24} height={24} align="center" justify="center" shrink={false}>
          {read(refreshing) ? (
            <Spinner label="Refreshing" labelHidden />
          ) : (
            <IconButton icon="refresh" size="xs" label="Refresh" onPress={() => refresh(loadNothing)} />
          )}
        </Box>
      </Row>
      <Separator />
      <Box key="body" grow scroll="y">
        <EmptyState title="Nothing to show yet" description="OpenSpec changes will show up here." />
      </Box>
    </Box>
  )
}
