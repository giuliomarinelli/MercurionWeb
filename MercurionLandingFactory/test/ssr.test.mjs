import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { test } from 'node:test'

test('the production server serves prerendered pages, the root redirect and the 404 fallback', async t => {
  const { reqHandler } = await import('../dist/MercurionLandingFactory/server/server.mjs')
  const server = createServer(reqHandler)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  t.after(() => new Promise(resolve => server.close(resolve)))
  const origin = `http://127.0.0.1:${server.address().port}`

  const entry = await fetch(origin, { redirect: 'manual' })
  assert.equal(entry.status, 302)
  assert.equal(entry.headers.get('location'), '/404')

  const browser = new URL('../dist/MercurionLandingFactory/browser/', import.meta.url)
  const routeList = await readFile(new URL('../prerender-routes.txt', import.meta.url), 'utf8')
  const expectedCodes = routeList.trim().split(/\r?\n/).map(route => route.slice(1)).sort()
  const directories = await readdir(browser, { withFileTypes: true })
  const renderedCodes = directories.filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name))
    .map(entry => entry.name).sort()
  assert.deepEqual(renderedCodes, expectedCodes)

  const staticRoot = await readFile(new URL('index.html', browser), 'utf8')
  assert.match(staticRoot, /<meta http-equiv="refresh" content="0; url=\/404">/)
  assert.match(staticRoot, /<a href="\/404">\/404<\/a>/)
  const page = await readFile(new URL('503/index.html', browser), 'utf8')
  assert.match(page, /<base href="\.\.\/">/)
  const prerendered = await fetch(`${origin}/503`)
  assert.equal(prerendered.status, 200)
  assert.match(await prerendered.text(), /<title>Mercurion — 503 Servizio non disponibile<\/title>/)

  const errorPage = await fetch(`${origin}/404`)
  assert.equal(errorPage.status, 200)
  assert.match(await errorPage.text(), /<title>Mercurion — 404 Pagina non trovata<\/title>/)

  for (const language of ['it', 'en']) {
    const response = await fetch(`${origin}/not-a-code`, { headers: { 'Accept-Language': language } })
    assert.equal(response.status, 200)
    const html = await response.text()
    assert.match(html, /<title>Mercurion — 404 Pagina non trovata<\/title>/)
    assert.match(html, /<meta name="robots" content="noindex, nofollow"/)
  }

  const unmatched = await fetch(`${origin}/unknown/path`)
  assert.equal(unmatched.status, 404)
})
