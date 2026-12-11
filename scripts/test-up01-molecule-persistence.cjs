// Run from the workspace under test after its Nest build. The container owns all DB state.
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { readFileSync } = require('node:fs')
const { createRequire } = require('node:module')
const { resolve } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')

const app = createRequire(resolve('MercurionWebNode/package.json'))
app('reflect-metadata')
const { DataSource } = app('typeorm')
const { SnakeNamingStrategy } = app('typeorm-naming-strategies')
const { buildSchema, execute, parse, separateOperations, validate } = app('graphql')
const domain = './dist/src/app_modules/molecule-collection'
const { MoleculeCollection } = app(`${domain}/models/entities/molecule-collection.entity`)
const { MoleculeCollectionItemEntity } = app(`${domain}/models/entities/molecule-collection-item.entity`)
const { MoleculeCollectionItemJoin } = app(`${domain}/models/entities/molecule-collection-item-join.entity`)
const { CustomMoleculeItemEntity } = app(`${domain}/models/entities/custom-molecule-item.entity`)
const { ChEMBLMoleculeItemEntity } = app(`${domain}/models/entities/chembl-molecule-item.entity`)
const { CustomMoleculeItemService } = app(`${domain}/services/custom-molecule-item.service`)
const { CustomMoleculeResolutionService } = app(`${domain}/services/custom-molecule-resolution.service`)
const { MoleculeCollectionItemJoinService } = app(`${domain}/services/molecule-collection-item-join.service`)
const { MoleculeOwnershipPolicy } = app(`${domain}/services/molecule-ownership.policy`)
const { CustomMoleculeItemResolver } = app(`${domain}/resolvers/custom-molecule-item.resolver`)

const image = 'postgres:16.15-alpine@sha256:aa6cb33cf4c19c765cefcf48d96176258800870a9a1e930ad126200f9d825139'
const docker = (args, env = process.env) =>
  execFileSync('docker', args, { env, encoding: 'utf8', windowsHide: true }).trim()

