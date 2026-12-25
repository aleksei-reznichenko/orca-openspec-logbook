import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { assert, test } from 'orca/testing'
import type { Block, ListItem, Span } from './proposal'
import { parseProposal } from './proposal'
import { longestProposal } from './protocol'

/** Spans in short: bold text in `<b>`, code in `<c>`. */
function shortSpans(spans: readonly Span[]): string {
  return spans
    .map(({ text, bold, code }) => {
      const inner = code ? `<c>${text}</c>` : text
      return bold ? `<b>${inner}</b>` : inner
    })
    .join('')
}

/** An item in short: its text, or an array of its text and what is under it. */
const shortItem = ({ spans, under }: ListItem): unknown =>
  under.length === 0 ? shortSpans(spans) : [shortSpans(spans), ...under.map(short)]

/** A block in short: `text: …`, `heading: …`, `{ list }`, or `{ markdown }` with its items where it is a list. */
function short(block: Block): unknown {
  if (block.kind === 'list') return { list: block.items.map(shortItem) }
  if (block.kind !== 'markdown') return `${block.kind}: ${shortSpans(block.spans)}`
  return block.items === undefined ? { markdown: block.content } : { markdown: block.content, items: block.items }
}

/** The blocks of a section that holds `text`, in short. */
function blocksOf(text: string): unknown[] {
  const { sections } = parseProposal(`## Why\n\n${text}\n`)
  assert.equal(sections.length, 1, 'one section')
  return (sections[0]?.blocks ?? []).map(short)
}

/** The titles of a proposal's sections, each with its blocks in short. */
const sectionsOf = (text: string) =>
  parseProposal(text).sections.map(({ title, blocks }) => [title, ...blocks.map(short)])

// change-page, "Proposal view"

test("splits a proposal at its sections, in the file's order, without the file's title", () => {
  const text =
    '# Proposal\n\n## Why\n\nA reason.\n\n## What Changes\n\n- One.\n\n## Impact\n\nNone.\n\n## Rollout\n\nLater.\n'
  assert.deepEqual(sectionsOf(text), [
    ['Why', 'text: A reason.'],
    ['What Changes', { list: ['One.'] }],
    ['Impact', 'text: None.'],
    ['Rollout', 'text: Later.'],
  ])
  assert.deepEqual(parseProposal(text).intro, [])
  assert.deepEqual(sectionsOf(text.replaceAll('\n', '\r\n')), sectionsOf(text), 'with the line ends of Windows')
})

test('keeps what comes before the first section, or all of a proposal without one', () => {
  assert.deepEqual(parseProposal('# Proposal\n\nFirst.\n\nSecond.\n'), {
    intro: [
      { kind: 'text', spans: [{ text: 'First.' }] },
      { kind: 'text', spans: [{ text: 'Second.' }] },
    ],
    sections: [],
    text: 'First.\n\nSecond.',
    whole: false,
  })
  const { intro, sections } = parseProposal('Before.\n\n# Title\n\nAfter.\n\n## Why\n\nA reason.\n')
  assert.deepEqual([intro.map(short), sections.length], [['text: Before.', 'text: After.'], 1])
  assert.deepEqual(parseProposal(''), { intro: [], sections: [], text: '', whole: false })
})

test('gives the whole text too, without its title and its comments', () => {
  const text =
    '# Proposal\n\n## Why\n<!-- Explain -->\nA [reason][1].\n\n### More ###\n\n## Impact\n\n- `a`\n\n[1]: https://x.y\n'
  assert.equal(parseProposal(text).text, '## Why\n\nA [reason](https://x.y).\n\n### More ###\n\n## Impact\n\n- `a`')
})

