import {
  chmod,
  mkdir,
  mkdtemp,
  rm,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { assert, test } from 'orca/testing'
import type { Change } from '../shared/openspec'
import {
  artifactStates,
  findDocument,
  parseTasks,
  readArchive,
  readChanges,
  readDocument,
  readerMemory,
  readMetadata,
  readTiming,
} from './scan'

/** Each task as `id done text`, the group's title first: what a test compares. */
function outline(text: string): string[][] {
  return parseTasks(text).taskGroups.map((group) => [
    group.title,
    ...group.tasks.map(
      (task) => `${task.id} ${task.done ? 'x' : '-'} ${task.text}`
    ),
  ])
}

test('counts the task lines the CLI counts, and only `x` or `X` as checked', () => {
  const progress = parseTasks(
    [
      '## 1. Marks',
      '- [x] 1.1 Checked',
      '- [X] 1.2 Checked in capitals',
      '- [ ] 1.3 Unchecked',
      '- [~] 1.4 Marked as started, still unchecked',
      '- [] 1.5 Empty box',
      '- [ x ] 1.6 Padded mark',
      '  - [ ] 1.6.1 Nested',
      '1. [ ] 1.7 Ordered item',
      '2) [x] 1.8 Ordered item with a parenthesis',
      '+ [ ] 1.9 Plus bullet',
      '* [ ] 1.10 Star bullet',
      '- [A](https://example.com) is a link, not a task',
      '- [1](./one) is a reference link',
      '- [WIP] has a label of more than one character',
      '- plain note',
    ].join('\n')
  )
  assert.equal(progress.totalTasks, 11)
  assert.equal(progress.completedTasks, 4)
  assert.equal(progress.status, 'in-progress')
  assert.deepEqual(
    progress.taskGroups[0]?.tasks.map((task) => [task.id, task.done]),
    [
      ['1.1', true],
      ['1.2', true],
      ['1.3', false],
      ['1.4', false],
      ['1.5', false],
      ['1.6', true],
      ['1.6.1', false],
      ['1.7', false],
      ['1.8', true],
      ['1.9', false],
      ['1.10', false],
    ]
  )
})

test('derives the status as `openspec list` does', () => {
  assert.equal(parseTasks('').status, 'no-tasks')
  assert.equal(
    parseTasks('# Tasks\n\n## 1. Notes\n\nNothing to do.\n').status,
    'no-tasks'
  )
  assert.equal(parseTasks('- [x] 1 Done\n- [X] 2 Done').status, 'complete')
  assert.equal(
    parseTasks('- [x] 1 Done\n- [ ] 2 Not yet').status,
    'in-progress'
  )
})

test('reads CRLF line endings as LF ones', () => {
  const text =
    '# Tasks\n\n## 1. Group\n\n- [x] 1.1 First\n  continued\n- [ ] 1.2 Second\n\n## 2. Next\n- [~] 2.1 Third\n'
  assert.deepEqual(parseTasks(text.replace(/\n/g, '\r\n')), parseTasks(text))
  assert.deepEqual(outline(text.replace(/\n/g, '\r\n')), [
    ['1. Group', '1.1 x First\ncontinued', '1.2 - Second'],
    ['2. Next', '2.1 - Third'],
  ])
})

test('groups tasks under `## ` headings, keeps notes-only groups, and puts earlier tasks in "Tasks"', () => {
  const text = [
    '# Tasks',
    '- [ ] 0.1 Before any group',
    '## 1. First',
    '### A sub-heading',
    '- [x] 1.1 Under the sub-heading, still in the first group',
    '# A title further down',
    '- [ ] 1.2 Still in the first group',
    '## 2. Notes only',
    '',
    'Plain text and a bullet:',
    '- a note',
    '##',
    '- [ ] 3.1 Under an empty heading',
    '## 4. Closed heading ##',
    '##No space, so not a heading',
    '    ## Indented four spaces, so not a heading',
    '- [ ] 4.1 Last',
  ].join('\n')
  assert.deepEqual(outline(text), [
    ['Tasks', '0.1 - Before any group'],
    [
      '1. First',
      '1.1 x Under the sub-heading, still in the first group',
      '1.2 - Still in the first group',
    ],
    ['2. Notes only'],
    ['', '3.1 - Under an empty heading'],
    ['4. Closed heading', '4.1 - Last'],
  ])
})

test('leaves out the leading "Tasks" group when no task comes before the first heading', () => {
  assert.deepEqual(
    outline('# Tasks\n\nIntro text.\n\n## 1. Only\n- [ ] 1.1 Task'),
    [['1. Only', '1.1 - Task']]
  )
})

test("joins a task's continuation lines with line breaks, up to where the CLI stops them", () => {
  const stops = [
    '',
    '## Next group',
    '# A title',
    '```',
    '~~~',
    '> a quote',
    '<!-- a comment -->',
    '---',
    '===',
    '* * *',
    '- a note bullet',
    '1. an ordered item',
    '- [ ] 1.2 another task',
  ]
  for (const stop of stops) {
    const text = [
      '- [ ] 1.1 First line',
      '  second line',
      stop,
      '  not part of the task',
    ].join('\n')
    const first = parseTasks(text).taskGroups[0]?.tasks[0]
    assert.equal(
      first?.text,
      'First line\nsecond line',
      `stopped by ${JSON.stringify(stop)}`
    )
  }
  // Wrapped text that only looks like markup still continues the task.
  const wrapped = parseTasks(
    [
      '- [ ] 2.1 Fix',
      '#2227 and',
      '<Widget> and',
      '<= 5 too',
      '\tindented with a tab',
    ].join('\n')
  )
  assert.equal(
    wrapped.taskGroups[0]?.tasks[0]?.text,
    'Fix\n#2227 and\n<Widget> and\n<= 5 too\nindented with a tab'
  )
  // A hard line break's trailing backslash is dropped; an escaped one stays.
  const breaks = parseTasks(
    [
      '- [ ] 3.1 Broken here\\',
      'and on',
      '- [ ] 3.2 Escaped \\\\',
      'and on',
    ].join('\n')
  )
  assert.deepEqual(
    breaks.taskGroups[0]?.tasks.map((task) => task.text),
    ['Broken here\nand on', 'Escaped \\\\\nand on']
  )
})

test('takes the number a task starts with as its id, or else its position in the change', () => {
  const text = [
    '## 1. Numbers',
    '- [ ] 1.1 With a number',
    '- [ ] 1.2. With a trailing dot',
    '- [ ] Without a number',
    '- [ ] 10 A single number',
    '- [ ] 1.5x faster is text, not a number',
    '## 2. More',
    '- [ ] 2.1',
    '  with its text on the next line',
    '- [ ] Also without a number',
  ].join('\n')
  assert.deepEqual(outline(text), [
    [
      '1. Numbers',
      '1.1 - With a number',
      '1.2 - With a trailing dot',
      '3 - Without a number',
      '10 - A single number',
      '5 - 1.5x faster is text, not a number',
    ],
    [
      '2. More',
      '2.1 - with its text on the next line',
      '7 - Also without a number',
    ],
  ])
})

/** Each artifact as `id status`, in order: what a test compares. */
function states(files: readonly string[], metadata?: string): string[] {
  return artifactStates(files, readMetadata(metadata)).map(
    (artifact) => `${artifact.id} ${artifact.status}`
  )
}

test('marks each spec-driven artifact done when its file exists', () => {
  assert.deepEqual(
    states([
      'proposal.md',
      'specs/panel-data/spec.md',
      'design.md',
      'tasks.md',
      '.openspec.yaml',
    ]),
    ['proposal done', 'specs done', 'design done', 'tasks done']
  )
  assert.deepEqual(states([]), [
    'proposal ready',
    'specs blocked',
    'design blocked',
    'tasks blocked',
  ])
  assert.deepEqual(states(['tasks.md']), [
    'proposal ready',
    'specs blocked',
    'design blocked',
    'tasks done',
  ])
})

test('counts any `*.md` under `specs/` as the specs, outside dot-named folders and files', () => {
  const specs = (file: string) => states(['proposal.md', file])[1]
  assert.equal(specs('specs/spec.md'), 'specs done')
  assert.equal(specs('specs/a/b/notes.md'), 'specs done')
  for (const file of [
    'specs/a/spec.txt',
    'specs/.drafts/spec.md',
    'specs/a/.spec.md',
    'specs.md',
    'other/specs/a.md',
    'specs',
  ]) {
    assert.equal(specs(file), 'specs ready', file)
  }
})

test('makes an artifact ready once what it requires is done, and blocked until then', () => {
  // "Artifacts still to write": the specs entry is ready and the tasks entry blocked.
  assert.deepEqual(states(['proposal.md', 'design.md']), [
    'proposal done',
    'specs ready',
    'design done',
    'tasks blocked',
  ])
  assert.deepEqual(states(['proposal.md']), [
    'proposal done',
    'specs ready',
    'design ready',
    'tasks blocked',
  ])
  assert.deepEqual(states(['proposal.md', 'specs/a/spec.md']), [
    'proposal done',
    'specs done',
    'design ready',
    'tasks blocked',
  ])
})

test('skips the specs with `skip_specs: true`, unless spec files exist', () => {
  // "Specs skipped": the specs entry is skipped, and the tasks entry ready, since it blocks nothing.
  const yaml = 'schema: spec-driven\ncreated: 2026-12-16\nskip_specs: true\n'
  assert.deepEqual(states(['proposal.md', 'design.md'], yaml), [
    'proposal done',
    'specs skipped',
    'design done',
    'tasks ready',
  ])
  assert.deepEqual(
    states(['proposal.md', 'design.md', 'specs/a/spec.md'], yaml),
    ['proposal done', 'specs done', 'design done', 'tasks ready']
  )
  assert.deepEqual(states([], yaml), [
    'proposal ready',
    'specs skipped',
    'design blocked',
    'tasks blocked',
  ])
})

test('reads `.openspec.yaml` line by line, as spec-driven when it is missing', () => {
  assert.deepEqual(readMetadata(undefined), {
    schema: 'spec-driven',
    skipSpecs: false,
  })
  assert.deepEqual(readMetadata(''), {
    schema: 'spec-driven',
    skipSpecs: false,
  })
  assert.deepEqual(readMetadata('created: 2026-12-16\n'), {
    schema: 'spec-driven',
    skipSpecs: false,
    created: '2026-12-16',
  })
  assert.deepEqual(
    readMetadata('schema: spec-driven\r\nskip_specs: true\r\n'),
    {
      schema: 'spec-driven',
      skipSpecs: true,
    }
  )
  assert.deepEqual(
    readMetadata('schema: "research-first" # a comment\nskip_specs: True'),
    {
      schema: 'research-first',
      skipSpecs: true,
    }
  )
  assert.deepEqual(readMetadata("schema: 'spec-driven'\nskip_specs: false"), {
    schema: 'spec-driven',
    skipSpecs: false,
  })
  // Only a YAML boolean counts, and only a key at the start of a line.
  assert.deepEqual(
    readMetadata('skip_specs: "true"\n  schema: other\n# schema: other'),
    {
      schema: 'spec-driven',
      skipSpecs: false,
    }
  )
})

test('reads `created:` only as a `YYYY-MM-DD` date, quoted or not', () => {
  const created = (text: string | undefined) => readMetadata(text).created
  assert.equal(
    created('schema: spec-driven\ncreated: 2026-12-16\n'),
    '2026-12-16'
  )
  assert.equal(created('created: "2026-12-16" # by the CLI'), '2026-12-16')
  assert.equal(created("created: '2026-12-16'"), '2026-12-16')
  for (const value of [
    '2026-13-01',
    '2026-02-30',
    '2026-12-1',
    'yesterday',
    '',
    '2026-12-16T10:00:00Z',
  ]) {
    assert.equal(created(`created: ${value}`), undefined, value)
  }
  assert.equal(
    created('schema: spec-driven\n'),
    undefined,
    'no `created:` line'
  )
  assert.equal(created(undefined), undefined, 'no `.openspec.yaml`')
  assert.equal(
    created('  created: 2026-12-16'),
    undefined,
    'only a key at the start of a line'
  )
})

test('reads `goal:` in each form that `openspec new change --goal` writes', () => {
  const goal = (text: string | undefined) => readMetadata(text).goal
  // Each text as OpenSpec CLI 2.4.1 wrote it, under the two keys that it writes first.
  const written = (lines: string) =>
    goal(`schema: spec-driven\ncreated: 2026-12-25\n${lines}\n`)
  assert.equal(
    written('goal: Añadir metas → más claras'),
    'Añadir metas → más claras'
  )
  assert.equal(
    written(`goal: "Fix issue #12 and keep it's apostrophe"`),
    "Fix issue #12 and keep it's apostrophe",
    'a `#` in quotes starts no comment'
  )
  assert.equal(
    written(`goal: "'Quoted' word first, then a dash - and 100% done"`),
    "'Quoted' word first, then a dash - and 100% done"
  )
  // "A long goal over several lines": folded, plain and in both kinds of quotes.
  assert.equal(
    written(
      "goal: Keep a change's page open when the change is archived, with the groups,\n  the view and the artifact that the person chose on it, and go back with it"
    ),
    "Keep a change's page open when the change is archived, with the groups, the view and the artifact that the person chose on it, and go back with it"
  )
  assert.equal(
    written(
      `goal: "Keep it's \\"open\\" page: when a change is archived, follow it, with\n  'single' and \\"double\\" quotes in a text long enough for the writer to fold"`
    ),
    `Keep it's "open" page: when a change is archived, follow it, with 'single' and "double" quotes in a text long enough for the writer to fold`
  )
  assert.equal(
    written(
      `goal: 'Show: a goal that needs quotes because of its colon, and that is long\n  enough to be folded by the writer onto a second and even a third line, with\n  "quotes" inside'`
    ),
    'Show: a goal that needs quotes because of its colon, and that is long enough to be folded by the writer onto a second and even a third line, with "quotes" inside'
  )
  // "A long link in a goal": the CLI ends a line within a word that is too long for it, with a `\`.
  assert.equal(
    written(
      'goal: "Fix #12: follow\n  https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md\\\n  #panels"'
    ),
    'Fix #12: follow https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md#panels'
  )
  // "A goal with line breaks".
  assert.equal(
    written('goal: |-\n  First line of the goal\n  Second line of the goal'),
    'First line of the goal Second line of the goal'
  )
  // "No goal": the CLI takes a blank one and writes it so.
  assert.equal(written('goal: " "'), undefined)
  assert.equal(written(''), undefined)
  assert.equal(goal(undefined), undefined, 'no `.openspec.yaml`')
})

test('reads a `goal:` written by hand, and the keys around it as before', () => {
  const goal = (text: string) => readMetadata(text).goal
  assert.equal(
    goal('goal: Read changes in the worker # short'),
    'Read changes in the worker'
  )
  assert.equal(goal('goal: "Read changes" # short'), 'Read changes')
  assert.equal(goal("goal: 'It''s read' # short"), "It's read")
  assert.equal(
    goal('goal: "Fix issue #12: keep the \\"open\\" page"'),
    'Fix issue #12: keep the "open" page',
    '"A quoted goal"'
  )
  assert.equal(
    goal('goal: Fix issue#12'),
    'Fix issue#12',
    'a `#` within a word starts no comment'
  )
  assert.equal(
    goal('goal: >\n  Two lines,\n\n  and a blank one\n'),
    'Two lines, and a blank one'
  )
  assert.equal(
    goal('goal: |-\n  Say "it" # as it is'),
    'Say "it" # as it is',
    "a block's text stands as it is"
  )
  assert.equal(goal('goal: "A \\q that YAML lacks"'), 'A \\q that YAML lacks')
  assert.equal(
    goal('goal: "\\x41\\u00f1\\U0001F600\\_b\\tc \\\\ d\\/e"'),
    'Añ😀 b c \\ d/e',
    "YAML's escapes"
  )
  assert.equal(
    goal('goal: "A path C:\\\\\n  and more"'),
    'A path C:\\ and more',
    'an escaped `\\` joins no lines'
  )
  assert.equal(goal('goal: "Never closed'), '"Never closed')
  for (const text of [
    'goal:',
    'goal: # later',
    "goal: ''",
    'goal: ""',
    'goal: |-',
    '  goal: indented',
    'goals: no',
  ]) {
    assert.equal(goal(text), undefined, text)
  }
  // The lines of a goal are its own, and the next key ends it.
  assert.deepEqual(
    readMetadata(
      'goal: First\r\n  schema: second\r\nschema: research-first\r\ncreated: 2026-12-25\r\nskip_specs: true\r\n'
    ),
    {
      schema: 'research-first',
      skipSpecs: true,
      created: '2026-12-25',
      goal: 'First schema: second',
    }
  )
  assert.equal(goal('goal: First\n# a comment\n  not of the goal\n'), 'First')
})

test('reads a `goal:` with the special characters that a pasted text can hold', () => {
  const goal = (text: string) =>
    readMetadata(`schema: spec-driven\n${text}\ncreated: 2026-12-25\n`).goal
  // The CLI writes a line and a paragraph separator as they are, in the middle of the line.
  for (const separator of ['\u2028', '\u2029']) {
    assert.equal(
      goal(`goal: Paste the brief${separator}and keep it`),
      'Paste the brief and keep it'
    )
    assert.equal(
      goal(`goal: "Paste: the brief${separator}and keep it"`),
      'Paste: the brief and keep it'
    )
  }
  // A no-break space isn't white space in YAML, so a `#` after one starts no comment.
  assert.equal(
    goal('goal: Close issue\u00a0#12 in the panel'),
    'Close issue #12 in the panel'
  )
  assert.equal(goal('goal: Close issue\u00a0#12 # later'), 'Close issue #12')
  assert.equal(goal('goal: Close it\n  now\t# later'), 'Close it now')
})

test('cuts a goal over 300 characters, so that Orca takes the layout', () => {
  const goal = (text: string) => readMetadata(`goal: ${text}\n`).goal
  assert.equal(goal('a'.repeat(300)), 'a'.repeat(300))
  assert.equal(goal('a'.repeat(301)), `${'a'.repeat(299)}…`)
  assert.equal(
    goal('word '.repeat(4000)),
    `${'word '.repeat(59)}word…`,
    'no space before the ellipsis'
  )
  assert.equal(
    goal('😀'.repeat(301)),
    `${'😀'.repeat(299)}…`,
    'no half of an emoji'
  )
})

test('gives a change its goal, active or archived, and nothing from its proposal without one', async () => {
  await withChanges(
    {
      'add-scan/.openspec.yaml': [
        'schema: spec-driven\ngoal: Read changes in the worker\n',
        1,
      ],
      'add-scan/proposal.md': [
        '# Proposal\n\n## Why\n\nThe panel reads nothing.\n',
        1,
      ],
      'no-goal/.openspec.yaml': ['schema: spec-driven\ngoal: " "\n', 2],
      'no-goal/proposal.md': [
        '# Proposal\n\n## Why\n\nThe panel reads nothing.\n',
        2,
      ],
      'no-yaml/proposal.md': [
        '# Proposal\n\n## Why\n\nThe panel reads nothing.\n',
        3,
      ],
      'archive/2026-12-16-tidy-up/.openspec.yaml': ['goal: Tidy up\n', 4],
    },
    async (changesDir) => {
      const goals = (changes: readonly { name: string; goal?: string }[]) =>
        changes.map((change) => [
          change.name,
          'goal' in change ? change.goal : 'none',
        ])
      assert.deepEqual(goals(readChanges(changesDir)), [
        ['add-scan', 'Read changes in the worker'],
        ['no-goal', 'none'],
        ['no-yaml', 'none'],
      ])
      assert.deepEqual(goals(readArchive(changesDir).changes), [
        ['2026-12-16-tidy-up', 'Tidy up'],
      ])
    }
  )
})

test('gives no artifacts for a schema other than spec-driven', () => {
  assert.deepEqual(
    states(
      ['proposal.md', 'design.md', 'tasks.md'],
      'schema: research-first\n'
    ),
    []
  )
})

// Whole seconds, so a time set with `utimes` reads back exactly.
const now = Math.floor(Date.now() / 1000) * 1000
/** `minutes` before the tests started. */
const ago = (minutes: number) => new Date(now - minutes * 60_000)

/**
 * Runs `use` on a new temporary `changes` folder holding `files` (a path under it, its text and how
 * many minutes ago it changed; a path ending in `/` is an empty folder), and removes it after.
 */
async function withChanges(
  files: Record<string, [text: string, minutesAgo: number]>,
  use: (changesDir: string) => Promise<void>
): Promise<void> {
  const root = await mkdtemp(`${tmpdir()}/openspec-scan-`)
  try {
    const changesDir = `${root}/changes`
    await mkdir(changesDir)
    for (const [path, [text, minutes]] of Object.entries(files)) {
      const full = `${changesDir}/${path.replace(/\/$/, '')}`
      if (path.endsWith('/')) {
        await mkdir(full, { recursive: true })
      } else {
        await mkdir(full.slice(0, full.lastIndexOf('/')), { recursive: true })
        await writeFile(full, text)
      }
      await utimes(full, ago(minutes), ago(minutes))
    }
    // Empty folders last, since adding a file sets its folder's time.
    for (const [path, [, minutes]] of Object.entries(files)) {
      if (path.endsWith('/'))
        await utimes(`${changesDir}/${path}`, ago(minutes), ago(minutes))
    }
    await use(changesDir)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('reads one change per folder, leaving out `archive` and plain files', async () => {
  await withChanges(
    {
      'archive/2026-01-01-old/tasks.md': ['- [ ] 1.1 Archived', 1],
      'README.md': ['Not a change', 1],
      'add-scan/.openspec.yaml': [
        'schema: spec-driven\ncreated: 2026-12-16\n',
        30,
      ],
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': [
        '# Tasks\n\n## 1. Scan\n\n- [x] 1.1 Read the folder\n- [ ] 1.2 Parse\n  the tasks\n',
        20,
      ],
      'try-research/.openspec.yaml': ['schema: research-first\n', 40],
      'try-research/tasks.md': [
        '- [x] 1 One\n- [ ] 2 Two\n- [ ] 3 Three\n',
        40,
      ],
    },
    async (changesDir) => {
      assert.deepEqual(readChanges(changesDir), [
        {
          name: 'add-scan',
          completedTasks: 1,
          totalTasks: 2,
          lastModified: ago(20).toISOString(),
          status: 'in-progress',
          created: '2026-12-16',
          artifacts: [
            { id: 'proposal', status: 'done' },
            { id: 'specs', status: 'ready' },
            { id: 'design', status: 'ready' },
            { id: 'tasks', status: 'done' },
          ],
          taskGroups: [
            {
              title: '1. Scan',
              tasks: [
                { id: '1.1', text: 'Read the folder', done: true },
                { id: '1.2', text: 'Parse\nthe tasks', done: false },
              ],
            },
          ],
        },
        // "A change on another schema": its tasks, without artifacts.
        {
          name: 'try-research',
          completedTasks: 1,
          totalTasks: 3,
          lastModified: ago(40).toISOString(),
          status: 'in-progress',
          artifacts: [],
          taskGroups: [
            {
              title: 'Tasks',
              tasks: [
                { id: '1', text: 'One', done: true },
                { id: '2', text: 'Two', done: false },
                { id: '3', text: 'Three', done: false },
              ],
            },
          ],
        },
      ])
    }
  )
})

test('takes `lastModified` from the newest file at any depth, or from the folder when it holds none', async () => {
  await withChanges(
    {
      'nested/proposal.md': ['# Proposal', 60],
      'nested/specs/panel-data/spec.md': ['# Spec', 5],
      'empty/': ['', 15],
      // Only folders, so the change's own folder gives the time.
      'only-folders/specs/': ['', 1],
      'only-folders/': ['', 25],
    },
    async (changesDir) => {
      const changes = readChanges(changesDir)
      assert.deepEqual(
        changes.map((change) => [
          change.name,
          change.lastModified,
          change.status,
        ]),
        [
          ['nested', ago(5).toISOString(), 'no-tasks'],
          ['empty', ago(15).toISOString(), 'no-tasks'],
          ['only-folders', ago(25).toISOString(), 'no-tasks'],
        ]
      )
      assert.deepEqual(
        changes[0]?.artifacts.map((artifact) => artifact.status),
        ['done', 'done', 'ready', 'blocked']
      )
      assert.deepEqual(changes[1]?.taskGroups, [])
    }
  )
})

test("rounds a file's time to the nearest millisecond, as `openspec list` does", async () => {
  await withChanges(
    { 'rounded/tasks.md': ['- [ ] 1.1 Round', 1] },
    async (changesDir) => {
      // 0.6 ms past a whole second: rounding gives the next millisecond, dropping the fraction doesn't.
      await utimes(
        `${changesDir}/rounded/tasks.md`,
        1_000_000_000.0006,
        1_000_000_000.0006
      )
      const [change] = readChanges(changesDir)
      assert.equal(change?.lastModified, '2001-09-09T01:46:40.001Z')
    }
  )
})

test('lists the changes newest first, then by name', async () => {
  await withChanges(
    {
      'b-second/proposal.md': ['', 10],
      'c-newest/proposal.md': ['', 1],
      'a-second/proposal.md': ['', 10],
      'd-oldest/proposal.md': ['', 100],
    },
    async (changesDir) => {
      assert.deepEqual(
        readChanges(changesDir).map((change) => change.name),
        ['c-newest', 'a-second', 'b-second', 'd-oldest']
      )
    }
  )
})

test('follows no link, wherever it points, so it reads nothing outside the `openspec` folder', async () => {
  await withChanges(
    { 'linked/proposal.md': ['# Proposal', 50] },
    async (changesDir) => {
      const outside = `${changesDir}/../outside`
      await mkdir(`${outside}/specs/scan`, { recursive: true })
      await writeFile(`${outside}/tasks.md`, '- [x] 1.1 Not this change\n')
      await writeFile(`${outside}/design.md`, '# Not this design')
      await writeFile(`${outside}/specs/scan/spec.md`, '# Not these specs')
      await writeFile(`${outside}/.openspec.yaml`, 'schema: research-first\n')
      const linked = `${changesDir}/linked`
      for (const name of ['tasks.md', 'design.md', 'specs', '.openspec.yaml']) {
        await symlink(`${outside}/${name}`, `${linked}/${name}`)
      }
      await symlink(`${linked}/missing.md`, `${linked}/notes.md`)
      await symlink(outside, `${changesDir}/linked-change`)
      await symlink(changesDir, `${changesDir}/../linked-changes`)

      const changes = readChanges(changesDir)
      assert.deepEqual(
        changes.map((change) => change.name),
        ['linked']
      )
      // The links and what they point to were all written just now, after `proposal.md`.
      assert.equal(changes[0]?.lastModified, ago(50).toISOString())
      assert.equal(changes[0]?.totalTasks, 0)
      assert.deepEqual(
        changes[0]?.artifacts.map((artifact) => [artifact.id, artifact.status]),
        [
          ['proposal', 'done'],
          ['specs', 'ready'],
          ['design', 'ready'],
          ['tasks', 'blocked'],
        ]
      )
      assert.deepEqual(readChanges(`${changesDir}/../linked-changes`), [])
    }
  )
})

/** A `timing.jsonl` of one session's turns, each `[start, end]` in minutes after 10:00. */
function timingLog(...turns: [number, number][]): string {
  const at = (minutes: number) =>
    new Date(Date.UTC(2026, 11, 19, 10, minutes)).toISOString()
  return turns
    .flatMap(([start, end]) => [
      JSON.stringify({ t: at(start), s: 'a', e: 'prompt' }),
      JSON.stringify({ t: at(end), s: 'a', e: 'stop' }),
    ])
    .join('\n')
}

test("reads a change's busy time from its `timing.jsonl`, active or archived", async () => {
  await withChanges(
    {
      'logged/timing.jsonl': [timingLog([0, 20], [60, 65]), 1],
      'logged/.openspec.yaml': [
        'schema: spec-driven\ncreated: 2026-12-16\n',
        1,
      ],
      'no-turns/timing.jsonl': [
        'not json\n{"t":"2026-12-19T10:00:00.000Z","s":"a","e":"stop"}\n',
        1,
      ],
      'no-log/proposal.md': ['# Proposal', 1],
      'archive/2026-12-18-done/timing.jsonl': [timingLog([0, 73]), 1],
    },
    async (changesDir) => {
      const times = (changes: readonly Change[]) =>
        changes.map((change) => [change.name, change.busyMs, change.created])
      // "Two turns": 20 and 5 minutes.
      assert.deepEqual(times(readChanges(changesDir)), [
        ['logged', 25 * 60_000, '2026-12-16'],
        ['no-log', undefined, undefined],
        ['no-turns', undefined, undefined],
      ])
      // "An archived change": 1 hour 13 minutes.
      assert.deepEqual(times(readArchive(changesDir).changes), [
        ['2026-12-18-done', 73 * 60_000, undefined],
      ])
    }
  )
})

/** A `timing.jsonl` line: an event of kind `e` at `HH:MM` on 2026-12-19, with `fields`. */
function logLine(
  time: string,
  e: string,
  fields: Record<string, unknown> = {}
): string {
  return JSON.stringify({
    t: `2026-12-19T${time}:00.000Z`,
    s: 'a',
    e,
    ...fields,
  })
}

test("reads an archived change's archive time from its `timing.jsonl`, and none for an active change", async () => {
  const archived = [
    logLine('13:40', 'prompt'),
    logLine('13:57', 'phase', { phase: 'archive' }),
    logLine('13:58', 'stop'),
  ]
  await withChanges(
    {
      'archiving/timing.jsonl': [archived.join('\n'), 1],
      'archive/2026-12-19-show-spent-times/timing.jsonl': [
        archived.join('\n'),
        1,
      ],
      'archive/2026-12-19-no-phase/timing.jsonl': [
        [logLine('16:00', 'prompt'), logLine('16:40', 'stop')].join('\n'),
        1,
      ],
      'archive/2026-12-19-no-event/timing.jsonl': ['not json\n', 1],
      'archive/2026-12-19-no-log/proposal.md': ['# Proposal', 1],
    },
    async (changesDir) => {
      const times = (changes: readonly Change[]) =>
        changes.map((change) => [change.name, change.archivedAt])
      // "Archived once", "No archive phase" and "No log".
      assert.deepEqual(
        Object.fromEntries(times(readArchive(changesDir).changes)),
        Object.fromEntries([
          ['2026-12-19-show-spent-times', '2026-12-19T13:57:00.000Z'],
          ['2026-12-19-no-phase', '2026-12-19T16:40:00.000Z'],
          ['2026-12-19-no-event', undefined],
          ['2026-12-19-no-log', undefined],
        ])
      )
      // "An active change": no archive time, and not marked archived.
      const active = readChanges(changesDir)
      assert.deepEqual(
        active.map((change) => ['archivedAt' in change, 'archived' in change]),
        [[false, false]]
      )
    }
  )
})

test("gives each task ticked in a change's `timing.jsonl` its cost", async () => {
  const at = (minutes: number) =>
    new Date(Date.UTC(2026, 11, 19, 10, minutes)).toISOString()
  // Two million output tokens at $20 a million in 1.1's item.
  const use = [{ model: 'claude-opus-5-5', req: 1, out: 2_000_000 }]
  const log = [
    { t: at(0), s: 'a', e: 'phase', phase: 'apply' },
    { t: at(5), s: 'a', e: 'task', id: '1.1', done: true, use },
    { t: at(12), s: 'a', e: 'task', id: '1.2', done: true },
  ]
    .map((event) => JSON.stringify(event))
    .join('\n')
  await withChanges(
    {
      'logged/timing.jsonl': [log, 1],
      'logged/tasks.md': [
        '## 1. Work\n\n- [x] 1.1 First\n- [x] 1.2 Second\n',
        1,
      ],
    },
    async (changesDir) => {
      assert.deepEqual(
        readChanges(changesDir)[0]?.taskGroups.flatMap((group) =>
          group.tasks.map((task) => [task.id, task.cost])
        ),
        [
          ['1.1', 40],
          ['1.2', undefined],
        ]
      )
    }
  )
})

test("gives each task ticked in a change's `timing.jsonl` its busy time", async () => {
  const at = (minutes: number) =>
    new Date(Date.UTC(2026, 11, 19, 10, minutes)).toISOString()
  const log = [
    { t: at(0), s: 'a', e: 'prompt' },
    { t: at(1), s: 'a', e: 'phase', phase: 'apply' },
    { t: at(5), s: 'a', e: 'task', id: '1.1', done: true },
    { t: at(12), s: 'a', e: 'task', id: '1.2', done: true },
    { t: at(13), s: 'a', e: 'stop' },
  ]
    .map((event) => JSON.stringify(event))
    .join('\n')
  await withChanges(
    {
      'logged/timing.jsonl': [log, 1],
      'logged/tasks.md': [
        '## 1. Work\n\n- [x] 1.1 First\n- [x] 1.2 Second\n- [ ] 1.3 Third\n',
        1,
      ],
      'no-log/tasks.md': ['## 1. Work\n\n- [x] 1.1 First\n', 1],
    },
    async (changesDir) => {
      const tasks = readChanges(changesDir).map((change) => [
        change.name,
        change.taskGroups.flatMap((group) =>
          group.tasks.map((task) => [task.id, task.busyMs])
        ),
      ])
      // 1.1 from the phase's start, 1.2 since 1.1; 1.3 never ticked, and no log, no times.
      assert.deepEqual(tasks, [
        [
          'logged',
          [
            ['1.1', 4 * 60_000],
            ['1.2', 7 * 60_000],
            ['1.3', undefined],
          ],
        ],
        ['no-log', [['1.1', undefined]]],
      ])
    }
  )
})

test("reads a change's cost from the requests its `timing.jsonl` records", async () => {
  const line = (time: string, use?: unknown) =>
    JSON.stringify({
      t: `2026-12-19T${time}:00.000Z`,
      s: 'a',
      e: 'stop',
      ...(use ? { use } : {}),
    })
  const opus = [{ model: 'claude-opus-5-5', req: 1, out: 1_000_000 }]
  await withChanges(
    {
      'priced/timing.jsonl': [
        [line('10:00', opus), line('10:05', opus)].join('\n'),
        1,
      ],
      'unpriced/timing.jsonl': [
        line('10:00', [{ model: 'claude-unknown', req: 1, out: 10 }]),
        1,
      ],
      'unrecorded/timing.jsonl': [timingLog([0, 20]), 1],
    },
    async (changesDir) => {
      // Two million output tokens at $20 a million.
      assert.deepEqual(
        readChanges(changesDir).map((change) => [change.name, change.cost]),
        [
          ['priced', 40],
          ['unpriced', undefined],
          ['unrecorded', undefined],
        ]
      )
    }
  )
})

test('gives no busy time for a linked `timing.jsonl`', async () => {
  await withChanges(
    { 'linked/proposal.md': ['# Proposal', 1] },
    async (changesDir) => {
      await writeFile(`${changesDir}/../timing.jsonl`, timingLog([0, 20]))
      await symlink(
        `${changesDir}/../timing.jsonl`,
        `${changesDir}/linked/timing.jsonl`
      )
      assert.equal(readChanges(changesDir)[0]?.busyMs, undefined)
    }
  )
})

test('reads a folder named like `tasks.md`, `.openspec.yaml` or `timing.jsonl` as a missing file', async () => {
  // Only a regular file the listing found is read, so such a folder counts as missing, where reading it
  // used to fail the whole read with EISDIR.
  const odd = (prefix: string) => ({
    [`${prefix}/proposal.md`]: ['# Proposal', 1] as [string, number],
    [`${prefix}/tasks.md/notes.md`]: ['- [x] 1.1 Not a task list\n', 1] as [
      string,
      number,
    ],
    [`${prefix}/.openspec.yaml/notes.md`]: [
      'schema: research-first\ncreated: 2026-12-01\n',
      1,
    ] as [string, number],
    [`${prefix}/timing.jsonl/notes.md`]: [timingLog([0, 20]), 1] as [
      string,
      number,
    ],
  })
  await withChanges(
    { ...odd('odd'), ...odd('archive/2026-12-20-odd') },
    async (changesDir) => {
      const summary = (change: Change | undefined) =>
        change && [
          change.totalTasks,
          change.status,
          change.created,
          change.busyMs,
          change.archivedAt,
        ]
      const [active] = readChanges(changesDir)
      const [archived] = readArchive(changesDir).changes
      for (const change of [active, archived]) {
        assert.deepEqual(
          summary(change),
          [0, 'no-tasks', undefined, undefined, undefined],
          change?.name
        )
        // The default schema, spec-driven, whose tasks artifact still waits for its file.
        assert.deepEqual(
          change?.artifacts.map(({ id, status }) => [id, status]),
          [
            ['proposal', 'done'],
            ['specs', 'ready'],
            ['design', 'ready'],
            ['tasks', 'blocked'],
          ],
          change?.name
        )
      }
      // A change's time too: no log, where reading the folder used to reject with EISDIR.
      assert.equal(readTiming(changesDir, 'odd').kind, 'no-log')
      assert.equal(
        readTiming(changesDir, 'archive/2026-12-20-odd').kind,
        'no-log'
      )
    }
  )
})

test('gives no changes when the `changes` folder is missing', async () => {
  await withChanges({}, async (changesDir) => {
    assert.deepEqual(readChanges(`${changesDir}/missing`), [])
    assert.deepEqual(readChanges(changesDir), [])
  })
})

// The archive.

test('reads one archived change per folder in `archive`, leaving out dot-named folders and plain files', async () => {
  await withChanges(
    {
      'add-scan/tasks.md': ['- [ ] 1.1 Not archived', 1],
      'archive/.gitkeep': ['', 1],
      'archive/README.md': ['Not a change', 1],
      'archive/.drafts/tasks.md': ['- [ ] 1.1 Not a change either', 1],
      'archive/2026-12-14-add-openspec-panel/proposal.md': ['# Proposal', 30],
      'archive/2026-12-14-add-openspec-panel/design.md': ['# Design', 30],
      'archive/2026-12-14-add-openspec-panel/specs/sidebar-panel/spec.md': [
        '# Spec',
        30,
      ],
      'archive/2026-12-14-add-openspec-panel/tasks.md': [
        '## 1. Panel\n\n- [x] 1.1 Draw it\n- [x] 1.2 Test it\n',
        30,
      ],
      'archive/2026-12-15-add-change-list/tasks.md': [
        '- [x] 1.1 List\n- [x] 1.2 Count\n- [ ] 1.3 Never done\n',
        40,
      ],
    },
    async (changesDir) => {
      assert.deepEqual(readArchive(changesDir), {
        changes: [
          {
            name: '2026-12-15-add-change-list',
            archived: true,
            completedTasks: 2,
            totalTasks: 3,
            lastModified: ago(40).toISOString(),
            status: 'in-progress',
            artifacts: [
              { id: 'proposal', status: 'ready' },
              { id: 'specs', status: 'blocked' },
              { id: 'design', status: 'blocked' },
              { id: 'tasks', status: 'done' },
            ],
            taskGroups: [
              {
                title: 'Tasks',
                tasks: [
                  { id: '1.1', text: 'List', done: true },
                  { id: '1.2', text: 'Count', done: true },
                  { id: '1.3', text: 'Never done', done: false },
                ],
              },
            ],
          },
          {
            name: '2026-12-14-add-openspec-panel',
            archived: true,
            completedTasks: 2,
            totalTasks: 2,
            lastModified: ago(30).toISOString(),
            status: 'complete',
            artifacts: ['proposal', 'specs', 'design', 'tasks'].map((id) => ({
              id,
              status: 'done',
            })),
            taskGroups: [
              {
                title: '1. Panel',
                tasks: [
                  { id: '1.1', text: 'Draw it', done: true },
                  { id: '1.2', text: 'Test it', done: true },
                ],
              },
            ],
          },
        ],
        older: 0,
      })
      // The active changes are read as before: none from `archive`, and none marked archived.
      const active = readChanges(changesDir)
      assert.deepEqual(
        active.map((change) => [change.name, 'archived' in change]),
        [['add-scan', false]]
      )
    }
  )
})

test("lists archived changes newest first by their names' dates, then by name, undated ones last, whatever their files' times", async () => {
  // The oldest file in the newest change, and so on up: the reverse of the order wanted.
  const ordered = [
    '2026-12-17-show-actual-changes',
    '2026-12-16-add-progress-lines',
    '2026-12-16-refine-changes-view',
    '2026-12-15-add-change-list',
    '2026-12-14-add-openspec-panel',
    '2025-12-31-last-year',
    'a-trial',
    'old-experiment',
  ]
  const files = Object.fromEntries(
    ordered.map((name, i) => [
      `archive/${name}/proposal.md`,
      ['', 100 - i] as [string, number],
    ])
  )
  await withChanges(files, async (changesDir) => {
    const names = async () =>
      readArchive(changesDir).changes.map((change) => change.name)
    assert.deepEqual(await names(), ordered)
    // "A file edited later": the order stays the same.
    await utimes(
      `${changesDir}/archive/2026-12-15-add-change-list/proposal.md`,
      ago(0),
      ago(0)
    )
    assert.deepEqual(await names(), ordered)
  })
})

/** A `timing.jsonl` whose change was archived at `HH:MM` on 2026-12-19, with a later turn's end. */
const archivedLog = (time: string) =>
  [logLine(time, 'phase', { phase: 'archive' }), logLine('23:59', 'stop')].join(
    '\n'
  )

test('lists archived changes of the same date by when they were archived, those without a log after them by name', async () => {
  // In name order, the reverse of the order wanted within each date.
  const files: Record<string, [string, number]> = {
    'archive/2026-12-19-add-notes/proposal.md': ['', 1],
    'archive/2026-12-19-remember-panel-state/timing.jsonl': [
      archivedLog('06:42'),
      1,
    ],
    'archive/2026-12-19-show-spent-times/timing.jsonl': [
      archivedLog('13:57'),
      1,
    ],
    'archive/2026-12-18-add-tree-guides/proposal.md': ['', 1],
    'archive/a-trial/proposal.md': ['', 1],
    'archive/b-trial/timing.jsonl': [archivedLog('09:00'), 1],
  }
  await withChanges(files, async (changesDir) => {
    const { changes } = readArchive(changesDir)
    // "Archived later the same day" and "One of the day without a log"; the undated ones the same way.
    assert.deepEqual(
      changes.map((change) => change.name),
      [
        '2026-12-19-show-spent-times',
        '2026-12-19-remember-panel-state',
        '2026-12-19-add-notes',
        '2026-12-18-add-tree-guides',
        'b-trial',
        'a-trial',
      ]
    )
  })
})

test('reads the whole day of the 100th archived change, and keeps the ones of it archived last', async () => {
  // 99 newer changes, then three of one day: in name order the cut would keep "a-early".
  const newer = archivedNames(99)
  const files: Record<string, [string, number]> = {
    ...archiveOf(newer, '- [x] 1.1 Done\n'),
    'archive/2026-09-01-a-early/timing.jsonl': [archivedLog('09:00'), 1],
    'archive/2026-09-01-b-late/timing.jsonl': [archivedLog('17:00'), 1],
    'archive/2026-09-01-c-no-log/proposal.md': ['', 1],
    'archive/2026-08-31-older/proposal.md': ['', 1],
  }
  await withChanges(files, async (changesDir) => {
    // A folder of an older day is never opened.
    await chmod(`${changesDir}/archive/2026-08-31-older`, 0o000)
    try {
      const { changes, older } = readArchive(changesDir)
      // "A day across the limit".
      assert.deepEqual(
        changes.map((change) => change.name),
        [...newer, '2026-09-01-b-late']
      )
      assert.equal(older, 3)
    } finally {
      await chmod(`${changesDir}/archive/2026-08-31-older`, 0o755)
    }
  })
})

test('gives no archived changes when `archive` is missing, or when it or `changes` is a link', async () => {
  const none = { changes: [], older: 0 }
  await withChanges({ 'add-scan/proposal.md': ['', 1] }, async (changesDir) => {
    assert.deepEqual(readArchive(changesDir), none)
    assert.deepEqual(readArchive(`${changesDir}/missing`), none)
    // "A linked archive": a folder elsewhere, with a change in it.
    const elsewhere = `${changesDir}/../elsewhere`
    await mkdir(`${elsewhere}/2026-01-01-outside`, { recursive: true })
    await writeFile(
      `${elsewhere}/2026-01-01-outside/tasks.md`,
      '- [x] 1.1 Outside\n'
    )
    await symlink(elsewhere, `${changesDir}/archive`)
    assert.deepEqual(readArchive(changesDir), none)
  })
  await withChanges(
    { 'archive/2026-01-02-inside/tasks.md': ['- [x] 1.1 Inside\n', 1] },
    async (changesDir) => {
      const outside = `${changesDir}/../outside`
      await mkdir(outside)
      await writeFile(`${outside}/design.md`, '# Outside')
      // Links in the archive, and in a change there, are passed over.
      await symlink(outside, `${changesDir}/archive/2026-01-03-linked`)
      await symlink(
        `${outside}/design.md`,
        `${changesDir}/archive/2026-01-02-inside/design.md`
      )
      const { changes } = readArchive(changesDir)
      assert.deepEqual(
        changes.map((change) => [
          change.name,
          change.totalTasks,
          change.artifacts.find((artifact) => artifact.id === 'design')?.status,
        ]),
        [['2026-01-02-inside', 1, 'blocked']]
      )
      // The same archive, reached through a linked `changes`.
      await symlink(changesDir, `${changesDir}/../linked-changes`)
      assert.deepEqual(readArchive(`${changesDir}/../linked-changes`), none)
    }
  )
})

/** `count` archived changes' names, newest first, archived a day apart. */
function archivedNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2026, 11, 17) - i * 24 * 60 * 60_000)
      .toISOString()
      .slice(0, 10)
    return `${date}-change-${i + 1}`
  })
}

