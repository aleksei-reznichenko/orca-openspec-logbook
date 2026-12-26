import type { OrcaNode } from 'orca'
import {
  Box,
  derived,
  IconButton,
  RelativeTime,
  read,
  Separator,
  Text,
} from 'orca'
import {
  activeListState,
  changeKey,
  dataSource,
  listedActive,
  panelData,
  readChangeKey,
} from '../entities/change'
import type { Chats } from '../entities/chat'
import {
  footerChoice,
  goError,
  goToChat,
  isChatOpen,
  shownChats,
  toggleChat,
  toggleEarlier,
  toggleFooter,
} from '../entities/chat'
import type { ChatStatus } from '../shared/openspec'
import type { LeafMark } from '../shared/ui'
import {
  boxedMark,
  boxedMarkWidth,
  childInset,
  endDividerSpace,
  indent,
  markWidth,
  mutedLine,
  slot,
  treeNode,
} from '../shared/ui'
import { changeStatus, chatMark, rowEnd } from '../widgets/changes'
import { activeView, openChange, openFromFooter } from './navigation'

// The Sessions footer: the chats with coding agents that the focused worktree has, and the changes each worked
// on. It is drawn here, as the header is, since it stands in two layouts and its buttons act on the navigation.

type OpenChat = Chats['open'][number]
type EarlierChat = Chats['earlier'][number]

/** What an open chat's row ends with, by how it is doing. Its mark is `chatMark`'s. */
const statusWords: Readonly<Record<ChatStatus, string>> = {
  working: 'working',
  'needs-you': 'needs you',
  idle: 'idle',
}

/** Muted 12px text. */
const muted = (text: string): OrcaNode => (
  <Text size="xs" muted>
    {text}
  </Text>
)

/**
 * How long ago `at` was, muted, "5m ago", which Orca keeps current. A RelativeTime takes no size, but has that of the
 * text it stands in, here 12px, and it needs its own `muted`, as it sets its own color.
 */
const agoText = (at: number): OrcaNode => (
  <Text size="xs">
    <RelativeTime at={at} format="short" muted />
  </Text>
)

/**
 * What the rows of the changes under the chats end with: what those of the Active tab do, in the state it is on, also
 * while another view shows (see `rowEnd`). So a change ends in one way in both places, even where that tab's list keeps
 * its tasks, though the person hid them, as nothing could take their place (see `canHideTasks`).
 */
const activeRowEnd = derived(() =>
  rowEnd(listedActive(read(panelData).changes, read(activeView)))
)

/**
 * The row of the change keyed `change` (see `changeKey`) under the chat `chat`, `inset` in: a bullet, the change's
 * name, without the date an archived one's folder starts with, then "archived", muted, or what the change's row in
 * the list ends with, once that list is read: its busy time or cost, while rows show one, and its task count, or the two
 * the other way round while the lists hide their tasks (see `changeStatus`), so the two always agree; and at the end the button that opens its page, disabled while that page
 * shows.
 *
 * Keys: `sessions-change-<chat>-<change>` for the row, and `sessions-time-…`, `sessions-count-…`, `sessions-amount-…`
 * and `sessions-open-…` for its amount with its count, its count, its amount with a bar and its button.
 */
function changeRow(chat: string, change: string, inset: number): OrcaNode[] {
  const { archived, name } = readChangeKey(change)
  const id = `${chat}-${change}`
  const listed = archived
    ? undefined
    : read(panelData).changes.find((item) => changeKey(item) === change)
  const status = listed
    ? changeStatus({
        id: 'sessions',
        key: id,
        change: listed,
        end: read(activeRowEnd),
      })
    : null
  return treeNode({
    key: `sessions-change-${id}`,
    inset,
    lead: { mark: { kind: 'bullet' } },
    text: name,
    trailing: archived ? <Box shrink={false}>{muted('archived')}</Box> : status,
    end: [
      <IconButton
        key={`sessions-open-${id}`}
        icon="open-external"
        label={`Open ${archived ? change.slice('archive/'.length) : name}`}
        tooltip="Open"
        size="xs"
        variant="ghost"
        onPress={() => openFromFooter(change)}
        {...(read(openChange) === change ? { disabled: true } : {})}
      />,
    ],
  })
}

/**
 * A chat, whose row starts `inset` in: a branch of the tree, with its `mark` after its chevron, its title, shortened
 * with an ellipsis when it is too long, `end`, and `button`, if any. Its children are its changes, their marks under its own, and a line
 * that counts those left out, if any. They show until the person hides them (see `toggleChat`), and end with a divider,
 * but under the `last` chat of its branch, where the branch's own comes, if any. A chat without changes has nothing to
 * open.
 *
 * Keys: `sessions-chat-<id>` for the row, `sessions-toggle-<id>` for its chevron, those of its changes (see
 * `changeRow`), `sessions-more-<id>` for the line, and `sessions-children-<id>`, `sessions-guide-<id>`,
 * `sessions-end-<id>` and `sessions-end-space-<id>` for the branch (see `treeNode`).
 */
