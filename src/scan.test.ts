import { mkdir, mkdtemp, rm, symlink, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { assert, test } from 'orca/testing'
import { artifactStates, parseTasks, readChanges, readMetadata } from './scan'

/** Each task as `id done text`, the group's title first: what a test compares. */
function outline(text: string): string[][] {
  return parseTasks(text).taskGroups.map((group) => [
    group.title,
    ...group.tasks.map((task) => `${task.id} ${task.done ? 'x' : '-'} ${task.text}`)
  ])
}

test("counts the task lines the CLI counts, and only `x` or `X` as checked", () => {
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
      '- plain note'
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
      ['1.10', false]
    ]
  )
})

test('derives the status as `openspec list` does', () => {
  assert.equal(parseTasks('').status, 'no-tasks')
  assert.equal(parseTasks('# Tasks\n\n## 1. Notes\n\nNothing to do.\n').status, 'no-tasks')
  assert.equal(parseTasks('- [x] 1 Done\n- [X] 2 Done').status, 'complete')
  assert.equal(parseTasks('- [x] 1 Done\n- [ ] 2 Not yet').status, 'in-progress')
})

test('reads CRLF line endings as LF ones', () => {
  const text = '# Tasks\n\n## 1. Group\n\n- [x] 1.1 First\n  continued\n- [ ] 1.2 Second\n\n## 2. Next\n- [~] 2.1 Third\n'
  assert.deepEqual(parseTasks(text.replace(/\n/g, '\r\n')), parseTasks(text))
  assert.deepEqual(outline(text.replace(/\n/g, '\r\n')), [
    ['1. Group', '1.1 x First\ncontinued', '1.2 - Second'],
    ['2. Next', '2.1 - Third']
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
    '- [ ] 4.1 Last'
  ].join('\n')
  assert.deepEqual(outline(text), [
    ['Tasks', '0.1 - Before any group'],
    ['1. First', '1.1 x Under the sub-heading, still in the first group', '1.2 - Still in the first group'],
    ['2. Notes only'],
    ['', '3.1 - Under an empty heading'],
    ['4. Closed heading', '4.1 - Last']
  ])
})

test('leaves out the leading "Tasks" group when no task comes before the first heading', () => {
  assert.deepEqual(outline('# Tasks\n\nIntro text.\n\n## 1. Only\n- [ ] 1.1 Task'), [['1. Only', '1.1 - Task']])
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
    '- [ ] 1.2 another task'
  ]
  for (const stop of stops) {
    const text = ['- [ ] 1.1 First line', '  second line', stop, '  not part of the task'].join('\n')
    const first = parseTasks(text).taskGroups[0]?.tasks[0]
    assert.equal(first?.text, 'First line\nsecond line', `stopped by ${JSON.stringify(stop)}`)
  }
  // Wrapped text that only looks like markup still continues the task.
  const wrapped = parseTasks(
    ['- [ ] 2.1 Fix', '#2227 and', '<Widget> and', '<= 5 too', '\tindented with a tab'].join('\n')
  )
  assert.equal(wrapped.taskGroups[0]?.tasks[0]?.text, 'Fix\n#2227 and\n<Widget> and\n<= 5 too\nindented with a tab')
  // A hard line break's trailing backslash is dropped; an escaped one stays.
  const breaks = parseTasks(['- [ ] 3.1 Broken here\\', 'and on', '- [ ] 3.2 Escaped \\\\', 'and on'].join('\n'))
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
    '- [ ] Also without a number'
  ].join('\n')
  assert.deepEqual(outline(text), [
    [
      '1. Numbers',
      '1.1 - With a number',
      '1.2 - With a trailing dot',
      '3 - Without a number',
      '10 - A single number',
      '5 - 1.5x faster is text, not a number'
    ],
    ['2. More', '2.1 - with its text on the next line', '7 - Also without a number']
  ])
})

