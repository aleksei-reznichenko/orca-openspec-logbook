import { assert, test } from 'orca/testing'
import { shortBlock } from '../../testing'
import { parseBlocks, parseSections } from './markdown'
import { longestDocument } from './protocol'

/** A file's sections, each with its blocks. */
const parse = (text: string) =>
  parseSections(text, ({ title, lines }) => ({
    title,
    blocks: parseBlocks(lines),
  }))

/** The blocks of a section that holds `text`, in short. */
function blocksOf(text: string): unknown[] {
  const { sections } = parse(`## Why\n\n${text}\n`)
  assert.equal(sections.length, 1, 'one section')
  return (sections[0]?.blocks ?? []).map(shortBlock)
}

/** The titles of a file's sections, each with its blocks in short. */
const sectionsOf = (text: string) =>
  parse(text).sections.map(({ title, blocks }) => [
    title,
    ...blocks.map(shortBlock),
  ])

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
  assert.deepEqual(parse(text).intro, [])
  assert.deepEqual(
    sectionsOf(text.replaceAll('\n', '\r\n')),
    sectionsOf(text),
    'with the line ends of Windows'
  )
})

test('keeps what comes before the first section, or all of a proposal without one', () => {
  assert.deepEqual(parse('# Proposal\n\nFirst.\n\nSecond.\n'), {
    intro: [
      { kind: 'text', spans: [{ text: 'First.' }] },
      { kind: 'text', spans: [{ text: 'Second.' }] },
    ],
    sections: [],
    text: 'First.\n\nSecond.',
    whole: false,
  })
  const { intro, sections } = parse(
    'Before.\n\n# Title\n\nAfter.\n\n## Why\n\nA reason.\n'
  )
  assert.deepEqual(
    [intro.map(shortBlock), sections.length],
    [['text: Before.', 'text: After.'], 1]
  )
  assert.deepEqual(parse(''), {
    intro: [],
    sections: [],
    text: '',
    whole: false,
  })
})

test('gives the whole text too, without its title and its comments', () => {
  const text =
    '# Proposal\n\n## Why\n<!-- Explain -->\nA [reason][1].\n\n### More ###\n\n## Impact\n\n- `a`\n\n[1]: https://x.y\n'
  assert.equal(
    parse(text).text,
    '## Why\n\nA [reason](https://x.y).\n\n### More ###\n\n## Impact\n\n- `a`'
  )
})

test('takes no line of a code block for a heading, a comment or an item', () => {
  for (const fence of ['```', '````', '~~~']) {
    const code = '## Not a section\n<!-- kept -->\n- not an item'
    assert.deepEqual(
      sectionsOf(
        `## Impact\n\n${fence}md\n${code}\n${fence}\n\nAfter.\n\n## Next\n`
      ),
      [['Impact', { code, language: 'md' }, 'text: After.'], ['Next']]
    )
  }
  // A shorter fence inside a longer one closes nothing.
  const nested = '```\n## Not a section\n```'
  assert.deepEqual(
    sectionsOf(`## Impact\n\n\`\`\`\`md\n${nested}\n\`\`\`\`\n`),
    [['Impact', { code: nested, language: 'md' }]]
  )
  // Nor does a code block of a list's item let its lines out.
  const inItem = '- Run:\n\n  ```bash\n  ## a comment\n  ```\n\n- Then stop.'
  assert.deepEqual(sectionsOf(`## Impact\n\n${inItem}\n`), [
    [
      'Impact',
      {
        list: [
          ['Run:', { code: '## a comment', language: 'bash' }],
          'Then stop.',
        ],
      },
    ],
  ])
})

// change-page, "Code blocks in a proposal or a design"

test('reads a code block without its fences, its lines and their indents as they are', () => {
  // "Types in a decision", with the language that the fence names, and what else it says left out.
  const types =
    "type Block =\n  | { kind: 'text' }\n  | { kind: 'list' }\n\n\ttab\ntype Other = never  "
  for (const [opening, closing] of [
    ['```ts', '```'],
    ['~~~ts', '~~~~'],
    ['``` ts title="a.ts"', '```  '],
  ])
    assert.deepEqual(
      blocksOf(`Before.\n${opening}\n${types}\n${closing}\nAfter.`),
      ['text: Before.', { code: types, language: 'ts' }, 'text: After.']
    )
  // Of its indent, a line loses as much as the fence has.
  assert.deepEqual(blocksOf('  ```\n  a\n    b\n c\n  ```'), [
    { code: 'a\n  b\nc' },
  ])
  // No sign in it is a mark, and another sign closes nothing.
  assert.deepEqual(blocksOf('```\n**a** <br> [b](c)\n~~~\n```'), [
    { code: '**a** <br> [b](c)\n~~~' },
  ])
  assert.deepEqual(blocksOf('```\n```\n\nAfter.'), [
    { code: '' },
    'text: After.',
  ])
  // One never closed goes on to the end of its section.
  assert.deepEqual(sectionsOf('## A\n\n```ts\none\n\n  two\n\n'), [
    ['A', { code: 'one\n\n  two', language: 'ts' }],
  ])
})