function chatNode({
  chat,
  inset,
  mark,
  end,
  button = [],
  last,
}: {
  chat: OpenChat | EarlierChat
  inset: number
  mark: LeafMark
  end: OrcaNode
  button?: OrcaNode[]
  last: boolean
}): OrcaNode[] {
  const { id, title, changes, moreChanges } = chat
  const open = isChatOpen(id)
  return treeNode({
    key: `sessions-chat-${id}`,
    inset,
    lead: {
      chevron: {
        key: `sessions-toggle-${id}`,
        open,
        label: `${open ? 'Hide' : 'Show'} the changes of ${title}`,
        onToggle: () => toggleChat(id),
      },
      mark,
    },
    text: title,
    trailing: <Box shrink={false}>{end}</Box>,
    end: button,
    children: {
      key: `sessions-children-${id}`,
      guideKey: `sessions-guide-${id}`,
      ...(last
        ? {}
        : {
            end: {
              key: `sessions-end-${id}`,
              spaceKey: `sessions-end-space-${id}`,
            },
          }),
      empty: changes.length === 0,
      rows: ({ labelStart }) => [
        ...changes.flatMap((change) => changeRow(id, change, labelStart)),
        ...moreLine(id, labelStart + markWidth, moreChanges),
      ],
    },
  })
}

/**
 * The button at the end of an open chat's row, keyed `sessions-go-<id>`, that shows the chat in Orca, as clicking its
 * terminal does. It is the one that opens a change's page, in line with it, and disabled where Orca doesn't know the
 * chat's terminal, as for a sample chat. A closed chat has no terminal to show, and so no button.
 */
function goButton({ id, title, terminalId }: OpenChat): OrcaNode {
  return (
    <IconButton
      key={`sessions-go-${id}`}
      icon="open-external"
      label={`Open the session ${title}`}
      tooltip="Open session"
      size="xs"
      variant="ghost"
      onPress={() => {
        if (terminalId !== undefined) void goToChat(terminalId)
      }}
      {...(terminalId === undefined ? { disabled: true } : {})}
    />
  )
}

/** Where a chat's title starts, whose row starts `inset` in: after its chevron and its mark. */
const titleStart = (inset: number) => inset + slot + markWidth

/** The muted line that counts the `count` rows left out in its place, "4 more", `inset` in, or nothing for none. */
function moreLine(id: string, inset: number, count: number): OrcaNode[] {
  return count > 0
    ? [mutedLine(`sessions-more-${id}`, inset, `${count} more`)]
    : []
}

/** How many of the open chats the heading has a mark for: as many as fit beside "Sessions" in a panel 220px wide. */
const headingMarks = 6

/**
 * The end of the heading, keyed `sessions-status`, or nothing without an open chat: the marks of the first
 * `headingMarks`, in the order of their rows, so they show how the chats are doing while the footer is collapsed too,
 * and how many more are open, as "+2". Each mark has a box of its own, which keeps its place while it is out.
 */
function openStatus({ open, openCount }: Chats): OrcaNode {
  if (openCount === 0) return null
  const marks = open
    .slice(0, headingMarks)
    .map(({ id, status }) => boxedMark(`sessions-mark-${id}`, chatMark(status)))
  return (
    <Box
      key="sessions-status"
      direction="row"
      align="center"
      gap="xs"
      shrink={false}
    >
      {openCount > marks.length
        ? [...marks, muted(`+${openCount - marks.length}`)]
        : marks}
    </Box>
  )
}

/**
 * The room after the heading's marks, which puts the last one over the middle of the buttons that end the open chats'
 * rows (see `goButton`). None after "+2": that count ends at the edge, as that of "Earlier" does, and with the room
 * too, "Sessions" wouldn't fit in a panel 220px wide.
 */
function statusRoom({ openCount }: Chats): OrcaNode[] {
  return openCount > 0 && openCount <= headingMarks
    ? [indent((slot - boxedMarkWidth) / 2)]
    : []
}

/**
 * The rows under the heading, whose label starts at `labelStart` (see `treeNode`), as its children: why the last
 * read of the chats failed, if it did, and why Orca didn't show the chat last gone to (see `goToChat`), then the
 * open chats, each with its status and its button.
 */
function openRows(
  { chats, error }: { chats?: Chats; error: string },
  labelStart: number
): OrcaNode[] {
  const failed =
    error === ''
      ? []
      : [
          mutedLine(
            'sessions-failed',
            labelStart,
            `Couldn't read sessions: ${error}`
          ),
        ]
  const notShown = read(goError)
  if (notShown !== '')
    failed.push(
      mutedLine(
        'sessions-go-failed',
        labelStart,
        `Couldn't open the session: ${notShown}`
      )
    )
  if (!chats) return failed
  const inset = childInset(labelStart, 'chevron')
  const left = chats.openCount - chats.open.length
  const open = chats.open.flatMap((chat, i) => {
    return chatNode({
      chat,
      inset,
      mark: chatMark(chat.status),
      end: muted(statusWords[chat.status]),
      button: [goButton(chat)],
      last: left === 0 && i === chats.open.length - 1,
    })
  })
  return [...failed, ...open, ...moreLine('open', titleStart(inset), left)]
}