/** An archive of `names`, each with the same `tasks.md`. */
const archiveOf = (names: readonly string[], tasks: string) =>
  Object.fromEntries(
    names.map((name) => [
      `archive/${name}/tasks.md`,
      [tasks, 1] as [string, number],
    ])
  )

test('reads the 100 newest archived changes, and only counts the older ones', async () => {
  const names = archivedNames(112)
  await withChanges(
    archiveOf(names, '- [x] 1.1 Done\n'),
    async (changesDir) => {
      const folder = (name: string) => `${changesDir}/archive/${name}`
      // Opening this folder would fail: it is among the older ones, so it is never opened.
      await chmod(folder(names[100]), 0o000)
      try {
        const { changes, older } = readArchive(changesDir)
        assert.deepEqual(
          changes.map((change) => change.name),
          names.slice(0, 100)
        )
        assert.equal(older, 12)
      } finally {
        await chmod(folder(names[100]), 0o755)
      }
      // Among the newest, such a folder fails the read.
      await chmod(folder(names[99]), 0o000)
      try {
        assert.throws(
          () => readArchive(changesDir),
          /EACCES: permission denied/
        )
      } finally {
        await chmod(folder(names[99]), 0o755)
      }
      // One left out, then none.
      for (const name of names.slice(101))
        await rm(folder(name), { recursive: true })
      assert.equal(readArchive(changesDir).older, 1)
      await rm(folder(names[100]), { recursive: true })
      const all = readArchive(changesDir)
      assert.deepEqual([all.changes.length, all.older], [100, 0])
    }
  )
})