test('ends a code block at its own closing fence, so one right after it is another', () => {
  const [ts, bash] = [
    { code: 'a', language: 'ts' },
    { code: 'b', language: 'bash' },
  ]
  assert.deepEqual(blocksOf('```ts\na\n```\n```bash\nb\n```'), [ts, bash])
  assert.deepEqual(
    blocksOf('```ts\na\n```\n~~~bash\nb'),
    [ts, bash],
    'the second never closed'
  )
  assert.deepEqual(
    blocksOf('- One:\n  ```ts\n  a\n  ```\n  ```bash\n  b\n  ```'),
    [{ list: [['One:', ts, bash]] }]
  )
  assert.deepEqual(blocksOf('```ts\na\n```\n- ```bash\n  b\n  ```'), [
    ts,
    { list: [['', bash]] },
  ])
  // Text right after one under an item, not indented, comes after the list.
  assert.deepEqual(blocksOf('- One:\n  ```ts\n  a\n  ```\nAfter.'), [
    { list: [['One:', ts]] },
    'text: After.',
  ])
})

test('reads a code block under an item, without the indent of the item', () => {
  // "A code block under an item"
  const list =
    '1. One.\n2. Two:\n\n   ```ts\n   const a = {\n     b: 1,\n   }\n   ```\n\n   More.\n3. Three.'
  assert.deepEqual(blocksOf(list), [
    {
      list: [
        'One.',
        [
          'Two:',
          { code: 'const a = {\n  b: 1,\n}', language: 'ts' },
          'text: More.',
        ],
        'Three.',
      ],
      start: 1,
    },
  ])
  // Right after the item's text, in a nested item, and in the place of the text.
  assert.deepEqual(
    blocksOf(
      '- One:\n  ```\n  a\n  ```\n  - Two:\n    ~~~\n    b\n    ~~~\n- ```\n  c\n  ```'
    ),
    [
      {
        list: [
          ['One:', { code: 'a' }, { list: [['Two:', { code: 'b' }]] }],
          ['', { code: 'c' }],
        ],
      },
    ]
  )
})

test("leaves HTML comments out, over several lines too, and keeps an empty section's title", () => {
  const text =
    '## Why\n\n<!-- Explain\n\n## the motivation\n-->\n\n## Impact\n\nA <!-- quiet --> word.<!-- b --> <!-- c -->\n'
  assert.deepEqual(sectionsOf(text), [['Why'], ['Impact', 'text: A  word.']])
  assert.deepEqual(blocksOf('One <!-- a\nb --> two.'), ['text: One  two.'])
  // In inline code, or never closed, it is text.
  assert.deepEqual(blocksOf('The `<!-- x -->` of a <!-- file.'), [
    'text: The <c><!-- x --></c> of a <!-- file.',
  ])
  // One that starts a list's item goes on over blank lines too.
  assert.deepEqual(blocksOf('- a\n- <!-- b\n\n  c -->\n- d'), [
    { list: ['a', '', 'd'] },
  ])
})

test("ends a comment that starts inside a paragraph with the paragraph, so a sentence's sign takes nothing else away", () => {
  const arrow = '\n\n## Impact\n\nA --> B\n'
  const impact = ['Impact', 'text: A --> B']
  assert.deepEqual(sectionsOf(`## A\n\nEach <!-- marker${arrow}`), [
    ['A', 'text: Each <!-- marker'],
    impact,
  ])
  const diagram = '```mermaid\nA --> B\n```'
  const drawn = { code: 'A --> B', language: 'mermaid' }
  assert.deepEqual(sectionsOf(`## A\n\nEach <!-- marker\n\n${diagram}\n`), [
    ['A', 'text: Each <!-- marker', drawn],
  ])
  for (const next of [
    '### More',
    '- An item',
    '    - A nested one',
    '> A quote',
    diagram,
  ]) {
    const [first] = blocksOf(`Each <!-- marker\n${next}\n\nA --> B`)
    assert.notEqual(first, undefined, next)
    assert.ok(
      JSON.stringify(blocksOf(`Each <!-- marker\n${next}\n\nA --> B`)).includes(
        'A --> B'
      ),
      next
    )
    assert.ok(JSON.stringify(first).includes('Each <!-- marker'), next)
  }
  // An escaped sign starts none, and neither does one in inline code that spans two lines.
  assert.deepEqual(sectionsOf(`## A\n\nEach \\<!-- marker --> too${arrow}`), [
    ['A', { markdown: 'Each \\<!-- marker --> too' }],
    impact,
  ])
  assert.deepEqual(blocksOf('Some `code\n<b <!-- c` and --> d.'), [
    'text: Some <c>code <b <!-- c</c> and --> d.',
  ])
})