test('takes no line of a code block for a heading, a comment or an item', () => {
  for (const fence of ['```', '````', '~~~']) {
    const code = `${fence}md\n## Not a section\n<!-- kept -->\n- not an item\n${fence}`
    assert.deepEqual(sectionsOf(`## Impact\n\n${code}\n\nAfter.\n\n## Next\n`), [
      ['Impact', { markdown: code }, 'text: After.'],
      ['Next'],
    ])
  }
  // A shorter fence inside a longer one closes nothing.
  const nested = '````md\n```\n## Not a section\n```\n````'
  assert.deepEqual(sectionsOf(`## Impact\n\n${nested}\n`), [['Impact', { markdown: nested }]])
  // Nor does a code block of a list's item let its lines out.
  const inItem = '- Run:\n\n  ```bash\n  ## a comment\n  ```\n\n- Then stop.'
  assert.deepEqual(sectionsOf(`## Impact\n\n${inItem}\n`), [['Impact', { markdown: inItem, items: 2 }]])
})

test("leaves HTML comments out, over several lines too, and keeps an empty section's title", () => {
  const text =
    '## Why\n\n<!-- Explain\n\n## the motivation\n-->\n\n## Impact\n\nA <!-- quiet --> word.<!-- b --> <!-- c -->\n'
  assert.deepEqual(sectionsOf(text), [['Why'], ['Impact', 'text: A  word.']])
  assert.deepEqual(blocksOf('One <!-- a\nb --> two.'), ['text: One  two.'])
  // In inline code, or never closed, it is text.
  assert.deepEqual(blocksOf('The `<!-- x -->` of a <!-- file.'), ['text: The <c><!-- x --></c> of a <!-- file.'])
  // One that starts a list's item goes on over blank lines too.
  assert.deepEqual(blocksOf('- a\n- <!-- b\n\n  c -->\n- d'), [{ list: ['a', '', 'd'] }])
})

test("ends a comment that starts inside a paragraph with the paragraph, so a sentence's sign takes nothing else away", () => {
  const arrow = '\n\n## Impact\n\nA --> B\n'
  const impact = ['Impact', 'text: A --> B']
  assert.deepEqual(sectionsOf(`## A\n\nEach <!-- marker${arrow}`), [['A', 'text: Each <!-- marker'], impact])
  const diagram = '```mermaid\nA --> B\n```'
  assert.deepEqual(sectionsOf(`## A\n\nEach <!-- marker\n\n${diagram}\n`), [
    ['A', 'text: Each <!-- marker', { markdown: diagram }],
  ])
  for (const next of ['### More', '- An item', '    - A nested one', '> A quote', diagram]) {
    const [first] = blocksOf(`Each <!-- marker\n${next}\n\nA --> B`)
    assert.notEqual(first, undefined, next)
    assert.ok(JSON.stringify(blocksOf(`Each <!-- marker\n${next}\n\nA --> B`)).includes('A --> B'), next)
    assert.ok(JSON.stringify(first).includes('Each <!-- marker'), next)
  }
  // An escaped sign starts none, and neither does one in inline code that spans two lines.
  assert.deepEqual(sectionsOf(`## A\n\nEach \\<!-- marker --> too${arrow}`), [
    ['A', { markdown: 'Each \\<!-- marker --> too' }],
    impact,
  ])
  assert.deepEqual(blocksOf('Some `code\n<b <!-- c` and --> d.'), ['text: Some <c>code <b <!-- c</c> and --> d.'])
})

test('reads a text full of the signs of comments and code at once', () => {
  const start = performance.now()
  for (const sign of ['<!-- ', '<!--\n', 'a <!-- b\n', '<!-- --> ', '`<!--', '`` ` ', '[a]: b\n', '[a][b] '])
    parseProposal(`## A\n\n${sign.repeat(65_536 / sign.length)}`)
  assert.ok(performance.now() - start < 5000, `${performance.now() - start} ms`)
})

test("gives a section's title without marks, and takes no other line for one", () => {
  const text = '##Not one\n\n## What **Changes** in `x` ##\n\n    ## code\n\n### Under it\n\n# Another title\n'
  const { intro, sections } = parseProposal(text)
  assert.deepEqual(intro.map(short), ['text: ##Not one'])
  assert.deepEqual(
    sections.map((section) => [section.title, ...section.blocks.map(short)]),
    [['What Changes in x', { markdown: '    ## code' }, 'heading: Under it', 'heading: Another title']]
  )
})