/**
 * What Orca (1.4.312) counts in an answer, before it hands it to the panel: it refuses one past
 * 1,048,576 bytes or 10,000 objects. Written after its own code, apart from src/scan.ts's count.
 */
function countedByOrca(answer: unknown): { bytes: number; objects: number } {
  const counted = { bytes: 0, objects: 0 }
  const count = (value: unknown): void => {
    if (value === null || value === undefined || typeof value === 'boolean')
      counted.bytes += 1
    else if (typeof value === 'number') counted.bytes += 8
    else if (typeof value === 'string')
      counted.bytes += new TextEncoder().encode(value).byteLength
    else if (Array.isArray(value)) {
      counted.objects += 1
      counted.bytes += 8
      for (const item of value) {
        counted.bytes += 4
        count(item)
      }
    } else {
      counted.objects += 1
      for (const key of Object.keys(value as object)) {
        counted.bytes += 4 + new TextEncoder().encode(key).byteLength
        count((value as Record<string, unknown>)[key])
      }
    }
  }
  count(answer)
  return counted
}

test('keeps the archived changes within what Orca lets a worker answer, and counts the rest as older', async () => {
  const names = archivedNames(40)
  /** Reads an archive of 40 changes with this `tasks.md`, and checks what comes back. */
  const readFull = async (tasks: string) => {
    let counted = { bytes: 0, objects: 0 }
    let kept = 0
    await withChanges(archiveOf(names, tasks), async (changesDir) => {
      const { changes, older } = readArchive(changesDir)
      kept = changes.length
      assert.ok(kept > 0 && kept < 40, `some of them: ${kept}`)
      assert.deepEqual(
        changes.map((change) => change.name),
        names.slice(0, kept),
        'the newest'
      )
      assert.equal(older, 40 - kept)
      counted = countedByOrca({ kind: 'changes', changes, older })
      assert.ok(
        counted.bytes <= 1_048_576 && counted.objects <= 10_000,
        JSON.stringify(counted)
      )
    })
    // With one more like them, the answer would pass the limit kept below Orca's.
    return {
      bytes: (counted.bytes * (kept + 1)) / kept > 1_000_000,
      objects: (counted.objects * (kept + 1)) / kept > 9_500,
    }
  }
  // One task of 50,000 bytes each, half as many characters: the bytes run out first.
  assert.deepEqual(await readFull(`- [x] 1.1 ${'é'.repeat(25_000)}\n`), {
    bytes: true,
    objects: false,
  })
  // 400 short tasks each: the objects run out first.
  assert.deepEqual(await readFull('- [x] 1 A\n'.repeat(400)), {
    bytes: false,
    objects: true,
  })
})