test('reads a text full of the signs of comments and code at once', () => {
  const start = performance.now()
  for (const sign of [
    '*a ',
    'b* ',
    'c*d**',
    '_a **b ',
    '<!-- ',
    '<!--\n',
    'a <!-- b\n',
    '<!-- --> ',
    '`<!--',
    '`` ` ',
    '[a]: b\n',
    '[a][b] ',
  ])
    parse(`## A\n\n${sign.repeat(65_536 / sign.length)}`)
  // Marks that open, then as many that close, of the other sign, of a length that can't pair, and of one that can.
  for (const [opens, closes] of [
    ['_a ', 'b* '],
    ['a**b', 'c*d'],
    ['*a ', 'b* '],
  ] as const)
    parse(`## A\n\n${opens.repeat(10_000)}${closes.repeat(10_000)}`)
  assert.ok(performance.now() - start < 5000, `${performance.now() - start} ms`)
})

test("gives a section's title without marks, and takes no other line for one", () => {
  const text =
    '##Not one\n\n## What **Changes** in `x` ##\n\n    ## code\n\n### Under it\n\n# Another title\n'
  const { intro, sections } = parse(text)
  assert.deepEqual(intro.map(shortBlock), ['text: ##Not one'])
  assert.deepEqual(
    sections.map((section) => [
      section.title,
      ...section.blocks.map(shortBlock),
    ]),
    [
      [
        'What Changes in x',
        { markdown: '    ## code' },
        'heading: Under it',
        'heading: Another title',
      ],
    ]
  )
})

// change-page, "A proposal's text"

test('reads bold text and inline code, without their marks', () => {
  assert.deepEqual(
    blocksOf('- **Reading.** The worker reads `proposal.md` on its own.'),
    [
      {
        list: [
          '<b>Reading.</b> The worker reads <c>proposal.md</c> on its own.',
        ],
      },
    ]
  )
  assert.deepEqual(blocksOf('**The `goal` line** and __more__, (**this**).'), [
    'text: <b>The </b><b><c>goal</c></b><b> line</b> and <b>more</b>, (<b>this</b>).',
  ])
  // Nothing inside code is a mark, a link or a tag.
  assert.deepEqual(
    blocksOf('Set `**a** [b](c) <br> \\* https://x.y` and ` ` .'),
    ['text: Set <c>**a** [b](c) <br> \\* https://x.y</c> and <c> </c> .']
  )
})

// change-page, "Italics in a proposal or a design"

test('reads italics, by either sign, beside, around and inside bold text and code', () => {
  assert.deepEqual(blocksOf('*Alternative:* one request for everything.'), [
    'text: <i>Alternative:</i> one request for everything.',
  ])
  assert.deepEqual(blocksOf('It is _very_ small, _not `this`_, *or that*.'), [
    'text: It is <i>very</i> small, <i>not </i><i><c>this</c></i>, <i>or that</i>.',
  ])
  // "Bold text inside italics", and the other way round.
  assert.deepEqual(blocksOf('*keep **both** files*'), [
    'text: <i>keep </i><b><i>both</i></b><i> files</i>',
  ])
  assert.deepEqual(blocksOf('**It is *very* small.**'), [
    'text: <b>It is </b><b><i>very</i></b><b> small.</b>',
  ])
  assert.deepEqual(blocksOf('*a _b_ c* and **d __e__ f** g'), [
    'text: <i>a b c</i> and <b>d e f</b> g',
  ])
  // In a list, whose size it doesn't change.
  assert.deepEqual(blocksOf('- One.\n  - It is *very* small.\n- Two.'), [
    { list: [['One.', { list: ['It is <i>very</i> small.'] }], 'Two.'] },
  ])
  // A mark inside a pair, without another of its own, is text, and so is one that a word holds.
  assert.deepEqual(blocksOf('*the 2 * 3 of snake_case* and **a*b**'), [
    'text: <i>the 2 * 3 of snake_case</i> and <b>a*b</b>',
  ])
})

// change-page, "Numbered lists in a proposal or a design"