// change-page, "A proposal's text"

test('reads bold text and inline code, without their marks', () => {
  assert.deepEqual(blocksOf('- **Reading.** The worker reads `proposal.md` on its own.'), [
    { list: ['<b>Reading.</b> The worker reads <c>proposal.md</c> on its own.'] },
  ])
  assert.deepEqual(blocksOf('**The `goal` line** and __more__, (**this**).'), [
    'text: <b>The </b><b><c>goal</c></b><b> line</b> and <b>more</b>, (<b>this</b>).',
  ])
  // Nothing inside code is a mark, a link or a tag.
  assert.deepEqual(blocksOf('Set `**a** [b](c) <br> \\* https://x.y` and ` ` .'), [
    'text: Set <c>**a** [b](c) <br> \\* https://x.y</c> and <c> </c> .',
  ])
})

test('joins the lines of a paragraph and of an item', () => {
  assert.deepEqual(blocksOf('One\n  two\nthree.\n\nFour.'), ['text: One two three.', 'text: Four.'])
  assert.deepEqual(blocksOf('- One\n  two\nthree.\n- **Four\n  five** `six\n  seven`.'), [
    { list: ['One two three.', '<b>Four five</b> <c>six seven</c>.'] },
  ])
  assert.deepEqual(blocksOf('It began in\n2020. Then\nmore.'), ['text: It began in 2020. Then more.'])
})

test('reads nested lists, by any bullet and indent, and the paragraphs of an item', () => {
  assert.deepEqual(blocksOf('- One.\n- **Not covered:**\n  - This.\n  - That.\n    - Deeper.'), [
    { list: ['One.', ['<b>Not covered:</b>', { list: ['This.', ['That.', { list: ['Deeper.'] }]] }]] },
  ])
  assert.deepEqual(blocksOf('* One.\n    * Four spaces.\n* Two.\n\t* A tab.'), [
    {
      list: [
        ['One.', { list: ['Four spaces.'] }],
        ['Two.', { list: ['A tab.'] }],
      ],
    },
  ])
  assert.deepEqual(blocksOf('- Shows:\n  - a strip;\n  - tasks.\n\n  The group stays open.\n- Two.'), [
    { list: [['Shows:', { list: ['a strip;', 'tasks.'] }, 'text: The group stays open.'], 'Two.'] },
  ])
})

test('goes on with a list over blank lines, and starts another at another bullet or after a paragraph', () => {
  assert.deepEqual(blocksOf('- One.\n\n- Two.\n\n\n- Three.\n\nText.\n- Four.\n* Five.'), [
    { list: ['One.', 'Two.', 'Three.'] },
    'text: Text.',
    { list: ['Four.'] },
    { list: ['Five.'] },
  ])
  assert.deepEqual(blocksOf('-\n- Two.\n- - Three.'), [{ list: ['', 'Two.', ['', { list: ['Three.'] }]] }])
})

test('reads a heading inside a section', () => {
  assert.deepEqual(blocksOf('### The `worker` ###\nText.\n#### Deeper'), [
    'heading: The <c>worker</c>',
    'text: Text.',
    'heading: Deeper',
  ])
})

// change-page, "Other Markdown in a proposal"

test('keeps a block with any other sign as it is written, and the blocks around it as they were', () => {
  const others = {
    table: '| File | Change |\n| --- | --- |\n| `a.ts` | new |',
    'table without outer lines': 'File | Change\n--- | ---\na.ts | new',
    'code block': '```ts\nconst a = 1\n\nconst b = 2\n```',
    'indented code': '    const a = 1',
    quote: '> Said\n> twice\nover.',
    rule: '---',
    'underlined heading': 'Title\n---',
    link: 'See [the issue](https://example.com/issues/12).',
    'link with code': 'See [`x`](y).',
    image: '![A shot](shot.png)',
    address: 'See <https://example.com>.',
    'bare address': 'See https://example.com.',
    italics: 'It is *very* small.',
    'italics by underscores': 'It is _very_ small.',
    'bold italics': 'It is ***very*** small.',
    'italics in bold': '**It is *very* small.**',
    'struck text': 'It is ~~very~~ small.',
    'double backticks': 'Type `` a`b ``.',
    'escaped sign': 'Not \\*this\\*.',
    'escaped backtick': 'Not \\`this`.',
    entity: 'A&nbsp;B',
    tag: 'One<br>two',
    'line break': 'One  \ntwo',
    'line break by a backslash': 'One\\\ntwo',
  }
  for (const [name, markdown] of Object.entries(others))
    assert.deepEqual(
      blocksOf(`Before.\n\n${markdown}\n\nAfter.`),
      ['text: Before.', { markdown }, 'text: After.'],
      name
    )
})