test('stops at an archived change too large for any answer, counting it and the rest as older', async () => {
  const [newest, next] = archivedNames(2)
  await withChanges(
    {
      ...archiveOf([newest], `- [x] 1.1 ${'a'.repeat(1_000_001)}\n`),
      ...archiveOf([next], '- [x] 1.1 Done\n'),
    },
    async (changesDir) =>
      assert.deepEqual(readArchive(changesDir), { changes: [], older: 2 })
  )
})

// panel-data, "Reading one change's time"

/** A breakdown's phases as `[name, ms]`, or the answer's kind when there is none. */
function phasesOf(answer: Awaited<ReturnType<typeof readTiming>>): unknown {
  return answer.kind === 'timing'
    ? answer.breakdown.phases.map((phase) => [phase.phase, phase.ms])
    : answer.kind
}

test("reads an active or an archived change's time breakdown by its key", async () => {
  const log = [
    logLine('10:00', 'prompt', { ms: 0 }),
    logLine('10:01', 'phase', { phase: 'apply', ms: 0 }),
    logLine('10:05', 'task', { id: '1.1', done: true, ms: 4 * 60_000 }),
  ].join('\n')
  await withChanges(
    {
      'active/timing.jsonl': [log, 1],
      'archive/2026-12-20-done/timing.jsonl': [log, 1],
      'no-log/proposal.md': ['# Proposal', 1],
      'no-events/timing.jsonl': ['not json', 1],
    },
    async (changesDir) => {
      // The prompt before the phase line starts a phase without a name, as `pnpm run timing` shows it.
      const phases = [
        [undefined, 0],
        ['apply', 4 * 60_000],
      ]
      assert.deepEqual(phasesOf(readTiming(changesDir, 'active')), phases)
      // "An archived change"
      assert.deepEqual(
        phasesOf(readTiming(changesDir, 'archive/2026-12-20-done')),
        phases
      )
      assert.equal(
        phasesOf(readTiming(changesDir, '2026-12-20-done')),
        'no-log'
      )
      assert.equal(phasesOf(readTiming(changesDir, 'no-log')), 'no-log')
      assert.equal(phasesOf(readTiming(changesDir, 'no-events')), 'no-log')
      assert.equal(phasesOf(readTiming(changesDir, 'missing')), 'no-log')
    }
  )
})

