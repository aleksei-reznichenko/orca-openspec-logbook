// The panel <-> worker contract, declared once: src/panel.tsx asks and src/worker.ts answers.
import type { Change } from './change'
import type { TimingBreakdown } from './timing'

/**
 * What the panel may say when it asks for a list of changes, the active ones or the archived ones.
 * The worker reads anything else, such as a `have` that isn't text, as not said.
 */
export type ListInput = {
  /**
   * The `version` of the list the panel holds. When the worker would send that very list again, it
   * answers `unchanged` in its place (see `Unchanged`).
   */
  have?: string
  /** Reads the list afresh, past what the worker remembers of it, as Refresh does: the answer is never `unchanged`. */
  fresh?: true
}

/**
 * The worker's answer to a request that named the list it would send again (see `ListInput.have`):
 * nothing changed, so the panel keeps the list it holds.
 */
export type Unchanged = { kind: 'unchanged' }

/**
 * Which workspace the worker read for: the id of the one Orca's context named as the request arrived, or
 * `null` when it named none, or one without an id. Each answer of `openspec.changes`, `openspec.archive`,
 * `openspec.timing`, `openspec.document`, `openspec.chats` and `openspec.note` carries it, as Orca may focus another
 * workspace while the panel's read is on its way, and tell the panel only later. An answer without it, as a test may write it, names no workspace.
 */
export type ForWorkspace = { workspaceId?: string | null }

/**
 * The focused workspace's note: the first paragraph of its Notes field in Orca, on one line, as it is written. Empty
 * for a workspace without one, and also where the worker can't ask: none focused, or one on another host.
 */
export type NoteAnswer = { note: string }

/** What the worker found in the worktree focused in Orca. */
export type ChangesAnswer =
  /**
   * The changes in `<worktree>/openspec/changes`, newest first; none when that folder is missing.
   * `version` names this list for as long as the worker that sent it runs: two answers carry the same
   * one only when they hold the same changes, unchanged, in the same order. An answer without one, as
   * a test may write it, names no list.
   */
  | { kind: 'changes'; changes: Change[]; version?: string }
  /** No workspace is focused, or `workspace.list` has no row for it. */
  | { kind: 'no-worktree' }
  /** The worktree has no `openspec` folder. */
  | { kind: 'no-openspec' }
  /** The worktree is on another host (`ssh:…`, `runtime:…`), which the worker can't read. */
  | { kind: 'remote' }

/** What the worker found in that worktree's archive. */
export type ArchiveAnswer =
  /**
   * The changes in `<worktree>/openspec/changes/archive`, newest first, and how many older ones were
   * left out, as one answer holds only so many (see `readArchive` in src/openspec-reader/scan.ts).
   * `version` names this list, with its `older`, as it does the active changes'.
   */
  | { kind: 'changes'; changes: Change[]; older: number; version?: string }
  /** Nowhere to read from, for the same reasons as the active changes. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/** What the worker found of one change's time in that worktree. */
export type TimingAnswer =
  /** The change's time split by phase and item, from its `timing.jsonl` (see `timingBreakdown`). */
  | { kind: 'timing'; breakdown: TimingBreakdown }
  /** The worktree holds no change of that key, or the change has no log with a timed event. */
  | { kind: 'no-log' }
  /** Nowhere to read from, for the same reasons as the active changes. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/**
 * The files of a change that the panel can have read or opened, its documents: each one's name in the change's folder.
 * The panel names one of the two, never a path.
 */
export const documentFiles = {
  proposal: 'proposal.md',
  design: 'design.md',
} as const

/** Names one of a change's documents, as its artifact is named too. */
export type DocumentId = keyof typeof documentFiles

/** Whether `value`, from anywhere, names a document. */
export const isDocumentId = (value: unknown): value is DocumentId =>
  typeof value === 'string' && Object.hasOwn(documentFiles, value)