test('keeps a whole list as it is written when one of its items holds something else, and counts its items', () => {
  const lists = {
    link: '- One.\n- See [the issue](https://example.com/issues/12).\n  - Under it.\n- Three.',
    'italics further in': '- One.\n  - It is *very* small.\n- Two.\n- Three.',
    checkbox: '- [ ] One.\n- [x] Two.\n- Three.',
    heading: '- # One\n- Two.\n- Three.',
    table: '- One.\n\n  | a | b |\n  | - | - |\n- Two.\n- Three.',
    numbers: '1. One.\n2. Two.\n\n3. Three.',
    'numbers under a bullet': '- One.\n  1. First.\n- Two.\n- Three.',
  }
  for (const [name, markdown] of Object.entries(lists))
    assert.deepEqual(
      blocksOf(`Before.\n\n${markdown}\n\nAfter.`),
      ['text: Before.', { markdown, items: 3 }, 'text: After.'],
      name
    )
  const deep = Array.from({ length: 8 }, (_, level) => `${'  '.repeat(level)}- ${level}`).join('\n')
  assert.deepEqual(blocksOf(deep), [{ markdown: deep, items: 1 }], 'a list too deep to draw')
  assert.equal(blocksOf('- '.repeat(20_000)).length, 1, 'and one that no parser would nest')
})

test("takes signs that aren't Markdown for text", () => {
  for (const text of [
    'So 2 * 3 is 6, as snake_case_name and archive/<name> and `x` say.',
    'A <change>, a <time> and </month>, a < b > c.',
    'A note* and one more, a **loose mark and a lone ` too.',
    'Items [0] and [x], a|b, ~3d or ~4d, AT&T, C:\\Users, #12 and 50%.',
    '* * and my__init__file, a_b_ c.',
  ])
    assert.deepEqual(blocksOf(`Text: ${text}`), [`text: Text: ${text.replace('`x`', '<c>x</c>')}`], text)
})

test('gives links that name their address the address, and keeps a note as text', () => {
  const text =
    'See [the issue][12], [docs] and `[docs]`, not [this].\n\n[12]: https://example.com/issues/12 "Issue"\n[Docs]: https://example.com'
  assert.deepEqual(blocksOf(text), [
    {
      markdown:
        'See [the issue](https://example.com/issues/12 "Issue"), [docs](https://example.com) and `[docs]`, not [this].',
    },
  ])
  assert.deepEqual(blocksOf('A claim[^1].\n\n[^1]: See https://example.com.'), [
    'text: A claim[^1].',
    'text: [^1]: See https://example.com.',
  ])
})

test("takes a line for a link's address only where it is one and a link names it", () => {
  // Labels in brackets, which are text.
  for (const label of [
    '[BREAKING]: The old API goes away in this release.',
    '[BREAKING]: removed.',
    '[Note]: see docs/api.md first',
    '[docs]: https://example.com is where they are',
  ])
    assert.ok(JSON.stringify(blocksOf(label)).includes(label), label)
  assert.deepEqual(blocksOf('[BREAKING]: The old API goes away.'), ['text: [BREAKING]: The old API goes away.'])
  assert.deepEqual(blocksOf('A [breaking] change.\n\n[BREAKING]: Removed.'), [
    'text: A [breaking] change.',
    'text: [BREAKING]: Removed.',
  ])
  // An address that no link names shows as it is written, as Markdown would leave it out.
  assert.deepEqual(blocksOf('One.\n\n[docs]: https://example.com'), ['text: One.', 'text: [docs]: https://example.com'])
  for (const address of ['docs/api.md', './api', '#top', '<docs/my api.md>', "https://x.y 'A title'", 'x.md (A title)'])
    assert.deepEqual(blocksOf(`See [it].\n\n[it]: ${address}`), [{ markdown: `See [it](${address}).` }], address)
})

