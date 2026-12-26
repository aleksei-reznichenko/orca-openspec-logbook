import type { IconName, OrcaNode, TableSort, TreeItem } from 'orca'
import {
  atom,
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Checkbox,
  Code,
  CodeView,
  Collapsible,
  EmptyState,
  Field,
  Grid,
  Heading,
  IconButton,
  Image,
  Input,
  KeyValue,
  Link,
  List,
  ListItem,
  Markdown,
  Progress,
  RadioGroup,
  RelativeTime,
  Row,
  read,
  Select,
  Separator,
  Skeleton,
  Slider,
  Spinner,
  Stack,
  Switch,
  set,
  Tab,
  Table,
  Tabs,
  Text,
  Textarea,
  Toolbar,
  Tree,
} from 'orca'
import { sampleChanges } from '../../entities/change'
import { listRowTable, listRowTableState } from './list-row-table'
import type { ListRowTreeItem } from './list-row-tree'
import { listRowTree, listRowTreeState } from './list-row-tree'

// The component gallery, which the header's gallery button shows in place of the list: one sample
// of every component in Orca's catalog, in the order of docs/reference/plugin-declarative-ui.md
// (Orca's repository), except that the trees and tables come first: Orca's Tree and the hand-built
// ones to compare with it, then a hand-built table and Orca's Table, both with the sample changes.
// Every icon follows the IconButton sample. Controls are uncontrolled (default*), so they work without state and do
// nothing beyond what Orca draws.

const minute = 60_000
// Fixed at load, so the times visibly age while the panel is open.
const loadedAt = Date.now()

// The same items feed Orca's Tree and the hand-built one, so they can be compared row for row.
const sampleTree: readonly TreeItem[] = [
  {
    key: 'openspec',
    label: 'openspec',
    icon: 'folder',
    children: [
      {
        key: 'changes',
        label: 'changes',
        icon: 'folder',
        children: [
          {
            key: 'add-view-switcher',
            label: 'add-view-switcher',
            icon: 'file-text',
            description: '0/8',
          },
          {
            key: 'add-openspec-panel',
            label: 'add-openspec-panel',
            icon: 'file-text',
            description: '16/16',
          },
        ],
      },
      {
        key: 'specs',
        label: 'specs',
        icon: 'folder',
        children: [
          { key: 'sidebar-panel', label: 'sidebar-panel', icon: 'file-text' },
        ],
      },
    ],
  },
]

// Hand-built tree: one small borderless button per visible item. An xs button is the only place
// Orca draws a 12px icon (list rows, Tree and Collapsible all use 16px), so its chevron matches
// the 12px text. A button has one icon, so a folder shows its chevron and a file its own icon.
// Pressing a folder opens or closes it; pressing a file selects it.
const handTreeOpen = atom<readonly string[]>(['openspec', 'changes'])
const handTreeSelected = atom('')

/** The items on screen, depth first, each with its level (1 at the top). */
function visibleItems(
  items: readonly TreeItem[],
  open: readonly string[],
  level = 1
): { item: TreeItem; level: number }[] {
  return items.flatMap((item) => [
    { item, level },
    ...(item.children && open.includes(item.key)
      ? visibleItems(item.children, open, level + 1)
      : []),
  ])
}

function toggleHandTreeItem(key: string) {
  const open = read(handTreeOpen)
  set(
    handTreeOpen,
    open.includes(key) ? open.filter((item) => item !== key) : [...open, key]
  )
}