/** Each artifact as `id status`, in order: what a test compares. */
function states(files: readonly string[], metadata?: string): string[] {
  return artifactStates(files, readMetadata(metadata)).map((artifact) => `${artifact.id} ${artifact.status}`)
}

test('marks each spec-driven artifact done when its file exists', () => {
  assert.deepEqual(states(['proposal.md', 'specs/panel-data/spec.md', 'design.md', 'tasks.md', '.openspec.yaml']), [
    'proposal done',
    'specs done',
    'design done',
    'tasks done'
  ])
  assert.deepEqual(states([]), ['proposal ready', 'specs blocked', 'design blocked', 'tasks blocked'])
  assert.deepEqual(states(['tasks.md']), ['proposal ready', 'specs blocked', 'design blocked', 'tasks done'])
})

test('counts any `*.md` under `specs/` as the specs, outside dot-named folders and files', () => {
  const specs = (file: string) => states(['proposal.md', file])[1]
  assert.equal(specs('specs/spec.md'), 'specs done')
  assert.equal(specs('specs/a/b/notes.md'), 'specs done')
  for (const file of ['specs/a/spec.txt', 'specs/.drafts/spec.md', 'specs/a/.spec.md', 'specs.md', 'other/specs/a.md', 'specs']) {
    assert.equal(specs(file), 'specs ready', file)
  }
})

test('makes an artifact ready once what it requires is done, and blocked until then', () => {
  // "Artifacts still to write": the specs entry is ready and the tasks entry blocked.
  assert.deepEqual(states(['proposal.md', 'design.md']), ['proposal done', 'specs ready', 'design done', 'tasks blocked'])
  assert.deepEqual(states(['proposal.md']), ['proposal done', 'specs ready', 'design ready', 'tasks blocked'])
  assert.deepEqual(states(['proposal.md', 'specs/a/spec.md']), [
    'proposal done',
    'specs done',
    'design ready',
    'tasks blocked'
  ])
})

test('skips the specs with `skip_specs: true`, unless spec files exist', () => {
  // "Specs skipped": the specs entry is skipped, and the tasks entry ready, since it blocks nothing.
  const yaml = 'schema: spec-driven\ncreated: 2026-12-16\nskip_specs: true\n'
  assert.deepEqual(states(['proposal.md', 'design.md'], yaml), ['proposal done', 'specs skipped', 'design done', 'tasks ready'])
  assert.deepEqual(states(['proposal.md', 'design.md', 'specs/a/spec.md'], yaml), [
    'proposal done',
    'specs done',
    'design done',
    'tasks ready'
  ])
  assert.deepEqual(states([], yaml), ['proposal ready', 'specs skipped', 'design blocked', 'tasks blocked'])
})

test('reads `.openspec.yaml` line by line, as spec-driven when it is missing', () => {
  assert.deepEqual(readMetadata(undefined), { schema: 'spec-driven', skipSpecs: false })
  assert.deepEqual(readMetadata(''), { schema: 'spec-driven', skipSpecs: false })
  assert.deepEqual(readMetadata('created: 2026-12-16\n'), { schema: 'spec-driven', skipSpecs: false })
  assert.deepEqual(readMetadata('schema: spec-driven\r\nskip_specs: true\r\n'), { schema: 'spec-driven', skipSpecs: true })
  assert.deepEqual(readMetadata('schema: "research-first" # a comment\nskip_specs: True'), {
    schema: 'research-first',
    skipSpecs: true
  })
  assert.deepEqual(readMetadata("schema: 'spec-driven'\nskip_specs: false"), { schema: 'spec-driven', skipSpecs: false })
  // Only a YAML boolean counts, and only a key at the start of a line.
  assert.deepEqual(readMetadata('skip_specs: "true"\n  schema: other\n# schema: other'), {
    schema: 'spec-driven',
    skipSpecs: false
  })
})

