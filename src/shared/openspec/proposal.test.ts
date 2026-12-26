import { assert, test } from 'orca/testing'
import { allText, ownFiles, shortBlock, wordsOf } from '../../testing'
import type { Block } from './markdown'
import { parseProposal } from './proposal'

// change-page, "Capabilities in a proposal"

/** The capabilities and the other blocks of a "Capabilities" section that holds `text`, in short. */
function capabilitiesOf(text: string): {
  capabilities: unknown[]
  blocks: unknown[]
} {
  const section = parseProposal(`## Capabilities\n\n${text}\n\n## Impact\n`)
    .sections[0]
  return {
    capabilities: (section?.capabilities ?? []).map(
      ({ name, change, about }) => [name, change, ...about.map(shortBlock)]
    ),
    blocks: (section?.blocks ?? []).map(shortBlock),
  }
}

test("reads the capabilities under the two headings, in the file's order", () => {
  const text =
    '### New Capabilities\n- `sessions`: the footer that lists\n  the sessions\n\n### Modified Capabilities\n- `change-list`: a new requirement for the goal\n- `panel-data`:\n  - **"Reading".**\n  - `one` more\n- `ui/about`'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [
      ['sessions', 'new', 'text: the footer that lists the sessions'],
      ['change-list', 'modified', 'text: a new requirement for the goal'],
      [
        'panel-data',
        'modified',
        { list: ['<b>"Reading".</b>', '<c>one</c> more'] },
      ],
      ['ui/about', 'modified'],
    ],
    blocks: [],
  })
  assert.equal(
    parseProposal('## Why\n').sections[0]?.capabilities,
    undefined,
    'no other section has any'
  )
})

test('reads a name in bold, or before a dash or a bracket, and leaves other items where they are', () => {
  const text =
    '### New Capabilities\n* **`a`**: one\n* **`b`:** two\n* `c` - three\n* `d` — four\n* `e` (five)\n* `f` and `g`: not one\n  - under it\n* Plain: neither'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [
      ['a', 'new', 'text: one'],
      ['b', 'new', 'text: two'],
      ['c', 'new', 'text: three'],
      ['d', 'new', 'text: four'],
      ['e', 'new', 'text: (five)'],
    ],
    blocks: [
      'heading: New Capabilities',
      {
        list: [
          ['<c>f</c> and <c>g</c>: not one', { list: ['under it'] }],
          'Plain: neither',
        ],
      },
    ],
  })
})

test('reads a name without marks, or in bold, where it is written as names are', () => {
  const text =
    '### New Capabilities\n- user-auth: people sign in\n- **billing**: invoices\n- **ui/about:** a page\n- sessions\n- chats - open ones\n\n### Modified Capabilities\n- api2 (all of it)'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [
      ['user-auth', 'new', 'text: people sign in'],
      ['billing', 'new', 'text: invoices'],
      ['ui/about', 'new', 'text: a page'],
      ['sessions', 'new'],
      ['chats', 'new', 'text: open ones'],
      ['api2', 'modified', 'text: (all of it)'],
    ],
    blocks: [],
  })
  // Not a name: a sentence, a remark, bold text left open.
  for (const other of [
    'people sign in: yes',
    'note: later',
    'none: no change',
    '**auth: people',
    'Billing: invoices',
  ])
    assert.deepEqual(
      capabilitiesOf(`### New Capabilities\n- ${other}`).capabilities,
      [],
      other
    )
})

test('keeps the heading over what is left under it, so its kind shows', () => {
  const text =
    '### New Capabilities\n1. `a`: one\n\n### Modified Capabilities\n- [b](specs/b/spec.md): two\n- `c`: three\n\nBoth change.'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [['c', 'modified', 'text: three']],
    blocks: [
      'heading: New Capabilities',
      { list: ['<c>a</c>: one'], start: 1 },
      'heading: Modified Capabilities',
      { markdown: '- [b](specs/b/spec.md): two', items: 1 },
      'text: Both change.',
    ],
  })
})

