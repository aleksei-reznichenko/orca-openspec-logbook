// What the views of a change's documents share (src/widgets/changes/document-view.tsx): how much of a layout one takes.

import type { TestPanel } from 'orca/testing'
import { assert, test } from 'orca/testing'
import type { DocumentId } from '../../shared/openspec'
import { parseDesign, parseProposal } from '../../shared/openspec'
import type { Beat, DocumentsWorktree } from '../../testing'
import {
  change,
  documentRequests,
  group,
  landed,
  layoutSize,
  mostChats,
  mountDocuments,
  nextRead,
  nodes,
  ownFiles,
  pressEntry,
  showDocument,
  sizeOf,
  task,
  withDocuments,
} from '../../testing'
import { designShape } from './design-view'
import { partNodes } from './document-view'
import { proposalShape } from './proposal-view'
import { mostInLayout } from './room'

/** What `text` counts as, as `document` of a change. */
const counted = (document: DocumentId, text: string) =>
  document === 'design'
    ? partNodes(parseDesign(text), designShape)
    : partNodes(parseProposal(text), proposalShape)

/** Shows `text` as `document` of the change "first", with all of it open. */
async function mountOpen({
  document,
  text,
  beat,
  longestFooter = false,
}: {
  document: DocumentId
  text: string
  beat: Beat
  longestFooter?: boolean
}) {
  const names = ['first', 'second', 'third']
  const worktree: DocumentsWorktree = {
    changes: names.map((name) => ({
      ...change(name, [group('1. Work', task('1.1', true))]),
      busyMs: 600_000,
    })),
    archive: [],
    proposals: document === 'proposal' ? { first: text } : {},
    designs: document === 'design' ? { first: text } : {},
    ...(longestFooter ? { chats: mostChats(names) } : {}),
  }
  // The footer's rows draw the most while rows show the times.
  const panel = await mountDocuments(worktree, {
    plugin: { dataSource: 'worktree', rowAmount: 'time' },
  })
  const { view } = panel
  await showDocument(view, { key: 'first', document, beat })
  // A proposal starts with all of it open, as does a design without decisions.
  const toggle = view.find({ testId: 'change-page-design-rows-first' })
  if (toggle?.props.tooltip === 'Expand all')
    await view.press({ testId: 'change-page-design-rows-first' })
  if (longestFooter) await view.press({ testId: 'sessions-earlier-toggle' })
  return { ...panel, worktree }
}

/** The nodes that the document of the change "first" takes: its sections, their open branches and the text around them. */
function drawnNodes(view: TestPanel): number {
  const part =
    /^change-page-(?:design-|proposal-)?(?:section|section-children|intro|whole)-first:/
  return nodes(view)
    .filter(({ key }) => part.test(key ?? ''))
    .reduce((sum, node) => sum + sizeOf(node), 0)
}

const isWhole = (view: TestPanel) =>
  nodes(view).some(({ key }) => /-whole-first/.test(key ?? ''))

for (const document of ['proposal', 'design'] as const) {
  test(`counts at least the nodes that each ${document} of this repository draws with all of it open, and draws it in rows`, async () => {
    await withDocuments(async (beat) => {
      for (const { name, text } of ownFiles(`${document}.md`)) {
        const { view } = await mountOpen({ document, text, beat })
        const [most, drawn] = [counted(document, text), drawnNodes(view)]
        assert.equal(isWhole(view), false, `${name}: ${most}`)
        assert.ok(
          drawn > 20 && most >= drawn,
          `${name}: ${most} counted, ${drawn} drawn`
        )
        // Not much more, or a file that fits would be drawn whole.
        assert.ok(
          most <= drawn * 1.35 + 40,
          `${name}: ${most} counted, ${drawn} drawn`
        )
      }
    })
  })

  // change-page, "A design of many parts" and "A proposal of many parts"

  test(`fits the largest ${document} of this repository, all of it open, over the longest Sessions footer`, async () => {
    await withDocuments(async (beat) => {
      const sizes = ownFiles(`${document}.md`).map(({ text }) => ({
        text,
        most: counted(document, text),
      }))
      const [largest] = sizes.sort((a, b) => b.most - a.most)
      const { view } = await mountOpen({
        document,
        text: largest?.text ?? '',
        beat,
        longestFooter: true,
      })
      const footer = nodes(view).find(({ key }) => key === 'sessions')
      assert.ok(
        footer && sizeOf(footer) >= 2030,
        `${footer && sizeOf(footer)} for the footer`
      )
      assert.equal(isWhole(view), false)
      assert.ok(layoutSize(view) <= mostInLayout, `${layoutSize(view)} in all`)
    })
  })

  test(`draws a ${document} of 2,000 items whole, over the longest Sessions footer, and goes on updating`, async () => {
    await withDocuments(async (beat) => {
      const items = Array.from(
        { length: 2000 },
        (_, n) => `- Item ${n + 1}`
      ).join('\n')
      const text = `## Decisions\n\n${items}\n`
      const { view, host, worktree } = await mountOpen({
        document,
        text,
        beat,
        longestFooter: true,
      })
      assert.equal(isWhole(view), true)
      assert.deepEqual(
        view.findAll({ type: 'Markdown' }).map(({ props }) => props.content),
        [text.trim()]
      )
      assert.ok(layoutSize(view) <= mostInLayout, `${layoutSize(view)} in all`)
      // Its next edit shows.
      worktree[document === 'design' ? 'designs' : 'proposals'] = {
        first: '## Why\n\nText.\n',
      }
      worktree.changes = worktree.changes.map((item) => ({
        ...item,
        lastModified: '2027-01-01T00:00:00.000Z',
      }))
      await nextRead(view, beat)
      await landed(view)
      assert.equal(isWhole(view), false)
      assert.equal(documentRequests(host, { document }).length, 2)
      await pressEntry(view, 'first', 'tasks')
      assert.ok(view.find({ testId: 'change-page-group-first:1' }))
    })
  })
}

test('takes no more than a page and the longest footer leave, whatever a document holds', async () => {
  // Of the largest count that is still drawn in rows, one item more and it is drawn whole.
  await withDocuments(async (beat) => {
    const list = (count: number) =>
      `## Decisions\n\n### One\n\n${'- *A* `b` c\n'.repeat(count)}`
    let count = 1
    while (counted('design', list(count + 1)) <= 2500) count++
    const { view } = await mountOpen({
      document: 'design',
      text: list(count),
      beat,
      longestFooter: true,
    })
    assert.equal(isWhole(view), false)
    assert.ok(
      layoutSize(view) > 4000 && layoutSize(view) <= mostInLayout,
      `${layoutSize(view)} in all`
    )
    const { view: over } = await mountOpen({
      document: 'design',
      text: list(count + 1),
      beat,
    })
    assert.equal(isWhole(over), true)
  })
})