test('gives no artifacts for a schema other than spec-driven', () => {
  assert.deepEqual(states(['proposal.md', 'design.md', 'tasks.md'], 'schema: research-first\n'), [])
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
      if (path.endsWith('/')) await utimes(`${changesDir}/${path}`, ago(minutes), ago(minutes))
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
      'add-scan/.openspec.yaml': ['schema: spec-driven\ncreated: 2026-12-16\n', 30],
      'add-scan/proposal.md': ['# Proposal', 30],
      'add-scan/tasks.md': ['# Tasks\n\n## 1. Scan\n\n- [x] 1.1 Read the folder\n- [ ] 1.2 Parse\n  the tasks\n', 20],
      'try-research/.openspec.yaml': ['schema: research-first\n', 40],
      'try-research/tasks.md': ['- [x] 1 One\n- [ ] 2 Two\n- [ ] 3 Three\n', 40]
    },
    async (changesDir) => {
      assert.deepEqual(await readChanges(changesDir), [
        {
          name: 'add-scan',
          completedTasks: 1,
          totalTasks: 2,
          lastModified: ago(20).toISOString(),
          status: 'in-progress',
          artifacts: [
            { id: 'proposal', status: 'done' },
            { id: 'specs', status: 'ready' },
            { id: 'design', status: 'ready' },
            { id: 'tasks', status: 'done' }
          ],
          taskGroups: [
            {
              title: '1. Scan',
              tasks: [
                { id: '1.1', text: 'Read the folder', done: true },
                { id: '1.2', text: 'Parse\nthe tasks', done: false }
              ]
            }
          ]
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
                { id: '3', text: 'Three', done: false }
              ]
            }
          ]
        }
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
      'only-folders/': ['', 25]
    },
    async (changesDir) => {
      const changes = await readChanges(changesDir)
      assert.deepEqual(
        changes.map((change) => [change.name, change.lastModified, change.status]),
        [
          ['nested', ago(5).toISOString(), 'no-tasks'],
          ['empty', ago(15).toISOString(), 'no-tasks'],
          ['only-folders', ago(25).toISOString(), 'no-tasks']
        ]
      )
      assert.deepEqual(changes[0]?.artifacts.map((artifact) => artifact.status), ['done', 'done', 'ready', 'blocked'])
      assert.deepEqual(changes[1]?.taskGroups, [])
    }
  )
})

test("rounds a file's time to the nearest millisecond, as `openspec list` does", async () => {
  await withChanges({ 'rounded/tasks.md': ['- [ ] 1.1 Round', 1] }, async (changesDir) => {
    // 0.6 ms past a whole second: rounding gives the next millisecond, dropping the fraction doesn't.
    await utimes(`${changesDir}/rounded/tasks.md`, 1_000_000_000.0006, 1_000_000_000.0006)
    const [change] = await readChanges(changesDir)
    assert.equal(change?.lastModified, '2001-09-09T01:46:40.001Z')
  })
})

test('lists the changes newest first, then by name', async () => {
  await withChanges(
    {
      'b-second/proposal.md': ['', 10],
      'c-newest/proposal.md': ['', 1],
      'a-second/proposal.md': ['', 10],
      'd-oldest/proposal.md': ['', 100]
    },
    async (changesDir) => {
      assert.deepEqual(
        (await readChanges(changesDir)).map((change) => change.name),
        ['c-newest', 'a-second', 'b-second', 'd-oldest']
      )
    }
  )
})

test('follows no link, wherever it points, so it reads nothing outside the `openspec` folder', async () => {
  await withChanges({ 'linked/proposal.md': ['# Proposal', 50] }, async (changesDir) => {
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

    const changes = await readChanges(changesDir)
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
        ['tasks', 'blocked']
      ]
    )
    assert.deepEqual(await readChanges(`${changesDir}/../linked-changes`), [])
  })
})

test('gives no changes when the `changes` folder is missing', async () => {
  await withChanges({}, async (changesDir) => {
    assert.deepEqual(await readChanges(`${changesDir}/missing`), [])
    assert.deepEqual(await readChanges(changesDir), [])
  })
})
