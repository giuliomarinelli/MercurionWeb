import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

const cliArgs = process.argv.slice(2)
const buildsBrowser = cliArgs[0] === 'build' || cliArgs[0] === 'serve'
let license = process.env.PRIMEUI_LICENSE_KEY
if (buildsBrowser && license === undefined) {
  try {
    const local = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
    license = parseEnv(local).PRIMEUI_LICENSE_KEY
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}
if (license && buildsBrowser) {
  // Keep the license out of shell arguments, npm command echoes and process titles.
  const { default: runAngular } = await import('@angular/cli')
  cliArgs.push('--define', `MERCURION_PRIMEUI_LICENSE=${JSON.stringify(license)}`)
  process.exitCode = await runAngular({ cliArgs })
} else {
  await import('@angular/cli/bin/ng.js')
}
