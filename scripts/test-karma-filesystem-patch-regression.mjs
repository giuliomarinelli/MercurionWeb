import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { promisify } from 'node:util'
import FileList from 'karma/lib/file-list.js'
import config from 'karma/lib/config.js'
import tempDir from 'karma/lib/temp_dir.js'

const require = createRequire(import.meta.url)
const cli = require.resolve('karma/bin/karma')
const fixture = await mkdtemp(join(tmpdir(), 'mercurion-karma-'))
const source = join(fixture, 'sources')
const karmaPath = (path) => path.split(sep).join('/')

try {
  await mkdir(source)
  await mkdir(join(source, 'nested.js'))
  for (const name of ['z.js', 'a.js', 'skip.js', '.hidden.js']) {
    await writeFile(join(source, name), '')
  }
  const timestamp = new Date('2024-01-03T00:00:00Z')
  await utimes(join(source, 'a.js'), timestamp, timestamp)

  const preprocessed = []
  const list = new FileList(
    [join(source, '**', '*.js'), join(source, 'a.js')].map(config.createPatternObject),
    [karmaPath(join(source, 'skip.js'))],
    new EventEmitter(),
    (file) => { preprocessed.push(file.path) },
    0
  )
  const files = await list.refresh()
  const expected = ['a.js', 'z.js'].map((name) => karmaPath(join(source, name)))
  assert.deepEqual(files.served.map((file) => file.path), expected)
  assert.deepEqual(files.included.map((file) => file.path), expected)
  assert.deepEqual(preprocessed, expected)
  assert.equal(files.served[0].mtime.getTime(), timestamp.getTime())

  const hidden = await list.reload([config.createPatternObject(join(source, '.*.js'))], [])
  assert.deepEqual(hidden.included.map((file) => file.path), [karmaPath(join(source, '.hidden.js'))])

  const completed = execFileSync(process.execPath, [cli, 'completion', '--', 'karma', 'start', 'sour'], {
    cwd: fixture, encoding: 'utf8', env: { ...process.env, COMP_CWORD: '2' }
  })
  assert.deepEqual(completed.trim().split(/\r?\n/), [
    'sources/a.js', 'sources/nested.js/', 'sources/skip.js', 'sources/z.js'
  ])

  await promisify(tempDir.remove)(source)
  await assert.rejects(stat(source), { code: 'ENOENT' })
  await promisify(tempDir.remove)(source)
} finally {
  await rm(fixture, { force: true, recursive: true })
}

console.log('Karma filesystem regression passed.')