test('reads nothing outside the changes for a key that names no change folder', async () => {
  await withChanges(
    { 'active/proposal.md': ['# Proposal', 1] },
    async (changesDir) => {
      const log = logLine('10:00', 'prompt', { ms: 0 })
      // Logs a key could reach if it were joined into a path.
      await mkdir(`${changesDir}/../specs`, { recursive: true })
      await writeFile(`${changesDir}/../specs/timing.jsonl`, log)
      await writeFile(`${changesDir}/timing.jsonl`, log)
      await mkdir(`${changesDir}/archive`, { recursive: true })
      await writeFile(`${changesDir}/archive/timing.jsonl`, log)
      // "A name outside the changes"
      for (const key of [
        '../specs',
        'archive/../../specs',
        '.',
        'archive',
        'archive/',
        'active/..',
        '',
      ]) {
        assert.equal(phasesOf(readTiming(changesDir, key)), 'no-log', key)
      }
    }
  )
})

test('follows no link to a change folder or its log', async () => {
  await withChanges(
    { 'real/proposal.md': ['# Proposal', 1] },
    async (changesDir) => {
      const outside = `${changesDir}/../outside`
      await mkdir(outside, { recursive: true })
      await writeFile(
        `${outside}/timing.jsonl`,
        logLine('10:00', 'prompt', { ms: 0 })
      )
      await symlink(outside, `${changesDir}/linked`)
      await symlink(
        `${outside}/timing.jsonl`,
        `${changesDir}/real/timing.jsonl`
      )
      assert.equal(phasesOf(readTiming(changesDir, 'linked')), 'no-log')
      assert.equal(phasesOf(readTiming(changesDir, 'real')), 'no-log')
    }
  )
})

