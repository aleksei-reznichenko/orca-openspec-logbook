import { assert, test } from 'orca/testing'
import { allText, ownFiles, shortBlock, wordsOf } from '../../testing'
import { parseDesign } from './design'
import type { Block } from './markdown'

/** A design's sections in short: each one's title and blocks, and its decisions, each as its title and blocks. */
const sectionsOf = (text: string) =>
  parseDesign(text).sections.map(({ title, blocks, decisions }) => ({
    title,
    blocks: blocks.map(shortBlock),
    ...(decisions === undefined
      ? {}
      : {
          decisions: decisions.map((decision) => [
            decision.title,
            ...decision.blocks.map(shortBlock),
          ]),
        }),
  }))

// change-page, "Design view"

test("splits a design at its sections, in the file's order, without the file's title", () => {
  const text =
    '# Design\n\n## Context\n\nSo far.\n\n## Goals / Non-Goals\n\n**Goals:**\n- One.\n\n## Decisions\n\n### A\n\nWhy.\n\n## Risks / Trade-offs\n\n- [Slow] → Fine.\n\n## Migration Plan\n\nNone.\n'
  assert.deepEqual(sectionsOf(text), [
    { title: 'Context', blocks: ['text: So far.'] },
    {
      title: 'Goals / Non-Goals',
      blocks: ['text: <b>Goals:</b>', { list: ['One.'] }],
    },
    { title: 'Decisions', blocks: [], decisions: [['A', 'text: Why.']] },
    { title: 'Risks / Trade-offs', blocks: [{ list: ['[Slow] → Fine.'] }] },
    { title: 'Migration Plan', blocks: ['text: None.'] },
  ])
  // "A design without sections"
  const { intro, sections } = parseDesign('# Design\n\nOne.\n\nTwo.\n')
  assert.deepEqual(
    [intro.map(shortBlock), sections],
    [['text: One.', 'text: Two.'], []]
  )
})

// change-page, "Decisions in a design"

test("reads each `###` heading under Decisions as a decision, in the file's order", () => {
  const text =
    '## Decisions\n\nTwo hold.\n\n### The worker reads the file\n\nOne.\n\nTwo.\n\n### One request for `both`\n\nThree.\n\n#### Rejected\n\n- *Alternative:* two.\n'
  assert.deepEqual(sectionsOf(text), [
    {
      title: 'Decisions',
      blocks: ['text: Two hold.'],
      decisions: [
        ['The worker reads the file', 'text: One.', 'text: Two.'],
        // "A heading inside a decision"
        [
          'One request for both',
          'text: Three.',
          'heading: Rejected',
          { list: ['<i>Alternative:</i> two.'] },
        ],
      ],
    },
  ])
  // In any case, and with nothing under a heading that the next one follows at once.
  assert.deepEqual(sectionsOf('## DECISIONS\n### A\n### **B**\nText.\n'), [
    {
      title: 'DECISIONS',
      blocks: [],
      decisions: [['A'], ['B', 'text: Text.']],
    },
  ])
})

test('reads no decision from a list, a code block or another section', () => {
  // "Decisions without headings"
  assert.deepEqual(sectionsOf('## Decisions\n\n- One.\n- Two.\n'), [
    { title: 'Decisions', blocks: [{ list: ['One.', 'Two.'] }] },
  ])
  // "A heading in another section"
  assert.deepEqual(
    sectionsOf(
      "## Context\n\n### Today's code\n\nIt works.\n\n## Decisions taken\n\n### A\n"
    ),
    [
      {
        title: 'Context',
        blocks: ["heading: Today's code", 'text: It works.'],
      },
      { title: 'Decisions taken', blocks: ['heading: A'] },
    ]
  )
  const [section] = parseDesign(
    '## Decisions\n\n### A\n\n```md\n### Not one\n```\n\n### B\n'
  ).sections
  assert.deepEqual(
    section?.decisions?.map(({ title }) => title),
    ['A', 'B']
  )
})

// The designs of this repository

/** The blocks of a design, those of its decisions in their place. */
const blocksOf = (text: string): Block[] => {
  const { intro, sections } = parseDesign(text)
  return [
    ...intro,
    ...sections.flatMap(({ blocks, decisions = [] }) => [
      ...blocks,
      ...decisions.flatMap((decision) => decision.blocks),
    ]),
  ]
}

test('loses no word of any design of this repository, and no decision', () => {
  const designs = ownFiles('design.md')
  assert.ok(designs.length >= 41, `${designs.length} designs`)
  for (const { name, text } of designs) {
    const { intro, sections } = parseDesign(text)
    const shown = sections.flatMap(({ title, blocks, decisions = [] }) => [
      title,
      allText(blocks),
      ...decisions.map(
        (decision) => `${decision.title}\n${allText(decision.blocks)}`
      ),
    ])
    const written = text.replace(/^# .*$/m, '')
    // Without the marks, as in "`Text`s", which shows as one word.
    const count = (some: string) =>
      [...wordsOf(some.replace(/`|\*/g, ''))].sort()
    assert.deepEqual(
      count([allText(intro), ...shown].join('\n')),
      count(written),
      name
    )
    const under =
      text.split(/^## /m).find((part) => /^decisions\n/i.test(part)) ?? ''
    // Without its code blocks, in which such a line is no heading.
    const headings =
      under.replace(/^```[\s\S]*?^```$/gm, '').match(/^### /gm) ?? []
    assert.equal(
      sections.flatMap(({ decisions = [] }) => decisions).length,
      headings.length,
      name
    )
  }
})

test("hands only tables, a quote and one paragraph of this repository's designs to Markdown", () => {
  // Those archived before this view was there.
  const before = ownFiles('design.md').filter(
    ({ name }) => name.startsWith('archive/') && name < 'archive/2026-12-27'
  )
  assert.ok(before.length >= 40, `${before.length} designs`)
  const left = before.flatMap(({ name, text }) =>
    blocksOf(text).flatMap((block) =>
      block.kind === 'markdown' ? [{ name, content: block.content }] : []
    )
  )
  const isTable = (content: string) => /^\|.*\|\n\|[ :|-]+\|\n/.test(content)
  const others = left.filter(
    ({ content }) => !isTable(content) && !/^> /.test(content)
  )
  assert.ok(
    left.length - others.length >= 20,
    `${left.length - others.length} tables and quotes`
  )
  // Code between two backticks, as it holds some itself.
  assert.deepEqual(
    others.map(({ name }) => name),
    ['archive/2026-12-25-show-proposal-view']
  )
  assert.match(
    others[0]?.content ?? '',
    /^In "Capabilities", an item of the form `` `name`: text ``/
  )
})