/**
 * How many characters of a document an answer holds at most: what one `Markdown` of Orca's takes, as a document
 * of many parts is drawn by one.
 */
export const longestDocument = 65_536

/** What the worker found of one of a change's documents in that worktree. */
export type DocumentAnswer =
  /** The document's text. The panel parses it (see `parseProposal`). */
  | { kind: 'document'; text: string }
  /** The text is longer than `longestDocument`. */
  | { kind: 'too-long' }
  /** The worktree holds no change of that key, or the change has no such file. */
  | { kind: 'no-document' }
  /** Nowhere to read from, for the same reasons as the active changes. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/** What the footer shows of any chat with a coding agent. */
type Chat = {
  /** Names the chat among those of one answer: its agent's session id, where Orca knows it. */
  id: string
  /** Its title, or its agent's name while it has none. */
  title: string
  /**
   * The changes it worked on, those whose `timing.jsonl` has a line of its session, by their keys: a folder's
   * name, after `archive/` for an archived change. The one it logged on last comes first, and at most
   * `chatLimits.changes` are named.
   */
  changes: string[]
  /** How many more it worked on. */
  moreChanges: number
}

/** How an open chat is doing: its agent works, waits for the person, or is done with its turn. */
export type ChatStatus = 'working' | 'needs-you' | 'idle'

/** The state of a chat's agent, as Orca names it. */
export type AgentState = 'working' | 'blocked' | 'waiting' | 'done'

/** How a chat is doing, by its agent's state: `blocked` and `waiting` both mean that it needs the person. */
export const chatStatuses: Readonly<Record<AgentState, ChatStatus>> = {
  working: 'working',
  blocked: 'needs-you',
  waiting: 'needs-you',
  done: 'idle',
}

/** A chat open in Orca, with the id of its terminal, for `openspec.focusChat`, where Orca knows it. */
export type OpenChat = Chat & { status: ChatStatus; terminalId?: string }

/** A closed chat that worked on a change, last active at `activeAt`, in milliseconds since the epoch. */
export type EarlierChat = Chat & { activeAt: number }

/** The most of each that an answer lists: open chats, earlier ones, and the changes of one chat. */
export const chatLimits = { open: 10, earlier: 10, changes: 3 }

/** What the worker found of the chats in that worktree. */
export type ChatsAnswer =
  | {
      kind: 'chats'
      /** The open chats: first those that need the person, then those working, then the idle ones. */
      open: OpenChat[]
      /** How many chats are open, and how many of them need the person, those left out of `open` too. */
      openCount: number
      needYou: number
      /** The closed chats that worked on a change, the latest active first. */
      earlier: EarlierChat[]
      /** How many of those there are, those left out of `earlier` too. */
      earlierCount: number
    }
  /** Nowhere to read changes from, for the same reasons as the active changes: the footer then lists no chat. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/**
 * Whether the panel draws its developer tools: while `pnpm run dev` runs (see scripts/dev.mjs), and the
 * version of the plugin that runs, from its `orca-plugin.json`. A test may leave the version out.
 */
export type ModeAnswer = { dev: boolean; version?: string }

/** The two plugins of a release: this one, in Orca, and its timing hook, in Claude Code. */
export type Installable = 'plugin' | 'hook'

/**
 * Where the copy of the plugin that runs comes from: loaded from a folder with `orca plugin dev`, or
 * installed from a folder, a catalog of Orca's or its Git URL, or, where Orca's list doesn't say, unknown.
 */
export type PluginOrigin =
  'development' | 'folder' | 'catalog' | 'git' | 'unknown'

/** The timing hook, as Claude Code has it for the focused worktree. */
export type HookState =
  | { kind: 'installed'; version: string }
  /** Installed for the person, and turned off in Claude Code. */
  | { kind: 'off'; version: string }
  | { kind: 'missing' }
  /** Claude Code isn't on this machine, or nowhere the worker finds it. */
  | { kind: 'no-claude' }
  /** Claude Code's list couldn't be read. */
  | { kind: 'unknown'; message: string }