// panel-data, "Length of a proposal"
test('says that a proposal is to be drawn whole where its addresses, each put in place, make it too long', () => {
  const linking = (address: string) => {
    const items = Array.from({ length: 900 }, (_, n) => `- see [item ${n}][x]`).join('\n')
    return `## Why\n\n${items}\n\n[x]: ${address}`
  }
  const long = linking(`https://example.com/${'a'.repeat(180)}`)
  assert.ok(long.length < longestProposal / 3)
  const { whole, text } = parseProposal(long)
  // As it is written, the address at its end, which one Markdown finds by itself.
  assert.deepEqual([whole, text], [true, long])
  const short = parseProposal(linking('https://x.y'))
  assert.equal(short.whole, false)
  assert.ok(short.text.includes('- see [item 899](https://x.y)') && !short.text.includes('[x]:'))
  // A very long address isn't put in place thousands of times first.
  const start = performance.now()
  assert.equal(parseProposal(`${'[a][x] '.repeat(4000)}\n\n[x]: https://${'a'.repeat(30_000)}`).whole, true)
  assert.ok(performance.now() - start < 1000)
})

// change-page, "Capabilities in a proposal"

/** The capabilities and the other blocks of a "Capabilities" section that holds `text`, in short. */
function capabilitiesOf(text: string): { capabilities: unknown[]; blocks: unknown[] } {
  const section = parseProposal(`## Capabilities\n\n${text}\n\n## Impact\n`).sections[0]
  return {
    capabilities: (section?.capabilities ?? []).map(({ name, change, about }) => [name, change, ...about.map(short)]),
    blocks: (section?.blocks ?? []).map(short),
  }
}

test("reads the capabilities under the two headings, in the file's order", () => {
  const text =
    '### New Capabilities\n- `sessions`: the footer that lists\n  the sessions\n\n### Modified Capabilities\n- `change-list`: a new requirement for the goal\n- `panel-data`:\n  - **"Reading".**\n  - `one` more\n- `ui/about`'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [
      ['sessions', 'new', 'text: the footer that lists the sessions'],
      ['change-list', 'modified', 'text: a new requirement for the goal'],
      ['panel-data', 'modified', { list: ['<b>"Reading".</b>', '<c>one</c> more'] }],
      ['ui/about', 'modified'],
    ],
    blocks: [],
  })
  assert.equal(parseProposal('## Why\n').sections[0]?.capabilities, undefined, 'no other section has any')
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
      { list: [['<c>f</c> and <c>g</c>: not one', { list: ['under it'] }], 'Plain: neither'] },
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
  for (const other of ['people sign in: yes', 'note: later', 'none: no change', '**auth: people', 'Billing: invoices'])
    assert.deepEqual(capabilitiesOf(`### New Capabilities\n- ${other}`).capabilities, [], other)
})

test('keeps the heading over what is left under it, so its kind shows', () => {
  const text =
    '### New Capabilities\n1. `a`: one\n\n### Modified Capabilities\n- [b](specs/b/spec.md): two\n- `c`: three\n\nBoth change.'
  assert.deepEqual(capabilitiesOf(text), {
    capabilities: [['c', 'modified', 'text: three']],
    blocks: [
      'heading: New Capabilities',
      { markdown: '1. `a`: one', items: 1 },
      'heading: Modified Capabilities',
      { markdown: '- [b](specs/b/spec.md): two', items: 1 },
      'text: Both change.',
    ],
  })
})