test('reads numbered lists, with the number they start at, in and around bulleted ones', () => {
  assert.deepEqual(
    blocksOf('1. One.\n2. Two:\n   - a;\n   - b.\n\n3. Three.'),
    [{ list: ['One.', ['Two:', { list: ['a;', 'b.'] }], 'Three.'], start: 1 }]
  )
  assert.deepEqual(blocksOf('- One.\n  1. First.\n  2. Second.\n- Two.'), [
    { list: [['One.', { list: ['First.', 'Second.'], start: 1 }], 'Two.'] },
  ])
  // "A list that goes on", with the other sign, and one from 0.
  assert.deepEqual(blocksOf('4) Four.\n5) Five.\n\nText.\n\n0. None.'), [
    { list: ['Four.', 'Five.'], start: 4 },
    'text: Text.',
    { list: ['None.'], start: 0 },
  ])
  // Another sign starts another list, and the items' texts may start further in where the numbers get longer.
  assert.deepEqual(blocksOf('9. Nine.\n10. Ten,\n    on two lines.\n1) One.'), [
    { list: ['Nine.', 'Ten, on two lines.'], start: 9 },
    { list: ['One.'], start: 1 },
  ])
  // A sentence that goes on with a year is no list.
  assert.deepEqual(blocksOf('It began in\n2020. Then more.'), [
    'text: It began in 2020. Then more.',
  ])
})

test("ends a list at another list's item, whatever its number, so each step keeps its row", () => {
  // Bullets that aren't indented enough to be under their step, as in Markdown.
  for (const indent of ['', ' ', '  '])
    assert.deepEqual(
      blocksOf(
        `1. One:\n${indent}- a\n${indent}- b\n2. Two:\n${indent}- c\n3. Three`
      ),
      [
        { list: ['One:'], start: 1 },
        { list: ['a', 'b'] },
        { list: ['Two:'], start: 2 },
        { list: ['c'] },
        { list: ['Three'], start: 3 },
      ],
      `${indent.length} spaces`
    )
  assert.deepEqual(blocksOf('- a\n2) b\n3) c'), [
    { list: ['a'] },
    { list: ['b', 'c'], start: 2 },
  ])
  // In a paragraph, one of an item too, only a 1 starts a list, so a sentence may go on with a year.
  assert.deepEqual(blocksOf('It began in\n2024. It went on.'), [
    'text: It began in 2024. It went on.',
  ])
  assert.deepEqual(blocksOf('- It began in\n  2024. It went on.'), [
    { list: ['It began in 2024. It went on.'] },
  ])
  assert.deepEqual(blocksOf('- One\ngoes on.'), [{ list: ['One goes on.'] }])
})

test('joins the lines of a paragraph and of an item', () => {
  assert.deepEqual(blocksOf('One\n  two\nthree.\n\nFour.'), [
    'text: One two three.',
    'text: Four.',
  ])
  assert.deepEqual(
    blocksOf('- One\n  two\nthree.\n- **Four\n  five** `six\n  seven`.'),
    [{ list: ['One two three.', '<b>Four five</b> <c>six seven</c>.'] }]
  )
  assert.deepEqual(blocksOf('It began in\n2020. Then\nmore.'), [
    'text: It began in 2020. Then more.',
  ])
})

test('reads nested lists, by any bullet and indent, and the paragraphs of an item', () => {
  assert.deepEqual(
    blocksOf('- One.\n- **Not covered:**\n  - This.\n  - That.\n    - Deeper.'),
    [
      {
        list: [
          'One.',
          [
            '<b>Not covered:</b>',
            { list: ['This.', ['That.', { list: ['Deeper.'] }]] },
          ],
        ],
      },
    ]
  )
  assert.deepEqual(blocksOf('* One.\n    * Four spaces.\n* Two.\n\t* A tab.'), [
    {
      list: [
        ['One.', { list: ['Four spaces.'] }],
        ['Two.', { list: ['A tab.'] }],
      ],
    },
  ])
  assert.deepEqual(
    blocksOf(
      '- Shows:\n  - a strip;\n  - tasks.\n\n  The group stays open.\n- Two.'
    ),
    [
      {
        list: [
          [
            'Shows:',
            { list: ['a strip;', 'tasks.'] },
            'text: The group stays open.',
          ],
          'Two.',
        ],
      },
    ]
  )
})