async function exercise(database) {
  const collections = database.getRepository(MoleculeCollection)
  const joins = database.getRepository(MoleculeCollectionItemJoin)
  const items = database.getRepository(CustomMoleculeItemEntity)
  const owner = '01900000-0000-7000-8000-000000000001'
  const otherOwner = '01900000-0000-7000-8000-000000000002'
  const createCollection = (userId, name) =>
    collections.save(collections.create({ userId, name, touchedAt: 1 }))
  const first = await createCollection(owner, 'First')
  const second = await createCollection(owner, 'Second')
  const foreign = await createCollection(otherOwner, 'Foreign')

  const ownership = new MoleculeOwnershipPolicy()
  const joinService = new MoleculeCollectionItemJoinService(
    joins, database, undefined, undefined, undefined, ownership, { forContext: () => ({}) },
  )
  // Only external canonicalization and publication are replaced at their boundaries.
  const resolution = new CustomMoleculeResolutionService(database, {
    toCanonicalSmiles: async ({ smiles }) => smiles,
  })
  const service = new CustomMoleculeItemService(items, joinService, resolution, ownership)
  const publications = []
  const resolver = new CustomMoleculeItemResolver(service, {
    publishToUser: (userId, event) => publications.push({ userId, ...event }),
  })
  const schema = buildSchema(readFileSync('MercurionWebNode/src/schema.graphql', 'utf8'))
  const document = separateOperations(parse(readFileSync(
    'MercurionWebNg/src/app/graphql/documents/molecule-collection-item.graphql', 'utf8',
  ))).AddCustomMoleculeToCollection
  assert.deepEqual(validate(schema, document), [])
  const save = async (userId, collectionId, smiles, name) => {
    const result = await execute({
      schema, document, variableValues: { collectionId, input: { canonicalSmiles: smiles, name } },
      rootValue: { addCustomMoleculeToCollection: args =>
        resolver.addCustomMoleculeToCollection(userId, args.collectionId, args.input, 'fixture') },
    })
    if (result.errors) throw result.errors[0]
    return result.data.addCustomMoleculeToCollection
  }
  const saveFirst = () => save(owner, first.id, 'CCO', 'Original')

  await assert.rejects(async () => {
    await saveFirst()
    throw new Error('Fixture lost the reply after commit')
  }, /lost the reply after commit/)
  const afterCommit = await joins.findOneByOrFail({ userId: owner, collectionId: first.id })
  const eventCountAtCommit = publications.length
  const replay = await save(owner, first.id, 'CCO', 'Retry metadata')
  assert.equal(replay.id, afterCommit.itemId)
  assert.equal(replay.name, 'Original')
  assert.equal(await items.count(), 1)
  assert.equal(await joins.count(), 1)
  const replayEvents = publications.slice(eventCountAtCommit)
  assert.deepEqual(replayEvents, [
    { userId: owner, kind: 'resource-state-changed', domain: 'molecule', change: 'created', resourceId: replay.id },
    { userId: owner, kind: 'resource-state-changed', domain: 'molecule-collection', change: 'content-changed', resourceId: first.id },
  ])

  const concurrent = await Promise.all([save(owner, second.id, 'CC', 'Second item'), save(owner, second.id, 'CC', 'Second item')])
  assert.equal(concurrent[0].id, concurrent[1].id)
  assert.notEqual(concurrent[0].id, replay.id)
  assert.equal(await joins.countBy({ userId: owner, collectionId: second.id }), 1)
  assert.equal((await save(owner, second.id, 'CCO', 'New membership')).id, replay.id)
  const other = await save(otherOwner, foreign.id, 'CCO', 'Other owner')
  assert.notEqual(other.id, replay.id)
  const beforeDenied = publications.length
  await assert.rejects(save(owner, foreign.id, 'CCC', 'Denied'), /CollectionAccessForbidden/)
  assert.equal(publications.length, beforeDenied)

  assert.equal(await items.count(), 3)
  assert.equal(await joins.count(), 4)
  assert.equal(await joins.countBy({ userId: owner, itemId: replay.id }), 2)
  assert.equal(await joins.countBy({ userId: otherOwner, itemId: other.id }), 1)
  assert.equal(await items.countBy({ canonicalSmiles: 'CCC' }), 0)
  console.log(JSON.stringify({ items: 3, memberships: 4, discardedResponseReplay: 'same row and membership',
    simultaneousWrites: 'same row and membership', publicationCallsDuringReplay: replayEvents.map(({ domain, change }) => ({ domain, change })) }))
}

async function run() {
  const password = randomBytes(32).toString('hex')
  const id = docker(['run', '--detach', '--rm', '--pull=never', '--tmpfs', '/var/lib/postgresql/data',
    '--publish', '127.0.0.1::5432', '--env', 'POSTGRES_PASSWORD', image],
    { ...process.env, POSTGRES_PASSWORD: password })
  let database
  try {
    const binding = docker(['port', id, '5432/tcp']).match(/^127\.0\.0\.1:(\d+)$/)
    assert.ok(binding, 'Expected one temporary loopback port')
    for (let attempt = 0; attempt < 60; attempt++) {
      try { docker(['exec', id, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']); break }
      catch (error) { if (attempt === 59) throw error; await delay(500) }
    }
    database = new DataSource({ type: 'postgres', host: '127.0.0.1', port: Number(binding[1]),
      database: 'postgres', username: 'postgres', password, namingStrategy: new SnakeNamingStrategy(),
      synchronize: true, entities: [MoleculeCollection, MoleculeCollectionItemEntity, MoleculeCollectionItemJoin,
        CustomMoleculeItemEntity, ChEMBLMoleculeItemEntity] })
    await database.initialize()
    await exercise(database)
  } finally {
    try { if (database?.isInitialized) await database.destroy() }
    finally { docker(['stop', id]) }
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1 })