test('reads each capability on its own, so a link in one costs no other its row', () => {
  const text =
    '### Modified Capabilities\n- `a`: see [this](x)\n  - under it\n- `b`: two'
  assert.deepEqual(capabilitiesOf(text).capabilities, [
    ['a', 'modified', { markdown: 'see [this](x)' }, { list: ['under it'] }],
    ['b', 'modified', 'text: two'],
  ])
})

test('keeps what else the section says, under other headings too', () => {
  const text =
    'Before.\n\n### New Capabilities\n\n```\n- `x`: code\n```\n\n### Removed `old` Capabilities\n- `gone`: it goes'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [],
    blocks: [
      'text: Before.',
      'heading: New Capabilities',
      { code: '- `x`: code' },
      'heading: Removed <c>old</c> Capabilities',
      { list: ['<c>gone</c>: it goes'] },
    ],
  })
})

// change-page, "Kinds of capability a proposal has none of"

test('leaves out "None" alone, and keeps a reason', () => {
  const none = (first: string, second: string) =>
    capabilitiesOf(
      `### New Capabilities\n${first}\n\n### Modified Capabilities\n${second}`
    )
  assert.deepEqual(none('None.', '- `a`: one'), {
    capabilities: [['a', 'modified', 'text: one']],
    blocks: [],
  })
  assert.deepEqual(
    none(
      'None.',
      'None. No requirement changes, so the change sets `skip_specs`.'
    ),
    {
      capabilities: [],
      blocks: [
        'text: None. No requirement changes, so the change sets <c>skip_specs</c>.',
      ],
    }
  )
  for (const nothing of [
    'None',
    'none.',
    '_None._',
    '**None.**',
    '(none)',
    '- None.',
    '<!-- nothing -->',
    '',
  ])
    assert.deepEqual(
      none(nothing, 'None.'),
      { capabilities: [], blocks: [] },
      nothing
    )
})

// The proposals of this repository

test('loses no word of any proposal of this repository, and no capability', () => {
  const proposals = ownFiles('proposal.md')
  assert.ok(proposals.length >= 38, `${proposals.length} proposals`)
  for (const { name, text } of proposals) {
    const { intro, sections } = parseProposal(text)
    // As the parser does: a section's capabilities first, then what else it says.
    const shown = sections.flatMap(({ title, blocks, capabilities = [] }) => [
      title,
      ...capabilities.map(
        (capability) => `${capability.name} ${allText(capability.about)}`
      ),
      allText(blocks),
    ])
    const written = text
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/^# .*$/m, '')
      .replace(/^### (?:New|Modified) Capabilities$/gm, '')
      .replace(/^None\.$/gm, '')
      // Marks go, as in "`await`s", which shows as one word.
      .replace(/`|\*\*/g, '')
    const count = (words: string[]) => [...words].sort()
    assert.deepEqual(
      count(wordsOf([allText(intro), ...shown].join('\n'))),
      count(wordsOf(written)),
      name
    )
    const named = [
      ...(
        text.split(/^## /m).find((part) => part.startsWith('Capabilities'))
        ?? ''
      ).matchAll(/^- `([^`]+)`/gm),
    ]
    assert.deepEqual(
      sections.flatMap(({ capabilities = [] }) =>
        capabilities.map((capability) => capability.name)
      ),
      named.map((match) => match[1]),
      name
    )
  }
})

test('draws every proposal archived before this view without Markdown', () => {
  const hasMarkdown = (blocks: readonly Block[]): boolean =>
    blocks.some(
      (block) =>
        block.kind === 'markdown'
        || (block.kind === 'list'
          && block.items.some((item) => hasMarkdown(item.under)))
    )
  // The view's own change, by its folder's name: others were archived later on the same day.
  const view = 'archive/2026-12-25-show-proposal-view'
  const before = ownFiles('proposal.md').filter(
    ({ name }) => name.startsWith('archive/') && name < view
  )
  assert.equal(before.length, 38)
  for (const { name, text } of before) {
    const { intro, sections } = parseProposal(text)
    const blocks = sections.flatMap((section) => [
      ...section.blocks,
      ...(section.capabilities ?? []).flatMap((capability) => capability.about),
    ])
    assert.equal(hasMarkdown([...intro, ...blocks]), false, name)
  }
})