/**
 * The earlier chats, or nothing without any: a branch of their own after the open ones', not a child of the
 * heading, so it stays when that is collapsed. It ends with their count, starts collapsed, and each chat with how
 * long ago it was active.
 */
function earlierBranch({ earlier, earlierCount }: Chats): OrcaNode[] {
  if (earlierCount === 0) return []
  const open = read(footerChoice).earlier
  return treeNode({
    key: 'sessions-earlier',
    lead: {
      chevron: {
        key: 'sessions-earlier-toggle',
        open,
        label: `${open ? 'Hide' : 'Show'} earlier sessions`,
        onToggle: toggleEarlier,
      },
    },
    text: 'Earlier',
    trailing: <Box shrink={false}>{muted(`${earlierCount}`)}</Box>,
    children: {
      key: 'sessions-children-earlier',
      guideKey: 'sessions-guide-earlier',
      end: {
        key: 'sessions-end-earlier',
        spaceKey: 'sessions-end-space-earlier',
      },
      rows: ({ labelStart }) => {
        const inset = childInset(labelStart, 'chevron')
        const left = earlierCount - earlier.length
        return [
          ...earlier.flatMap((chat, i) =>
            chatNode({
              chat,
              inset,
              mark: { kind: 'bullet' },
              end: agoText(chat.activeAt),
              last: left === 0 && i === earlier.length - 1,
            })
          ),
          ...moreLine('earlier', titleStart(inset), left),
        ]
      },
    },
  })
}

/**
 * The Sessions footer, the last row of the tabs and change layouts, or nothing: before the chats were first read,
 * without a chat to list, and where there are no changes to read (see `shownChats`). Under a divider and the space
 * that follows one in the trees above stands "Sessions", its heading, which starts with the button that hides all
 * that is under it and ends with how the open chats are doing (see `openStatus`). That is two branches of a tree,
 * one after the other (see `treeNode`), each ending with a divider while it is open: the heading's own, with the
 * open chats (see `openRows`), and "Earlier", where there are earlier chats (see `earlierBranch`). Where there are
 * none, the heading's has no divider either, as nothing comes after it. The footer is as tall as they need, up to 40%
 * of the panel: past that all but the heading scrolls, in a box of its own.
 *
 * Keys: `sessions` for the footer, `sessions-divider` and `sessions-space` for what is above the heading,
 * `sessions-heading` and `sessions-toggle` for the heading and its button, `sessions-status` for the
 * heading's end, `sessions-rows` for the box that scrolls, `sessions-earlier` and `sessions-earlier-toggle`
 * for "Earlier" and its button, and, ending in `chats` for the heading's branch and `earlier` for the other,
 * `sessions-children-…` and `sessions-guide-…` for the box of a branch's rows and their guide, and
 * `sessions-end-…` and `sessions-end-space-…` for the divider under them.
 */
export function sessions(): OrcaNode[] {
  const { kind } = activeListState()
  const shown =
    kind === undefined || kind === 'changes'
      ? shownChats(read(dataSource) === 'sample')
      : null
  if (!shown) return []
  const { open } = read(footerChoice)
  const hasEarlier = shown.chats !== undefined && shown.chats.earlierCount > 0
  const tree = treeNode({
    key: 'sessions-heading',
    lead: {
      chevron: {
        key: 'sessions-toggle',
        open,
        label: `${open ? 'Hide' : 'Show'} sessions`,
        onToggle: toggleFooter,
      },
    },
    text: 'Sessions',
    trailing: shown.chats ? openStatus(shown.chats) : null,
    end: shown.chats ? statusRoom(shown.chats) : [],
    children: {
      key: 'sessions-children-chats',
      guideKey: 'sessions-guide-chats',
      ...(hasEarlier
        ? {
            end: {
              key: 'sessions-end-chats',
              spaceKey: 'sessions-end-space-chats',
            },
          }
        : {}),
      // Without a row of its own, it still hides and shows "Earlier".
      empty: false,
      rows: ({ labelStart }) => openRows(shown, labelStart),
    },
  })
  // The heading's row stays in place, and all that comes under it scrolls.
  const heading = tree.slice(0, 1)
  const under = [
    ...tree.slice(1),
    ...(open && shown.chats ? earlierBranch(shown.chats) : []),
  ]
  return [
    <Box key="sessions" shrink={false} maxHeight="40%" gap="none">
      {[
        <Separator key="sessions-divider" />,
        endDividerSpace('sessions-space'),
        ...heading,
        ...(under.length > 0
          ? [
              <Box key="sessions-rows" scroll="y" gap="none">
                {under}
              </Box>,
            ]
          : []),
      ]}
    </Box>,
  ]
}
