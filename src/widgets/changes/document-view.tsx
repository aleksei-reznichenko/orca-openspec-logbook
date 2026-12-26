import type { OrcaNode } from 'orca'
import { Box, IconButton, read, Text } from 'orca'
import type { ParsedDocument } from '../../entities/change'
import {
  changeKey,
  dataSource,
  documentOf,
  noteDocumentView,
  openDocument,
  openErrorOf,
} from '../../entities/change'
import type {
  Block,
  Change,
  DocumentId,
  Sectioned,
} from '../../shared/openspec'
import { documentFiles } from '../../shared/openspec'
import {
  mutedLine,
  openBranchNodes,
  prose,
  proseNodes,
  slot,
  treeNode,
} from '../../shared/ui'

/**
 * The most layout nodes a document may take, with everything in it open (see `partNodes`): one that would take
 * more is drawn whole by Orca's Markdown. With the rest of a page, about 150, and the longest Sessions footer, 2,061
 * (see `sessionsNodes`), it stays under the 5,000 that Orca takes. The largest of the 41 designs this was measured on
 * counts 2,130, the largest of the proposals 503, and the longest text that is shown at all (see `longestDocument`),
 * drawn whole, 659.
 */
const mostNodes = 2500

/** The names of a section's row and its button at most: Orca refuses a button's name over 1,024 characters. */
const longestTitle = 200

/** What a section's row, or another of a document, says on its one line, cut after `most`, where no panel is wide enough for it. */
export const oneLine = (text: string, most = longestTitle) =>
  text.length > most ? `${text.slice(0, most)}…` : text

/** A section of any document. What else one holds is for its own view to draw. */
type AnySection = { title: string; blocks: readonly Block[] }

/** What the parts that the views share have to know of a document's sections. */
export type SectionShape<Section> = {
  /** Whether a section holds nothing, so it can't open. */
  isEmpty: (section: Section) => boolean
  /** How many nodes a section draws at most with all of it open, as Orca counts a layout, besides its row and its blocks. */
  nodes: (section: Section) => number
}

/** How many items the lists of `blocks` have, those nested in another left out, also of a list that Orca's Markdown draws. */
export function listItems(blocks: readonly Block[]): number {
  return blocks.reduce(
    (sum, block) =>
      sum
      + (block.kind === 'list'
        ? block.items.length
        : block.kind === 'markdown'
          ? (block.items ?? 0)
          : 0),
    0
  )
}

/**
 * What a document draws at most with everything in it open, as Orca counts a layout, long texts by their length (see
 * `lengthNodes`): each section's row, 11 with its count, its guide and divider (`openBranchNodes`), its text
 * (see `proseNodes`), and what else its view draws in it.
 */
export function partNodes<Section extends AnySection>(
  { intro, sections }: Sectioned<Section>,
  { nodes }: SectionShape<Section>
): number {
  return sections.reduce(
    (sum, section) =>
      sum + 11 + openBranchNodes + proseNodes(section.blocks) + nodes(section),
    proseNodes(intro)
  )
}

/** A section of a document as its view shows it: its id, for the choice about it, whether it is open, and whether it is empty. */
export type ShownSection<Section> = {
  section: Section
  sectionId: string
  open: boolean
  empty: boolean
}

/**
 * The sections of a document of the change keyed `key`, in order: each with the id its choice is remembered by,
 * `<title>\n<index>` (the index among the sections of that title, from 0), whether it is open, as `choices` has it (by
 * the change's key and that id), or as every section starts, and whether it is empty, with nothing to open, and so
 * closed. Undefined for a document that Orca's Markdown draws whole, without rows: it has too many parts (see
 * `mostNodes`), or its text says so.
 */
export function shownSections<Section extends AnySection>({
  key,
  parsed,
  shape,
  choices,
}: {
  key: string
  parsed: Sectioned<Section>
  shape: SectionShape<Section>
  choices: Readonly<Record<string, boolean>>
}): ShownSection<Section>[] | undefined {
  if (parsed.whole || partNodes(parsed, shape) > mostNodes) return undefined
  /** How many sections of each title came before. */
  const titles = new Map<string, number>()
  return parsed.sections.map((section) => {
    const nth = titles.get(section.title) ?? 0
    titles.set(section.title, nth + 1)
    const sectionId = `${section.title}\n${nth}`
    const empty = shape.isEmpty(section)
    return {
      section,
      sectionId,
      open: !empty && (choices[`${key}\n${sectionId}`] ?? true),
      empty,
    }
  })
}

/** What `document` of the change keyed `key` is parsed to, or undefined while its view has none to draw. */
export function parsedOf<Id extends DocumentId>(
  key: string,
  document: Id
): ParsedDocument[Id] | undefined {
  const answer = documentOf(key, document)?.answer
  return answer?.kind === 'document' ? answer.parsed : undefined
}

/**
 * The button that opens the file of `document` of `change` in an editor tab of Orca, for the end of its Artifacts row
 * while that document's view shows, or null while there is no such file to open: before the first answer, and for a
 * change without the document. The sample changes have no files, so theirs is disabled. Its icon is the one of every
 * button that opens something, such as those that open a change's page from the lists: the tooltips, "Open" and
 * "Open file", tell the two apart.
 *
 * Key: `<id>-open-<document>-<change>`.
 */
