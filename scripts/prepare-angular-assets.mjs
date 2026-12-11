import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Angular only accepts asset inputs inside the Angular workspace. Resolve packages
// from the SPA so the public URLs also work when npm hoists them to the repository root.
const workspace = fileURLToPath(new URL('../MercurionWebNg/', import.meta.url))
const fromApp = createRequire(join(workspace, 'package.json'))
const destination = join(workspace, 'node_modules', '.mercurion-assets')
const flags = join(destination, 'flags')
const quill = join(destination, 'quill')
await Promise.all([mkdir(flags, { recursive: true }), mkdir(quill, { recursive: true })])

await copyFile(fromApp.resolve('@rdkit/rdkit/dist/RDKit_minimal.wasm'), join(destination, 'RDKit_minimal.wasm'))
for (const name of ['quill.core.css', 'quill.bubble.css', 'quill.snow.css']) {
  await copyFile(fromApp.resolve(`quill/dist/${name}`), join(quill, name))
}

const source = join(dirname(fromApp.resolve('svg-country-flags/package.json')), 'svg')
const names = (await readdir(source)).filter(name => name.endsWith('.svg'))
await Promise.all(names.map(name => copyFile(join(source, name), join(flags, name))))
for (const existing of await readdir(flags)) {
  if (existing.endsWith('.svg') && !names.includes(existing)) await unlink(join(flags, existing))
}
