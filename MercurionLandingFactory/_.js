const fs = require('node:fs')
const path = require('node:path')

const httpErrorPages = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), './src/app/data/http-error-pages.json'), 'utf-8'))

const codes = Array.from(
  new Set(
    httpErrorPages
      .map((e) => e.code)
      .filter((code) => typeof code === 'number')
  )
).sort((a, b) => a - b)

// Ogni codice diventa una route tipo "/404"
const routes = codes.map((code) => `/${code}`)

// Scriviamo il file di testo, una route per riga
const outPath = path.resolve(process.cwd(), 'prerender-routes.txt')
const content = routes.join('\n') + '\n'
const current = fs.existsSync(outPath) ? fs.readFileSync(outPath, 'utf8') : ''

if (current.replace(/\r\n/g, '\n') !== content) {
  fs.writeFileSync(outPath, content, 'utf8')
}

console.log('Generated prerender-routes.txt with routes:')
console.log(routes)