/** What the worker found of both plugins' versions. */
export type VersionsAnswer = {
  origin: PluginOrigin
  hook: HookState
  /**
   * The command lines, in order, that `openspec.install` would run now for each of the two: to update the
   * plugin or the hook, or to install the hook. Without Claude Code, those of the hook are for the person to
   * run by hand. None where there is nothing to run, as for a copy that wasn't installed from its Git URL.
   */
  commands: { [I in Installable]: string[] }
  /** The latest release's version, such as "0.5.0", or `null` when GitHub couldn't be asked. */
  latest: string | null
}

/** How an installation or an update ended. */
export type InstallAnswer =
  | { kind: 'done' }
  /** The update asks for more access than the person approved: only they can let it in, in Orca's settings. */
  | { kind: 'needs-approval' }
  /** It failed, with the reason the command gave. */
  | { kind: 'failed'; message: string }

declare module 'orca' {
  interface PluginRequests {
    /**
     * Reads the active changes of the worktree focused in Orca. With the version of the list the panel
     * holds, the answer may be `unchanged` (see `ListInput`).
     */
    'openspec.changes': {
      input: ListInput | undefined
      output: (ChangesAnswer | Unchanged) & ForWorkspace
    }
    /**
     * Reads its archived changes, as `openspec.changes` reads the active ones. A request of its own,
     * so a long archive can't hold the active ones back.
     */
    'openspec.archive': {
      input: ListInput | undefined
      output: (ArchiveAnswer | Unchanged) & ForWorkspace
    }
    /**
     * Reads one change's time, by its key: its folder's name, or `archive/` and its folder's name for an
     * archived change. A request of its own, as only the Spent views that show need it.
     */
    'openspec.timing': {
      input: { key: string }
      output: TimingAnswer & ForWorkspace
    }
    /**
     * Reads one of a change's documents, by the same key. A request of its own, as only the view that shows it needs
     * it. It fails for a `document` other than those of `documentFiles`.
     */
    'openspec.document': {
      input: { key: string; document: DocumentId }
      output: DocumentAnswer & ForWorkspace
    }
    /**
     * Opens a document of a change, by the same key, in an editor tab of Orca, on the person's press. It
     * fails, with a reason to show, when there is no such file or Orca can't open it, and when Orca has focused
     * another workspace than `workspaceId`, the one the panel shows, where it knows that one's id.
     */
    'openspec.openDocument': {
      input: { key: string; document: DocumentId; workspaceId?: string }
      output: { opened: true }
    }
    /**
     * Reads the worktree's chats, open and closed, from Orca, each with the changes it worked on. A request of
     * its own, so the changes never wait for Orca's lists, or fail with them.
     */
    'openspec.chats': { output: ChatsAnswer & ForWorkspace }
    /**
     * Shows an open chat in Orca, on the person's press, as clicking its terminal does. `focused` is false when the
     * person has gone elsewhere meanwhile.
     */
    'openspec.focusChat': {
      input: { terminalId: string }
      output: { focused: boolean }
    }
    /**
     * Reads the focused workspace's note from Orca. A request of its own, so nothing waits for Orca's CLI, which it
     * takes, or fails with it. It fails, with a reason that holds nothing of the note, when the CLI can't give it.
     */
    'openspec.note': { output: NoteAnswer & ForWorkspace }
    /** Whether the panel draws its developer tools: while `pnpm run dev` runs (see `readMode`), and the plugin's version. */
    'openspec.mode': { output: ModeAnswer }
    /** Finds out which versions are installed, and asks GitHub for the latest release. It changes nothing. */
    'openspec.versions': { output: VersionsAnswer }
    /**
     * Installs or updates one of the two plugins, on the person's press. An update of the plugin itself
     * stops the worker, so its request then gets no answer.
     */
    'openspec.install': { input: Installable; output: InstallAnswer }
  }
}
