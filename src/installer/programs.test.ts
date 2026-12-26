import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter } from 'node:path'
import { assert, test } from 'orca/testing'
import { findClaude, findOrca, programRunner } from './programs'

/** Runs `use` in a new temporary folder that holds `programs`, each a shell script, and removes it after. */
async function withPrograms(
  programs: Record<string, string>,
  use: (root: string) => Promise<void>
): Promise<void> {
  const root = await mkdtemp(`${tmpdir()}/installer-`)
  try {
    for (const [path, script] of Object.entries(programs)) {
      const full = `${root}/${path}`
      await mkdir(full.slice(0, full.lastIndexOf('/')), { recursive: true })
      await writeFile(full, `#!/bin/sh\n${script}\n`)
      await chmod(full, 0o755)
    }
    await use(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const path = (...folders: string[]) => ({ PATH: folders.join(delimiter) })

test('finds claude in the first folder of PATH that has it', async () => {
  await withPrograms({ 'b/claude': '', 'c/claude': '' }, async (root) => {
    assert.equal(
      findClaude(path(`${root}/a`, '', `${root}/b`, `${root}/c`), 'darwin'),
      `${root}/b/claude`
    )
  })
})

test('follows a link to claude, as its installer makes one', async () => {
  await withPrograms({ 'versions/2.1.357': '' }, async (root) => {
    await symlink(`${root}/versions/2.1.357`, `${root}/claude`)
    assert.equal(findClaude(path(root), 'darwin'), `${root}/claude`)
  })
})

test("passes over what can't be run in claude's place, and folders that can't be read", async () => {
  await withPrograms(
    {
      'folder/claude/file': '',
      'plain/claude': '',
      'locked/claude': '',
      'good/claude': '',
    },
    async (root) => {
      await chmod(`${root}/plain/claude`, 0o644)
      await chmod(`${root}/locked`, 0o000)
      try {
        const folders = ['folder', 'plain', 'locked', 'good'].map(
          (name) => `${root}/${name}`
        )
        assert.equal(
          findClaude(path(...folders), 'darwin'),
          `${root}/good/claude`
        )
        assert.equal(findClaude(path(...folders.slice(0, 3)), 'darwin'), null)
      } finally {
        await chmod(`${root}/locked`, 0o755)
      }
    }
  )
})

test('finds no claude without one, or without a PATH', async () => {
  await withPrograms({ 'a/other': '' }, async (root) => {
    assert.equal(findClaude(path(`${root}/a`), 'darwin'), null)
    assert.equal(findClaude({}, 'darwin'), null)
  })
})

test('looks for claude.exe on Windows', async () => {
  await withPrograms({ 'a/claude': '', 'b/claude.exe': '' }, async (root) => {
    assert.equal(
      findClaude(path(`${root}/a`, `${root}/b`), 'win32'),
      `${root}/b/claude.exe`
    )
  })
})

test("takes the running app's own orca before one on PATH", async () => {
  await withPrograms({ 'app/bin/orca': '', 'bin/orca': '' }, async (root) => {
    const env = path(`${root}/bin`)
    assert.equal(
      findOrca({ ...env, ORCA_APP_RESOURCES_PATH: `${root}/app` }, 'darwin'),
      `${root}/app/bin/orca`
    )
    assert.equal(
      findOrca({ ...env, ORCA_APP_RESOURCES_PATH: `${root}/gone` }, 'darwin'),
      `${root}/bin/orca`,
      'not in the app'
    )
    assert.equal(findOrca(env, 'darwin'), `${root}/bin/orca`, 'no app named')
    assert.equal(findOrca({}, 'darwin'), null)
  })
})

test("takes orca-ide on Linux, and never the screen reader's orca", async () => {
  await withPrograms(
    { 'app/bin/orca-ide': '', 'ide/orca-ide': '', 'gnome/orca': '' },
    async (root) => {
      const env = path(`${root}/gnome`, `${root}/ide`)
      assert.equal(
        findOrca({ ...env, ORCA_APP_RESOURCES_PATH: `${root}/app` }, 'linux'),
        `${root}/app/bin/orca-ide`
      )
      assert.equal(
        findOrca(env, 'linux'),
        `${root}/ide/orca-ide`,
        'no app named'
      )
      assert.equal(
        findOrca(path(`${root}/gnome`), 'linux'),
        null,
        'the screen reader alone'
      )
    }
  )
})

test('runs a program with its arguments as they are, in its folder and environment', async () => {
  const script = 'printf "%s|" "$@" "$NAME"; pwd; echo "a warning" >&2; exit 3'
  await withPrograms({ show: script, 'work/file': '' }, async (root) => {
    const run = programRunner({ NAME: 'from the environment' })
    const ended = await run(`${root}/show`, ['two words', '$(id)'], {
      cwd: `${root}/work`,
      timeoutMs: 5000,
    })
    assert.equal(ended.code, 3)
    assert.match(
      ended.stdout,
      /^two words\|\$\(id\)\|from the environment\|.*\/work\n$/
    )
    assert.deepEqual([ended.stderr, ended.timedOut], ['a warning\n', false])
  })
})

test('gives a program that asks a question nothing to read, and ends with 0 for one that succeeds', async () => {
  await withPrograms(
    { ask: 'read answer; echo "got [$answer]"' },
    async (root) => {
      const ended = await programRunner({})(`${root}/ask`, [], {
        timeoutMs: 5000,
      })
      assert.deepEqual([ended.code, ended.stdout], [0, 'got []\n'])
    }
  )
})

test("says why a program couldn't start, and stops one that takes too long", async () => {
  await withPrograms({ slow: 'exec sleep 20' }, async (root) => {
    const run = programRunner({ PATH: '/usr/bin:/bin' })
    const gone = await run(`${root}/gone`, [], { timeoutMs: 5000 })
    assert.deepEqual([gone.code, gone.timedOut], [null, false])
    assert.match(gone.stderr, /ENOENT/)
    const slow = await run(`${root}/slow`, [], { timeoutMs: 100 })
    assert.deepEqual([slow.code, slow.timedOut], [null, true])
  })
})
