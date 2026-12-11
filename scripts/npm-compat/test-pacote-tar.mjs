import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// Exercise the packages that this checkout's Angular CLI actually resolves.
const projectRequire = createRequire(resolve('MercurionWebNg/package.json'))
const cliRequire = createRequire(projectRequire.resolve('@angular/cli/package.json'))
const pacoteRequire = createRequire(cliRequire.resolve('pacote'))
const pacote = cliRequire('pacote')
const runScript = pacoteRequire('@npmcli/run-script')
const tar = pacoteRequire('tar')

const directory = await mkdtemp(join(tmpdir(), 'mercurion-pacote-'))
try {
  const source = join(directory, 'source')
  const archive = join(directory, 'package.tgz')
  const extracted = join(directory, 'extracted')
  const manifest = { name: 'local-fixture', version: '1.0.0', bin: { demo: 'bin/demo.js' } }
  const options = { cache: join(directory, 'cache'), ignoreScripts: true, offline: true }
  await mkdir(join(source, 'bin'), { recursive: true })
  await writeFile(join(source, 'package.json'), JSON.stringify(manifest))
  await writeFile(join(source, 'bin', 'demo.js'), 'console.log("demo")\n', { mode: 0o644 })
  await writeFile(join(source, '.npmignore'), 'excluded.txt\n')
  await writeFile(join(source, 'excluded.txt'), 'omitted during packaging')

  const tree = { path: source, package: manifest, isProjectRoot: true }
  await pacote.tarball.file(source, archive, { ...options, tree })
  const entries = new Map()
  await tar.list({ file: archive, onEntry: entry => entries.set(entry.path, entry.mode) })
  assert.deepEqual([...entries.keys()].sort(), ['package/bin/demo.js', 'package/package.json'])
  assert.equal(entries.get('package/bin/demo.js') & 0o111, 0o111)
  const result = await pacote.extract(archive, extracted, options)
  assert.equal(result.resolved, archive)
  assert.ok(result.integrity)
  assert.deepEqual(JSON.parse(await readFile(join(extracted, 'package.json'))), manifest)
  assert.equal(await readFile(join(extracted, 'bin', 'demo.js'), 'utf8'), 'console.log("demo")\n')

  // An archive containing a .gitignore exercises pacote's unpack-time rename.
  await writeFile(join(source, '.gitignore'), 'local-cache\n')
  const gitArchive = join(directory, 'git-package.tgz')
  await tar.create({ cwd: source, prefix: 'package', gzip: true, file: gitArchive },
    ['package.json', '.gitignore'])
  const gitExtracted = join(directory, 'git-extracted')
  await pacote.extract(gitArchive, gitExtracted, options)
  assert.deepEqual((await readdir(gitExtracted)).sort(), ['.npmignore', 'package.json'])
  assert.equal(await readFile(join(gitExtracted, '.npmignore'), 'utf8'), 'local-cache\n')

  const gyp = await runScript({ path: source, pkg: manifest, event: 'test', cmd: 'node-gyp --version' })
  assert.equal(String(gyp.stdout).trim(), 'v13.2.0')
  console.log('Angular CLI pacote pack, extract, npm ignore rules, executable mode and node-gyp passed.')
} finally {
  await rm(directory, { recursive: true, force: true })
}