// What the reader remembers between reads (see `ReaderMemory`): the worker passes it one memory for
// each list of a `changes` folder, so that a read that finds nothing new parses nothing.

test('gives back the same objects for folders that read the same, with a memory, and new ones without', async () => {
  await withChanges(
    {
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': ['- [x] 1.1 Read\n- [ ] 1.2 Parse\n', 20],
      'add-scan/timing.jsonl': [timingLog([0, 20]), 20],
      'empty/': ['', 15],
      'archive/2026-12-18-done/tasks.md': ['- [x] 1.1 Done\n', 10],
      'archive/2026-12-18-done/timing.jsonl': [archivedLog('10:00'), 10],
      'archive/2026-12-17-older/proposal.md': ['# Proposal', 10],
    },
    async (changesDir) => {
      const memory = { active: readerMemory(), archived: readerMemory() }
      const active = readChanges(changesDir, memory.active)
      const archive = readArchive(changesDir, memory.archived)
      // The memory changes nothing of what a read gives.
      assert.deepEqual(active, readChanges(changesDir))
      assert.deepEqual(archive, readArchive(changesDir))
      assert.deepEqual(
        [active.map((change) => change.name), archive.changes.length],
        [['empty', 'add-scan'], 2]
      )
      const again = readChanges(changesDir, memory.active)
      const archiveAgain = readArchive(changesDir, memory.archived)
      assert.deepEqual(
        [again.length, archiveAgain.changes.length, archiveAgain.older],
        [2, 2, 0]
      )
      for (const [n, change] of again.entries())
        assert.equal(change, active[n], `the same ${change.name}`)
      for (const [n, change] of archiveAgain.changes.entries()) {
        assert.equal(change, archive.changes[n], `the same ${change.name}`)
      }
      // Without a memory each read makes its own.
      assert.notEqual(readChanges(changesDir)[0], readChanges(changesDir)[0])
    }
  )
})