function handBuiltTree(): OrcaNode {
  const open = read(handTreeOpen)
  const selected = read(handTreeSelected)
  return (
    <Box gap="none">
      {visibleItems(sampleTree, open).map(({ item, level }) => {
        const folder = item.children !== undefined
        const expanded = open.includes(item.key)
        return (
          // Each level indents 12px, as Orca's Tree does. A button takes only text, so the
          // description sits outside it, muted, at the right end of the row.
          <Box
            key={`hand-${item.key}`}
            direction="row"
            align="center"
            gap="none"
          >
            {level > 1 ? <Box width={(level - 1) * 12} shrink={false} /> : null}
            <Box grow width={0}>
              <Row justify="between" gap="sm">
                <Button
                  size="xs"
                  // A button has no selected state; a filled one stands in for the selected file.
                  variant={!folder && selected === item.key ? 'solid' : 'ghost'}
                  icon={folder ? (expanded ? 'expand' : 'next') : item.icon}
                  onPress={() =>
                    folder
                      ? toggleHandTreeItem(item.key)
                      : set(handTreeSelected, item.key)
                  }
                >
                  {item.label}
                </Button>
                {/* 8px in from the edge, like the tab counts. */}
                {item.description ? (
                  <Box shrink={false} paddingX="sm">
                    <Text size="xs" muted>
                      {item.description}
                    </Text>
                  </Box>
                ) : null}
              </Row>
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}

// Chevron-and-link tree: a folder's chevron is a small icon button (12px icon) and every name is
// a 12px link. Pressing a folder's chevron or name opens or closes it; pressing a file's name
// "opens" it, which this sample only reports under the tree. Orca has no icon that is not a
// control, and an icon button cannot be green or muted, so a file's mark is a character: a filled
// "●" in Orca's success colour when the file is done (its count is complete, such as 16/16),
// otherwise an empty, muted "○". Plain text in a slot the chevron's size, so file names line up
// with folder names; only the chevrons react to the pointer. Each file also has a details expander
// at the right, after its count: it points down when closed and up when open, so it reads apart from
// the folder chevrons, and an open file shows a placeholder line under its name.
const chevronTreeOpen = atom<readonly string[]>(['openspec', 'changes'])
const chevronTreeOpened = atom('')
const chevronTreeDetails = atom<readonly string[]>([])

/** Done: a complete count such as "16/16". No count, or "0/8", is not done. */
function isDone(item: TreeItem): boolean {
  const count = /^(\d+)\/(\d+)$/.exec(item.description ?? '')
  return (
    count !== null
    && Number(count[2]) > 0
    && Number(count[1]) === Number(count[2])
  )
}

function toggleChevronTreeItem(key: string) {
  const open = read(chevronTreeOpen)
  set(
    chevronTreeOpen,
    open.includes(key) ? open.filter((item) => item !== key) : [...open, key]
  )
}

function toggleChevronTreeDetails(key: string) {
  const details = read(chevronTreeDetails)
  set(
    chevronTreeDetails,
    details.includes(key)
      ? details.filter((item) => item !== key)
      : [...details, key]
  )
}

function chevronLinkTree(): OrcaNode {
  const open = read(chevronTreeOpen)
  const opened = read(chevronTreeOpened)
  const details = read(chevronTreeDetails)
  return (
    <Box gap="xs">
      <Box gap="none">
        {visibleItems(sampleTree, open).flatMap(({ item, level }) => {
          const folder = item.children !== undefined
          const expanded = open.includes(item.key)
          const detailsOpen = !folder && details.includes(item.key)
          return [
            // Each level indents 12px, as Orca's Tree does. Every row is 24px, the height of the
            // icon button that starts it.
            <Box
              key={`chevron-${item.key}`}
              direction="row"
              align="center"
              gap="none"
            >
              {level > 1 ? (
                <Box width={(level - 1) * 12} shrink={false} />
              ) : null}
              {folder ? (
                <IconButton
                  icon={expanded ? 'expand' : 'next'}
                  label={`${expanded ? 'Collapse' : 'Expand'} ${item.label}`}
                  size="xs"
                  variant="ghost"
                  onPress={() => toggleChevronTreeItem(item.key)}
                />
              ) : (
                <Box
                  width={24}
                  height={24}
                  align="center"
                  justify="center"
                  shrink={false}
                >
                  {isDone(item) ? (
                    <Text size="xs" tone="success">
                      ●
                    </Text>
                  ) : (
                    <Text size="xs" muted>
                      ○
                    </Text>
                  )}
                </Box>
              )}
              <Box grow width={0}>
                <Row justify="between" gap="sm">
                  {/* A Link takes the size of the Text around it, so the name stays 12px. */}
                  <Text size="xs" truncate>
                    <Link
                      onPress={() =>
                        folder
                          ? toggleChevronTreeItem(item.key)
                          : set(chevronTreeOpened, item.label)
                      }
                    >
                      {item.label}
                    </Link>
                  </Text>
                  {folder ? (
                    // Right-aligned, 8px in from the edge like the tab counts; it keeps its width
                    // when the name has to shorten.
                    item.description ? (
                      <Box shrink={false} paddingX="sm">
                        <Text size="xs" muted>
                          {item.description}
                        </Text>
                      </Box>
                    ) : null
                  ) : (
                    // A file: its count, then its details expander at the right edge. Both keep
                    // their width when the name has to shorten.
                    <Box direction="row" align="center" gap="xs" shrink={false}>
                      {item.description ? (
                        <Text size="xs" muted>
                          {item.description}
                        </Text>
                      ) : null}
                      <IconButton
                        icon={detailsOpen ? 'collapse' : 'expand'}
                        label={`${detailsOpen ? 'Hide' : 'Show'} details for ${item.label}`}
                        size="xs"
                        variant="ghost"
                        onPress={() => toggleChevronTreeDetails(item.key)}
                      />
                    </Box>
                  )}
                </Row>
              </Box>
            </Box>,
            // An open file's details: a placeholder for now, lined up with the file's name.
            ...(detailsOpen
              ? [
                  <Box
                    key={`chevron-${item.key}-details`}
                    direction="row"
                    gap="none"
                    paddingY="xs"
                  >
                    <Box width={(level - 1) * 12 + 24} shrink={false} />
                    <Text size="xs" muted>
                      Details will show up here.
                    </Text>
                  </Box>,
                ]
              : []),
          ]
        })}
      </Box>
      {opened ? (
        <Text key="chevron-opened" size="xs" muted>
          {`Opened: ${opened}`}
        </Text>
      ) : null}
    </Box>
  )
}

// Chevron-and-list-row tree: the link tree with each name and count in a pressable list row. It is
// the panel's own list-row tree (src/list-row-tree.tsx), drawn from the sample items: a file's count
// becomes the row's count, and a complete count (such as 16/16) its green dot.
function toListRowItems(items: readonly TreeItem[]): ListRowTreeItem[] {
  return items.map((item) =>
    item.children
      ? {
          key: item.key,
          label: item.label,
          count: item.description,
          children: toListRowItems(item.children),
        }
      : {
          key: item.key,
          label: item.label,
          count: item.description,
          done: isDone(item),
        }
  )
}
const listTreeItems = toListRowItems(sampleTree)
const listTreeState = listRowTreeState(['openspec', 'changes'])

// List-row table: the sample changes as pressable list rows with 12px names, counts and marks
// (src/list-row-table.tsx). A press selects a row and opens or closes its details.
const listTableState = listRowTableState()

// Orca's Table: cells are data only (text, numbers, a boolean drawn as a check mark, a relative
// time), so there is no coloured dot and no 12px name. It sorts (the panel orders the rows), selects
// a row on click, and moves between rows with the keyboard. Newest first to begin with.
const changesTableSort = atom<TableSort>({
  column: 'updated',
  direction: 'desc',
})

function sortedChanges(sort: TableSort) {
  const value = (change: (typeof sampleChanges)[number]) =>
    sort.column === 'name'
      ? change.name
      : sort.column === 'tasks'
        ? change.totalTasks === 0
          ? 0
          : change.completedTasks / change.totalTasks
        : Date.parse(change.lastModified)
  return [...sampleChanges].sort((a, b) => {
    const order = value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0
    return sort.direction === 'asc' ? order : -order
  })
}

function changesTable(): OrcaNode {
  const sort = read(changesTableSort)
  return (
    <Table
      label="Changes"
      selectionMode="single"
      columns={[
        { key: 'done', label: 'Done', width: 'xs' },
        { key: 'name', label: 'Name', minWidth: 'sm', sortable: true },
        {
          key: 'tasks',
          label: 'Tasks',
          align: 'end',
          width: 'xs',
          sortable: true,
        },
        {
          key: 'updated',
          label: 'Updated',
          align: 'end',
          width: 'xs',
          sortable: true,
        },
      ]}
      rows={sortedChanges(sort).map((change) => ({
        key: change.name,
        cells: {
          done:
            change.totalTasks > 0
            && change.completedTasks === change.totalTasks,
          name: change.name,
          tasks: `${change.completedTasks}/${change.totalTasks}`,
          updated: {
            type: 'relative',
            at: Date.parse(change.lastModified),
            format: 'short',
          },
        },
      }))}
      sort={sort}
      onSortChange={(next) => set(changesTableSort, next)}
    />
  )
}

// Every icon name Orca accepts, in the order of its IconName type: subjects first (activity to zap),
// then actions and states (add to link).
export const iconNames = [
  'activity',
  'bar-chart-3',
  'bell',
  'blocks',
  'book',
  'bot',
  'bug',
  'calendar',
  'cloud',
  'code',
  'database',
  'file-text',
  'flag',
  'folder',
  'gauge',
  'globe',
  'hammer',
  'layers',
  'lightbulb',
  'package',
  'plug',
  'puzzle',
  'rocket',
  'star',
  'terminal',
  'wrench',
  'zap',
  'add',
  'remove',
  'delete',
  'edit',
  'refresh',
  'search',
  'settings',
  'check',
  'close',
  'info',
  'warning',
  'error',
  'open-external',
  'copy',
  'download',
  'upload',
  'play',
  'pause',
  'stop',
  'more',
  'expand',
  'collapse',
  'next',
  'filter',
  'branch',
  'file',
  'agent',
  'link',
] as const satisfies readonly IconName[]
// Compile-time checks: every name is an icon (the `satisfies` above), and no icon is missing (when
// Orca's typings gain one, the line below stops compiling).
// biome-ignore lint/correctness/noUnusedVariables: nothing reads it; it is there for the type check alone
const iconNamesComplete: [
  Exclude<IconName, (typeof iconNames)[number]>,
] extends [never]
  ? true
  : false = true

const samples: { name: string; sample: () => OrcaNode; extra?: boolean }[] = [
  {
    name: 'Tree',
    sample: () => (
      <Tree
        label="Sample tree"
        defaultExpanded={['openspec', 'changes']}
        items={sampleTree}
      />
    ),
  },
  {
    // Not part of Orca's catalog: list rows arranged as a tree, for comparison with the one above.
    name: 'Tree, hand-built at 12px',
    extra: true,
    sample: handBuiltTree,
  },
  {
    // Not part of Orca's catalog: chevron buttons and linked names.
    name: 'Tree, chevron and link at 12px',
    extra: true,
    sample: chevronLinkTree,
  },
  {
    // Not part of Orca's catalog: the tree above with list rows in place of links.
    name: 'Tree, chevron and list row',
    extra: true,
    sample: () =>
      listRowTree({
        id: 'list',
        items: listTreeItems,
        state: listTreeState,
        empty: 'No items.',
      }),
  },
  {
    // Not part of Orca's catalog: the sample changes as list rows, to compare with Orca's Table below.
    name: 'Table, list rows at 12px',
    extra: true,
    sample: () =>
      listRowTable({
        id: 'list-table',
        rows: sampleChanges,
        state: listTableState,
        empty: 'No changes.',
        textSize: 'xs',
      }),
  },
  {
    // Not part of Orca's catalog: Orca's Table with the same sample changes, to compare with the
    // list-row table above.
    name: "Table, Orca's own",
    extra: true,
    sample: changesTable,
  },
  {
    name: 'Stack',
    sample: () => (
      <Stack gap="xs">
        <Text size="xs">First line</Text>
        <Text size="xs">Second line</Text>
        <Button size="xs" variant="outline">
          Keeps its width
        </Button>
      </Stack>
    ),
  },
  {
    name: 'Row',
    sample: () => (
      <Row justify="between">
        <Text size="xs">Left</Text>
        <Row gap="xs">
          <Badge>One</Badge>
          <Badge tone="accent">Two</Badge>
        </Row>
      </Row>
    ),
  },
  {
    name: 'Text',
    sample: () => (
      <Stack gap="xs">
        <Text>Default (sm)</Text>
        <Text size="xs">Size xs</Text>
        <Text size="md">Size md</Text>
        <Text muted>Muted</Text>
        <Row gap="sm" wrap>
          <Text tone="accent">accent</Text>
          <Text tone="success">success</Text>
          <Text tone="warning">warning</Text>
          <Text tone="danger">danger</Text>
        </Row>
        <Row gap="sm">
          <Text weight="regular">regular</Text>
          <Text weight="medium">medium</Text>
          <Text weight="semibold">semibold</Text>
        </Row>
        <Text truncate>
          Truncated: a long line that runs past the edge of a narrow sidebar
          panel
        </Text>
      </Stack>
    ),
  },
  {
    name: 'Heading',
    sample: () => (
      <Stack gap="xs">
        <Heading level={1}>Heading 1</Heading>
        <Heading level={2}>Heading 2</Heading>
        <Heading level={3}>Heading 3</Heading>
      </Stack>
    ),
  },
  {
    name: 'Button',
    sample: () => (
      <Row gap="xs" wrap>
        <Button size="xs">Solid</Button>
        <Button size="xs" variant="outline">
          Outline
        </Button>
        <Button size="xs" variant="ghost">
          Ghost
        </Button>
        <Button size="xs" tone="danger">
          Danger
        </Button>
        <Button size="xs" variant="outline" icon="add">
          Icon
        </Button>
        <Button size="xs" disabled>
          Disabled
        </Button>
        <Button size="sm" variant="outline">
          Size sm
        </Button>
      </Row>
    ),
  },
  {
    name: 'IconButton',
    sample: () => (
      <Row gap="xs" wrap>
        <IconButton icon="refresh" label="Ghost" variant="ghost" size="xs" />
        <IconButton icon="add" label="Outline" variant="outline" size="xs" />
        <IconButton icon="settings" label="Solid" variant="solid" size="xs" />
        <IconButton icon="delete" label="Danger" tone="danger" size="xs" />
        <IconButton icon="more" label="Size sm" variant="ghost" size="sm" />
        <IconButton
          icon="close"
          label="Disabled"
          variant="ghost"
          size="xs"
          disabled
        />
      </Row>
    ),
  },
  {
    // Not part of Orca's catalog: every icon, each in a 12px icon button with its name.
    name: 'Icons, each in an IconButton',
    extra: true,
    sample: () => (
      <Grid columns={3} gap="none">
        {iconNames.map((icon) => (
          <Box key={`icon-${icon}`} direction="row" align="center" gap="xs">
            <IconButton icon={icon} label={icon} size="xs" variant="ghost" />
            <Box grow width={0}>
              <Text size="xs" muted truncate>
                {icon}
              </Text>
            </Box>
          </Box>
        ))}
      </Grid>
    ),
  },
  {
    name: 'Badge',
    sample: () => (
      <Row gap="xs" wrap>
        <Badge>neutral</Badge>
        <Badge tone="accent">accent</Badge>
        <Badge tone="success">success</Badge>
        <Badge tone="warning">warning</Badge>
        <Badge tone="danger">danger</Badge>
      </Row>
    ),
  },
  {
    name: 'Card',
    sample: () => (
      <Card title="Card title" description="A short description">
        <Text size="xs">Card content.</Text>
      </Card>
    ),
  },
  {
    name: 'List',
    sample: () => (
      <List label="Sample list">
        <ListItem>Plain item</ListItem>
        <ListItem onPress={() => undefined}>Pressable item</ListItem>
      </List>
    ),
  },
  {
    name: 'ListItem',
    sample: () => (
      <List label="Sample list items">
        <ListItem
          title="With title"
          description="And a description"
          icon="file-text"
          onPress={() => undefined}
        />
        <ListItem
          title="Current"
          icon="folder"
          current
          onPress={() => undefined}
        />
        <ListItem
          title="Disabled"
          icon="book"
          disabled
          onPress={() => undefined}
        />
      </List>
    ),
  },
  {
    name: 'Input',
    sample: () => (
      <Stack gap="xs">
        <Input label="Change name" placeholder="add-view-switcher" />
        <Input label="Search" labelHidden type="search" placeholder="Search" />
        <Input label="Invalid" defaultValue="Bad Name" invalid />
      </Stack>
    ),
  },
  {
    name: 'Switch',
    sample: () => (
      <Stack gap="xs">
        <Switch label="On" defaultChecked />
        <Switch label="Off" />
        <Switch label="Disabled" disabled />
      </Stack>
    ),
  },
  {
    name: 'Select',
    sample: () => (
      <Select
        label="Schema"
        defaultValue="spec-driven"
        options={[
          { value: 'spec-driven', label: 'spec-driven' },
          { value: 'custom', label: 'custom' },
          { value: 'legacy', label: 'legacy', disabled: true },
        ]}
      />
    ),
  },
  {
    name: 'Separator',
    sample: () => (
      <Stack gap="sm">
        <Separator />
        <Box direction="row" height={16} gap="sm">
          <Text size="xs">Left</Text>
          <Separator orientation="vertical" />
          <Text size="xs">Right</Text>
        </Box>
      </Stack>
    ),
  },
  {
    name: 'Progress',
    sample: () => (
      <Stack gap="xs">
        <Progress label="Tasks done" value={60} />
        <Progress label="Hidden label" labelHidden value={25} />
      </Stack>
    ),
  },
  {
    name: 'Spinner',
    sample: () => (
      <Row gap="md">
        <Spinner label="Loading" />
        <Spinner label="Hidden label" labelHidden />
      </Row>
    ),
  },
  {
    name: 'EmptyState',
    sample: () => (
      <EmptyState
        title="Nothing here yet"
        description="Changes will show up here."
        icon="folder"
      >
        <Button size="xs" variant="outline" icon="add">
          New change
        </Button>
      </EmptyState>
    ),
  },
  {
    name: 'Link',
    sample: () => (
      <Text size="xs">
        Read the{' '}
        <Link href="https://github.com/stablyai/orca">Orca repository</Link> on
        GitHub.
      </Text>
    ),
  },
  {
    name: 'Code',
    sample: () => (
      <Stack gap="xs">
        <Text size="xs">
          Inline: run <Code>openspec list</Code> first.
        </Text>
        <Code block>{'openspec status --change add-view-switcher'}</Code>
      </Stack>
    ),
  },
  {
    name: 'Textarea',
    sample: () => (
      <Textarea label="Notes" rows={3} placeholder="Cmd+Enter submits" />
    ),
  },
  {
    name: 'Checkbox',
    sample: () => (
      <Stack gap="xs">
        <Checkbox
          label="Checked"
          description="With a description"
          defaultChecked
        />
        <Checkbox label="Unchecked" />
        <Checkbox label="Disabled" disabled />
      </Stack>
    ),
  },
  {
    name: 'RadioGroup',
    sample: () => (
      <Stack gap="sm">
        <RadioGroup
          label="Vertical"
          defaultValue="changes"
          options={[
            { value: 'changes', label: 'Changes', description: 'Active work' },
            { value: 'archive', label: 'Archive' },
            { value: 'specs', label: 'Specs', disabled: true },
          ]}
        />
        <RadioGroup
          label="Horizontal"
          orientation="horizontal"
          defaultValue="a"
          options={[
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
            { value: 'c', label: 'C' },
          ]}
        />
      </Stack>
    ),
  },
  {
    name: 'Slider',
    sample: () => <Slider label="Width" defaultValue={40} showValue />,
  },
  {
    name: 'Field',
    sample: () => (
      <Stack gap="sm">
        <Field label="Name" description="Kebab-case" required>
          <Input label="Name" labelHidden placeholder="add-view-switcher" />
        </Field>
        <Field label="With an error" error="Name is already taken">
          <Input
            label="With an error"
            labelHidden
            defaultValue="add-openspec-panel"
            invalid
          />
        </Field>
      </Stack>
    ),
  },
  {
    name: 'Tabs',
    sample: () => (
      <Tabs label="Sample tabs" defaultValue="one">
        <Tab value="one" label="One">
          <Text size="xs">First tab's content.</Text>
        </Tab>
        <Tab value="two" label="Two">
          <Text size="xs">Second tab's content.</Text>
        </Tab>
      </Tabs>
    ),
  },
  {
    name: 'Tab',
    sample: () => (
      <Tabs label="Sample tabs with icons" defaultValue="files">
        <Tab value="files" label="Files" icon="file">
          <Text size="xs">A tab with an icon.</Text>
        </Tab>
        <Tab value="branch" label="Branch" icon="branch">
          <Text size="xs">Another tab with an icon.</Text>
        </Tab>
        <Tab value="off" label="Disabled" disabled>
          <Text size="xs">Never shown.</Text>
        </Tab>
      </Tabs>
    ),
  },
  {
    name: 'Collapsible',
    sample: () => (
      <Stack gap="none">
        <Collapsible
          title="Open at first"
          description="With a description"
          defaultOpen
        >
          <Text size="xs">Content of an open section.</Text>
        </Collapsible>
        <Collapsible title="Closed at first">
          <Text size="xs">Content of a closed section.</Text>
        </Collapsible>
      </Stack>
    ),
  },
  {
    name: 'Toolbar',
    sample: () => (
      <Toolbar label="Sample toolbar" gap="xs">
        <IconButton icon="refresh" label="Refresh" variant="ghost" size="xs" />
        <IconButton icon="filter" label="Filter" variant="ghost" size="xs" />
        <Button size="xs" variant="outline">
          View all
        </Button>
      </Toolbar>
    ),
  },
  {
    name: 'Grid',
    sample: () => (
      <Grid columns={3} gap="xs">
        {['1', '2', '3', '4', '5', '6'].map((cell) => (
          <Box
            key={`grid-${cell}`}
            border
            radius="sm"
            padding="xs"
            align="center"
          >
            <Text size="xs">{cell}</Text>
          </Box>
        ))}
      </Grid>
    ),
  },
  {
    name: 'Table',
    sample: () => (
      <Table
        label="Sample changes"
        maxHeight="sm"
        selectionMode="single"
        columns={[
          { key: 'name', label: 'Change', minWidth: 'sm' },
          { key: 'tasks', label: 'Tasks', align: 'end', width: 'xs' },
          { key: 'updated', label: 'Updated', hideBelow: 'sm' },
        ]}
        rows={[
          {
            key: 'a',
            cells: {
              name: 'add-view-switcher',
              tasks: '0/8',
              updated: { type: 'relative', at: loadedAt - 5 * minute },
            },
          },
          {
            key: 'b',
            cells: {
              name: 'add-openspec-panel',
              tasks: '16/16',
              updated: { type: 'relative', at: loadedAt - 90 * minute },
            },
          },
          {
            key: 'c',
            cells: {
              name: 'add-data-worker',
              tasks: '2/11',
              updated: {
                type: 'relative',
                at: loadedAt - 3 * 24 * 60 * minute,
              },
            },
          },
        ]}
      />
    ),
  },
  {
    name: 'Markdown',
    sample: () => (
      <Markdown
        content={
          '**Bold**, _italic_ and `code`, plus a [link](https://github.com/stablyai/orca).\n\n- One\n- Two\n\n> A quote.'
        }
      />
    ),
  },
  {
    name: 'CodeView',
    sample: () => (
      <CodeView
        label="panel.tsx"
        language="tsx"
        lineNumbers
        maxHeight="sm"
        code={
          "const selectedView = atom<View>('changes')\n\nexport default function Panel() {\n  return <Text>OpenSpec</Text>\n}"
        }
      />
    ),
  },
  {
    name: 'Image',
    sample: () => (
      <Image
        src="assets/sample.png"
        alt="A sample gradient"
        size="sm"
        rounded
      />
    ),
  },
  {
    name: 'KeyValue',
    sample: () => (
      <KeyValue
        label="Sample details"
        items={[
          { label: 'Schema', value: 'spec-driven' },
          { label: 'Status', value: 'Active', tone: 'success' },
          { label: 'Change', value: 'add-view-switcher', code: true },
          { label: 'Tasks', value: 8 },
        ]}
      />
    ),
  },
  {
    name: 'Callout',
    sample: () => (
      <Stack gap="xs">
        <Callout tone="warning" title="Warning" icon="warning">
          <Text size="xs">Something needs attention.</Text>
        </Callout>
        <Callout tone="accent" title="Accent" icon="info">
          <Text size="xs">Something to know.</Text>
        </Callout>
      </Stack>
    ),
  },
  {
    name: 'Skeleton',
    sample: () => (
      <Stack gap="sm">
        <Skeleton shape="text" lines={3} />
        <Row gap="sm">
          <Skeleton shape="circle" />
          <Skeleton shape="block" />
        </Row>
      </Stack>
    ),
  },
  {
    name: 'RelativeTime',
    sample: () => (
      <Stack gap="xs">
        <Text size="xs">
          long: <RelativeTime at={loadedAt - 5 * minute} format="long" />
        </Text>
        <Text size="xs">
          short: <RelativeTime at={loadedAt - 5 * minute} format="short" />
        </Text>
        <Text size="xs">
          duration:{' '}
          <RelativeTime at={loadedAt - 5 * minute} format="duration" muted />
        </Text>
      </Stack>
    ),
  },
  {
    name: 'Box',
    sample: () => (
      <Box
        direction="row"
        gap="md"
        padding="sm"
        border
        radius="md"
        background="muted"
        align="center"
        justify="between"
      >
        <Text size="xs">Deploys</Text>
        <Badge tone="success">Healthy</Badge>
      </Box>
    ),
  },
]

/** The gallery's page, for the bare layout: every component under its name, with a divider between them. */
export function galleryPage(): { body: OrcaNode } {
  const body = (
    <Box key="gallery" gap="none">
      {samples.map(({ name, sample }) => (
        <Box key={`gallery-${name}`} gap="sm" paddingY="sm">
          <Separator />
          <Text size="xs" weight="semibold">
            {name}
          </Text>
          {sample()}
        </Box>
      ))}
    </Box>
  )
  return { body }
}

/** The catalog components shown, without the extra comparison samples. */
export const galleryNames = samples
  .filter(({ extra }) => !extra)
  .map(({ name }) => name)