test('reads each capability on its own, so a link in one costs no other its row', () => {
  const text = '### Modified Capabilities\n- `a`: see [this](x)\n  - under it\n- `b`: two'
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
      { markdown: '```\n- `x`: code\n```' },
      'heading: Removed <c>old</c> Capabilities',
      { list: ['<c>gone</c>: it goes'] },
    ],
  })
})

// change-page, "Kinds of capability a proposal has none of"

test('leaves out "None" alone, and keeps a reason', () => {
  const none = (first: string, second: string) =>
    capabilitiesOf(`### New Capabilities\n${first}\n\n### Modified Capabilities\n${second}`)
  assert.deepEqual(none('None.', '- `a`: one'), { capabilities: [['a', 'modified', 'text: one']], blocks: [] })
  assert.deepEqual(none('None.', 'None. No requirement changes, so the change sets `skip_specs`.'), {
    capabilities: [],
    blocks: ['text: None. No requirement changes, so the change sets <c>skip_specs</c>.'],
  })
  for (const nothing of ['None', 'none.', '_None._', '**None.**', '(none)', '- None.', '<!-- nothing -->', ''])
    assert.deepEqual(none(nothing, 'None.'), { capabilities: [], blocks: [] }, nothing)
})

// The proposals of this repository

/** The folder of this repository's changes. */
const changesDir = fileURLToPath(new URL('../../../openspec/changes/', import.meta.url))

/** This repository's proposals, archived and active: each one's change and text. */
function ownProposals(): { name: string; text: string }[] {
  const entries = (dir: string) => readdirSync(`${changesDir}${dir}`, { withFileTypes: true })
  return ['archive/', '']
    .flatMap((dir) => entries(dir).flatMap((entry) => (entry.isDirectory() ? [`${dir}${entry.name}`] : [])))
    .filter((name) => entries(name).some((entry) => entry.name === 'proposal.md'))
    .map((name) => ({ name, text: readFileSync(`${changesDir}${name}/proposal.md`, 'utf8') }))
}

/** The words of a text, without the signs of Markdown. */
const wordsOf = (text: string) => text.match(/[\p{L}\p{N}]+/gu) ?? []

/** All the text of some blocks, in order. */
function allText(blocks: readonly Block[]): string {
  return blocks
    .map((block) => {
      if (block.kind === 'markdown') return block.content
      if (block.kind !== 'list') return block.spans.map((span) => span.text).join('')
      return block.items.map((item) => `${allText([{ kind: 'text', spans: item.spans }, ...item.under])}`).join('\n')
    })
    .join('\n')
}

test('loses no word of any proposal of this repository, and no capability', () => {
  const proposals = ownProposals()
  assert.ok(proposals.length >= 38, `${proposals.length} proposals`)
  for (const { name, text } of proposals) {
    const { intro, sections } = parseProposal(text)
    // As the parser does: a section's capabilities first, then what else it says.
    const shown = sections.flatMap(({ title, blocks, capabilities = [] }) => [
      title,
      ...capabilities.map((capability) => `${capability.name} ${allText(capability.about)}`),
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
    assert.deepEqual(count(wordsOf([allText(intro), ...shown].join('\n'))), count(wordsOf(written)), name)
    const named = [
      ...(text.split(/^## /m).find((part) => part.startsWith('Capabilities')) ?? '').matchAll(/^- `([^`]+)`/gm),
    ]
    assert.deepEqual(
      sections.flatMap(({ capabilities = [] }) => capabilities.map((capability) => capability.name)),
      named.map((match) => match[1]),
      name
    )
  }
})

test('draws every proposal archived before this view without Markdown', () => {
  const hasMarkdown = (blocks: readonly Block[]): boolean =>
    blocks.some(
      (block) =>
        block.kind === 'markdown' || (block.kind === 'list' && block.items.some((item) => hasMarkdown(item.under)))
    )
  // The view's own change, by its folder's name: others were archived later on the same day.
  const view = 'archive/2026-12-25-show-proposal-view'
  const before = ownProposals().filter(({ name }) => name.startsWith('archive/') && name < view)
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