test('reads a tick that keeps the size of `tasks.md`, even at the time the file had', async () => {
  await withChanges(
    {
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': ['- [ ] 1.1 Read\n- [ ] 1.2 Parse\n', 20],
    },
    async (changesDir) => {
      const memory = readerMemory()
      const [before] = readChanges(changesDir, memory)
      const tasks = `${changesDir}/add-scan/tasks.md`
      await writeFile(tasks, '- [x] 1.1 Read\n- [ ] 1.2 Parse\n')
      await utimes(tasks, ago(20), ago(20))
      const [after] = readChanges(changesDir, memory)
      assert.deepEqual([before?.completedTasks, after?.completedTasks], [0, 1])
      assert.deepEqual(
        [before?.lastModified, after?.lastModified],
        [ago(20).toISOString(), ago(20).toISOString()]
      )
      assert.equal(
        readChanges(changesDir, memory)[0],
        after,
        'the same object from then on'
      )
    }
  )
})

test('reads a `.openspec.yaml` that changed, even at the time the file had', async () => {
  await withChanges(
    {
      'add-scan/.openspec.yaml': [
        'schema: spec-driven\ncreated: 2026-12-16\n',
        30,
      ],
      'add-scan/proposal.md': ['# Proposal', 20],
    },
    async (changesDir) => {
      const memory = readerMemory()
      /** The change as [the day it was created, its artifacts' states, when it last changed]. */
      const read = async () => {
        const [change] = readChanges(changesDir, memory)
        return [
          change?.created,
          change?.artifacts.map((artifact) => artifact.status),
          change?.lastModified,
        ]
      }
      const newest = ago(20).toISOString()
      assert.deepEqual(await read(), [
        '2026-12-16',
        ['done', 'ready', 'ready', 'blocked'],
        newest,
      ])
      const metadata = `${changesDir}/add-scan/.openspec.yaml`
      await writeFile(
        metadata,
        'schema: spec-driven\ncreated: 2026-12-17\nskip_specs: true\n'
      )
      await utimes(metadata, ago(30), ago(30))
      assert.deepEqual(await read(), [
        '2026-12-17',
        ['done', 'skipped', 'ready', 'blocked'],
        newest,
      ])
    }
  )
})

test('reads a longer log, and a file added or removed, while the newest file stays the same', async () => {
  await withChanges(
    {
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': ['- [ ] 1.1 Read\n', 5],
      'add-scan/timing.jsonl': [timingLog([0, 20]), 30],
    },
    async (changesDir) => {
      const memory = readerMemory()
      const folder = `${changesDir}/add-scan`
      /** The change as [its busy time in minutes, its artifacts' states, when it last changed]. */
      const read = async () => {
        const [change] = readChanges(changesDir, memory)
        const states = change?.artifacts.map((artifact) => artifact.status)
        return {
          change,
          shown: [(change?.busyMs ?? 0) / 60_000, states, change?.lastModified],
        }
      }
      const newest = ago(5).toISOString()
      const first = await read()
      assert.deepEqual(first.shown, [
        20,
        ['done', 'ready', 'ready', 'done'],
        newest,
      ])
      // A second turn in the log, written at the log's old time.
      await writeFile(`${folder}/timing.jsonl`, timingLog([0, 20], [60, 65]))
      await utimes(`${folder}/timing.jsonl`, ago(30), ago(30))
      const longer = await read()
      assert.deepEqual(longer.shown, [
        25,
        ['done', 'ready', 'ready', 'done'],
        newest,
      ])
      // A design, older than the newest file.
      await writeFile(`${folder}/design.md`, '# Design')
      await utimes(`${folder}/design.md`, ago(30), ago(30))
      assert.deepEqual((await read()).shown, [
        25,
        ['done', 'ready', 'done', 'done'],
        newest,
      ])
      await rm(`${folder}/design.md`)
      const undone = await read()
      assert.deepEqual(undone.shown, longer.shown)
      assert.notEqual(
        undone.change,
        longer.change,
        'read anew, not taken from before the design'
      )
    }
  )
})