test('goes on with a list over blank lines, and starts another at another bullet or after a paragraph', () => {
  assert.deepEqual(
    blocksOf('- One.\n\n- Two.\n\n\n- Three.\n\nText.\n- Four.\n* Five.'),
    [
      { list: ['One.', 'Two.', 'Three.'] },
      'text: Text.',
      { list: ['Four.'] },
      { list: ['Five.'] },
    ]
  )
  assert.deepEqual(blocksOf('-\n- Two.\n- - Three.'), [
    { list: ['', 'Two.', ['', { list: ['Three.'] }]] },
  ])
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
    'indented code': '    const a = 1',
    quote: '> Said\n> twice\nover.',
    rule: '---',
    'underlined heading': 'Title\n---',
    link: 'See [the issue](https://example.com/issues/12).',
    'link with code': 'See [`x`](y).',
    image: '![A shot](shot.png)',
    address: 'See <https://example.com>.',
    'bare address': 'See https://example.com.',
    'bold italics': 'It is ***very*** small.',
    'marks that overlap': 'It is *very **small* indeed**.',
    'marks of two signs that overlap': 'It is *very _small* indeed_.',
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
    checkbox: '- [ ] One.\n- [x] Two.\n- Three.',
    heading: '- # One\n- Two.\n- Three.',
    table: '- One.\n\n  | a | b |\n  | - | - |\n- Two.\n- Three.',
    'numbers with a link':
      '1. One.\n2. See [the issue](https://example.com/issues/12).\n\n3. Three.',
  }
  for (const [name, markdown] of Object.entries(lists))
    assert.deepEqual(
      blocksOf(`Before.\n\n${markdown}\n\nAfter.`),
      ['text: Before.', { markdown, items: 3 }, 'text: After.'],
      name
    )
  const deep = Array.from(
    { length: 8 },
    (_, level) => `${'  '.repeat(level)}- ${level}`
  ).join('\n')
  assert.deepEqual(
    blocksOf(deep),
    [{ markdown: deep, items: 1 }],
    'a list too deep to draw'
  )
  assert.equal(
    blocksOf('- '.repeat(20_000)).length,
    1,
    'and one that no parser would nest'
  )
})

test("takes signs that aren't Markdown for text", () => {
  for (const text of [
    'So 2 * 3 is 6, as snake_case_name and archive/<name> and `x` say.',
    'A <change>, a <time> and </month>, a < b > c.',
    'A note* and one more, a **loose mark and a lone ` too.',
    'Items [0] and [x], a|b, ~3d or ~4d, AT&T, C:\\Users, #12 and 50%.',
    '* * and my__init__file, a_b_ c.',
  ])
    assert.deepEqual(
      blocksOf(`Text: ${text}`),
      [`text: Text: ${text.replace('`x`', '<c>x</c>')}`],
      text
    )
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
  assert.deepEqual(blocksOf('[BREAKING]: The old API goes away.'), [
    'text: [BREAKING]: The old API goes away.',
  ])
  assert.deepEqual(blocksOf('A [breaking] change.\n\n[BREAKING]: Removed.'), [
    'text: A [breaking] change.',
    'text: [BREAKING]: Removed.',
  ])
  // An address that no link names shows as it is written, as Markdown would leave it out.
  assert.deepEqual(blocksOf('One.\n\n[docs]: https://example.com'), [
    'text: One.',
    'text: [docs]: https://example.com',
  ])
  for (const address of [
    'docs/api.md',
    './api',
    '#top',
    '<docs/my api.md>',
    "https://x.y 'A title'",
    'x.md (A title)',
  ])
    assert.deepEqual(
      blocksOf(`See [it].\n\n[it]: ${address}`),
      [{ markdown: `See [it](${address}).` }],
      address
    )
})

// panel-data, "Length of a proposal"
test('says that a proposal is to be drawn whole where its addresses, each put in place, make it too long', () => {
  const linking = (address: string) => {
    const items = Array.from(
      { length: 900 },
      (_, n) => `- see [item ${n}][x]`
    ).join('\n')
    return `## Why\n\n${items}\n\n[x]: ${address}`
  }
  const long = linking(`https://example.com/${'a'.repeat(180)}`)
  assert.ok(long.length < longestDocument / 3)
  const { whole, text } = parse(long)
  // As it is written, the address at its end, which one Markdown finds by itself.
  assert.deepEqual([whole, text], [true, long])
  const short = parse(linking('https://x.y'))
  assert.equal(short.whole, false)
  assert.ok(
    short.text.includes('- see [item 899](https://x.y)')
      && !short.text.includes('[x]:')
  )
  // A very long address isn't put in place thousands of times first.
  const start = performance.now()
  assert.equal(
    parse(`${'[a][x] '.repeat(4000)}\n\n[x]: https://${'a'.repeat(30_000)}`)
      .whole,
    true
  )
  assert.ok(performance.now() - start < 1000)
})