export function openDocumentButton(
  id: string,
  change: Change,
  document: DocumentId
): OrcaNode {
  const key = changeKey(change)
  const known = documentOf(key, document)
  const hasFile = known?.answer
    ? known.answer.kind === 'document' || known.answer.kind === 'too-long'
    : known !== undefined && known.error !== ''
  if (!hasFile) return null
  return (
    <IconButton
      key={`${id}-open-${document}-${key}`}
      icon="open-external"
      label={`Open ${documentFiles[document]}`}
      tooltip="Open file"
      size="xs"
      variant="ghost"
      disabled={read(dataSource) === 'sample'}
      onPress={() => openDocument(key, document)}
    />
  )
}

/**
 * The view of `document` of `change`, under its Artifacts row, for reviewing it, as the rows of a tree
 * (see `treeNode`), drawn as the task groups are, with their insets (see `changeDetails`): a branch for each section,
 * titled as the file has it, with its number of items, as `count` gives it, muted, at the end of its row, open unless
 * the person collapsed it, which `choose` remembers, and disabled with nothing in it. What is under it, `rows` draws,
 * from where its title starts (`inset`), `at` naming the section in keys. Text before the first section comes above
 * the rows, from the left edge, and so does all of a document drawn whole (see `shownSections`).
 *
 * In its place a muted line, where a section's title would start, says that the document is being read, why it
 * can't be, that it is too long to show (see `longestDocument`) or that there is none yet. Over all of it, such a line
 * says why the last press couldn't open the file, and one why a later read failed, while what an earlier one found
 * still shows.
 *
 * Drawing it notes that it shows, so its document is read and kept current (see `refreshDocuments`).
 *
 * Keys: `<id>-<name>-<change>:<n>`, `<id>-<name>-chevron-…`, `<id>-<name>-count-…`, `<id>-<name>-children-…`,
 * `<id>-<name>-guide-…`, `<id>-<name>-end-…` and `<id>-<name>-end-space-…` for the nth section, from 1, its
 * chevron, its count and the parts of its open branch, and those of `rows`;
 * `<id>-<document>-intro-<change>` for the text before the sections, by block (see `prose`);
 * `<id>-<document>-whole-<change>` for a document drawn whole; `<id>-view-<change>` for the line in its place,
 * `<id>-<document>-open-error-<change>` for the line about the file, and `<id>-<document>-error-<change>` for the
 * one about a later read.
 */
export function documentView<Section extends AnySection>({
  id,
  change,
  document,
  name,
  parsed,
  sections,
  count,
  choose,
  rows,
}: {
  id: string
  change: Change
  document: DocumentId
  name: string
  parsed: Sectioned<Section> | undefined
  sections: readonly ShownSection<Section>[] | undefined
  count: (section: Section) => number
  choose: (sectionId: string, open: boolean) => void
  rows: (shown: {
    section: Section
    sectionId: string
    at: string
    inset: number
  }) => OrcaNode[]
}): OrcaNode[] {
  const key = changeKey(change)
  noteDocumentView(change, document)
  const openError = openErrorOf(key, document)
  const known = documentOf(key, document)
  const above = [
    ...(openError === ''
      ? []
      : [
          mutedLine(
            `${id}-${document}-open-error-${key}`,
            slot,
            `Couldn't open the ${document}: ${openError}`
          ),
        ]),
    ...(known?.answer && known.error !== ''
      ? [
          mutedLine(
            `${id}-${document}-error-${key}`,
            slot,
            `Couldn't read the ${document} again: ${known.error}`
          ),
        ]
      : []),
  ]
  const line = (text: string) => [
    ...above,
    mutedLine(`${id}-view-${key}`, slot, text),
  ]

  if (!known?.answer)
    return line(
      known?.error
        ? `Couldn't read the ${document}: ${known.error}`
        : `Reading the ${document}…`
    )
  if (known.answer.kind === 'too-long')
    return line(`The ${document} is too long to show here.`)
  if (!parsed) return line(`No ${document} yet.`)
  if (!sections) {
    const blocks = [{ kind: 'markdown' as const, content: parsed.text }]
    return [
      ...above,
      ...prose({ key: `${id}-${document}-whole-${key}`, blocks, inset: 0 }),
    ]
  }

  const branches = sections.flatMap(
    ({ section, sectionId, open, empty }, index) => {
      const at = `${key}:${index + 1}`
      const title = oneLine(section.title)
      const items = count(section)
      return treeNode({
        key: `${id}-${name}-${at}`,
        lead: {
          chevron: {
            key: `${id}-${name}-chevron-${at}`,
            open,
            label: `${open ? 'Collapse' : 'Expand'} ${title}`,
            onToggle: () => choose(sectionId, !open),
          },
        },
        text: title,
        ...(items === 0
          ? {}
          : {
              trailing: (
                <Box key={`${id}-${name}-count-${at}`} shrink={false}>
                  <Text size="xs" muted>
                    {`${items}`}
                  </Text>
                </Box>
              ),
            }),
        children: {
          key: `${id}-${name}-children-${at}`,
          guideKey: `${id}-${name}-guide-${at}`,
          end: {
            key: `${id}-${name}-end-${at}`,
            spaceKey: `${id}-${name}-end-space-${at}`,
          },
          empty,
          rows: ({ labelStart: inset }) =>
            rows({ section, sectionId, at, inset }),
        },
      })
    }
  )
  return [
    ...above,
    ...prose({
      key: `${id}-${document}-intro-${key}`,
      blocks: parsed.intro,
      inset: 0,
    }),
    ...branches,
  ]
}