test("reads a change's new time when a file of it was only touched", async () => {
  await withChanges(
    {
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': ['- [ ] 1.1 Read\n', 20],
    },
    async (changesDir) => {
      const memory = readerMemory()
      const [before] = readChanges(changesDir, memory)
      await utimes(`${changesDir}/add-scan/proposal.md`, ago(1), ago(1))
      const [after] = readChanges(changesDir, memory)
      assert.deepEqual(
        [before?.lastModified, after?.lastModified],
        [ago(20).toISOString(), ago(1).toISOString()]
      )
      assert.deepEqual(
        { ...after, lastModified: '' },
        { ...before, lastModified: '' },
        'nothing else differs'
      )
    }
  )
})

test('forgets a change that went away, and an archived change once it is past the newest 100', async () => {
  // Newest first, a day apart: the first one is archived later, below.
  const names = archivedNames(101)
  await withChanges(
    {
      ...archiveOf(names.slice(1), '- [x] 1.1 Done\n'),
      'add-scan/tasks.md': ['- [ ] 1.1 Read\n', 1],
      'update-readme/tasks.md': ['- [ ] 1.1 Write\n', 2],
    },
    async (changesDir) => {
      const active = readerMemory()
      const archived = readerMemory()
      readChanges(changesDir, active)
      const all = readArchive(changesDir, archived)
      assert.deepEqual(
        [[...active.folders.keys()].sort(), archived.folders.size],
        [['add-scan', 'update-readme'], 100]
      )
      assert.ok(archived.folders.has(names[100]), 'the oldest of the 100')
      await rm(`${changesDir}/update-readme`, { recursive: true })
      await mkdir(`${changesDir}/archive/${names[0]}`)
      await writeFile(
        `${changesDir}/archive/${names[0]}/tasks.md`,
        '- [x] 1.1 Done\n'
      )
      const left = readChanges(changesDir, active)
      assert.deepEqual(
        [left.map((change) => change.name), [...active.folders.keys()]],
        [['add-scan'], ['add-scan']]
      )
      const { changes, older } = readArchive(changesDir, archived)
      assert.deepEqual(
        [changes.length, older, changes[0]?.name],
        [100, 1, names[0]]
      )
      assert.equal(
        changes[1],
        all.changes[0],
        'the ones still read are the same objects'
      )
      assert.deepEqual(
        [
          archived.folders.size,
          archived.folders.has(names[0]),
          archived.folders.has(names[100]),
        ],
        [100, true, false]
      )
      // Without an archive at all, none is remembered.
      await rm(`${changesDir}/archive`, { recursive: true })
      assert.deepEqual(readArchive(changesDir, archived), {
        changes: [],
        older: 0,
      })
      assert.equal(archived.folders.size, 0)
    }
  )
})

test('keeps what it remembers through a read that fails', async () => {
  await withChanges(
    {
      'add-scan/tasks.md': ['- [ ] 1.1 Read\n', 1],
      'update-readme/tasks.md': ['- [ ] 1.1 Write\n', 2],
    },
    async (changesDir) => {
      const memory = readerMemory()
      const [first] = readChanges(changesDir, memory)
      await chmod(`${changesDir}/update-readme`, 0o000)
      try {
        assert.throws(
          () => readChanges(changesDir, memory),
          /EACCES: permission denied/
        )
      } finally {
        await chmod(`${changesDir}/update-readme`, 0o755)
      }
      assert.equal(memory.folders.size, 2)
      assert.equal(readChanges(changesDir, memory)[0], first)
    }
  )
})

test('counts the archived changes toward an answer the same from its memory', async () => {
  const [newest, large, last] = archivedNames(3)
  await withChanges(
    {
      ...archiveOf([newest, last], '- [x] 1.1 Done\n'),
      // Too large for any answer: the read stops at it, as without a memory.
      ...archiveOf([large], `- [x] 1.1 ${'a'.repeat(1_000_001)}\n`),
    },
    async (changesDir) => {
      const memory = readerMemory()
      const expected = readArchive(changesDir)
      assert.deepEqual(
        [expected.changes.map((change) => change.name), expected.older],
        [[newest], 2]
      )
      assert.deepEqual(readArchive(changesDir, memory), expected)
      assert.deepEqual(
        readArchive(changesDir, memory),
        expected,
        'weighed from the memory'
      )
      assert.equal(
        memory.folders.size,
        3,
        'the ones the answer leaves out are remembered too'
      )
    }
  )
})

// One of a change's documents (panel-data, "Reading one change's proposal" and "Reading one change's design").

/** The two documents, each with the other's file, which a read of it must not take. */
const documents = [
  ['proposal', 'proposal.md', 'design.md'],
  ['design', 'design.md', 'proposal.md'],
] as const

test("reads an active or an archived change's document by its key, and finds its file", async () => {
  for (const [document, file, other] of documents)
    await withChanges(
      {
        [`add-scan/${file}`]: ['# Title\n\n## Why\n', 1],
        [`add-scan/${other}`]: ['# Other', 1],
        [`archive/2026-12-20-done/${file}`]: ['', 1],
        [`no-document/${other}`]: ['# Other', 1],
      },
      async (changesDir) => {
        assert.deepEqual(readDocument(changesDir, 'add-scan', document), {
          kind: 'document',
          text: '# Title\n\n## Why\n',
        })
        assert.equal(
          findDocument(changesDir, 'add-scan', document),
          `${changesDir}/add-scan/${file}`
        )
        // "An archived change", with a file that is still empty.
        const done = 'archive/2026-12-20-done'
        assert.deepEqual(readDocument(changesDir, done, document), {
          kind: 'document',
          text: '',
        })
        assert.equal(
          findDocument(changesDir, done, document),
          `${changesDir}/${done}/${file}`
        )
        for (const key of [
          'no-document',
          'missing',
          '2026-12-20-done',
          'archive/add-scan',
        ]) {
          assert.deepEqual(
            readDocument(changesDir, key, document),
            { kind: 'no-document' },
            key
          )
          assert.equal(findDocument(changesDir, key, document), undefined, key)
        }
      }
    )
})

test('reads and finds no document outside the changes, nor through a link', async () => {
  for (const [document, file] of documents)
    await withChanges(
      { 'real/tasks.md': ['', 1], [`folder/${file}/a.md`]: ['', 1] },
      async (changesDir) => {
        // Documents a key could reach if it were joined into a path, or a link followed.
        const outside = `${changesDir}/../specs`
        await mkdir(outside, { recursive: true })
        await mkdir(`${changesDir}/archive`, { recursive: true })
        for (const dir of [outside, changesDir, `${changesDir}/archive`])
          await writeFile(`${dir}/${file}`, '# Secret')
        await symlink(outside, `${changesDir}/linked`)
        await symlink(`${outside}/${file}`, `${changesDir}/real/${file}`)
        const keys = [
          '../specs',
          'archive/../../specs',
          '.',
          'archive',
          'archive/',
          'real/..',
          '',
          'linked',
          'real',
          'folder',
        ]
        for (const key of keys) {
          assert.deepEqual(
            readDocument(changesDir, key, document),
            { kind: 'no-document' },
            key
          )
          assert.equal(findDocument(changesDir, key, document), undefined, key)
        }
      }
    )
})

// panel-data, "Length of a proposal" and "Length of a design"

test('reads a document of up to 65,536 characters, and finds the file of a longer one', async () => {
  // Characters, not bytes: each of these takes two.
  const text = 'é'.repeat(65_536)
  for (const [document, file] of documents)
    await withChanges(
      { [`long/${file}`]: [text, 1], [`longer/${file}`]: [`${text}.`, 1] },
      async (changesDir) => {
        assert.deepEqual(readDocument(changesDir, 'long', document), {
          kind: 'document',
          text,
        })
        assert.deepEqual(readDocument(changesDir, 'longer', document), {
          kind: 'too-long',
        })
        assert.equal(
          findDocument(changesDir, 'longer', document),
          `${changesDir}/longer/${file}`
        )
      }
    )
})
