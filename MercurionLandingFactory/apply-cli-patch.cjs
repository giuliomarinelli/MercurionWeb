const { execFileSync } = require('node:child_process')
const { existsSync } = require('node:fs')
const { join } = require('node:path')

// Production-only installs omit the Angular CLI and its pacote dependency.
if (existsSync(join(__dirname, 'node_modules/pacote/package.json'))) {
  execFileSync(process.execPath, [
    join(__dirname, 'node_modules/patch-package/index.js'),
    '--patch-dir', '../scripts/npm-compat/patches', '--error-on-fail',
  ], { cwd: __dirname, stdio: 'inherit' })
}
