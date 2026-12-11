import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing'
import { MercurionApollo } from './mercurion-apollo'
import { appConfig } from '../../app.config'
import { CreateMoleculeCollectionDocument, MyMoleculeCollectionsDocument } from '../../generated/graphql'
import { GraphqlSessionCache } from './graphql-session-cache'
import { AuthStateStore } from '../auth-state.store'

describe('Apollo collection reads across mutations and logout', () => {
  it('uses the warm result, refreshes the mutated list and drops it when the session ends', fakeAsync(() => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers, MercurionApollo, provideHttpClientTesting()] })
    const attach = spyOn(TestBed.inject(GraphqlSessionCache), 'attach').and.callThrough()
    const auth = TestBed.inject(AuthStateStore)
    auth.bootstrap()
    expect(attach).not.toHaveBeenCalled()
    const apollo = TestBed.inject(MercurionApollo)
    expect(attach).toHaveBeenCalledOnceWith(apollo.client.cache)
    const http = TestBed.inject(HttpTestingController)
    const seen: string[][] = []
    const collection = (id: string, name: string) => ({ __typename: 'MoleculeCollection', id, name })
    const first = collection('first', 'Owner A')
    const added = collection('added', 'New collection')
    const replacement = collection('replacement', 'Owner B')
    const query = () => {
      apollo.query({ query: MyMoleculeCollectionsDocument }).subscribe(result => {
        seen.push((result.data?.myMoleculeCollections ?? []).map(item => item.name))
      })
      flushMicrotasks()
    }
    const listResponse = (...items: ReturnType<typeof collection>[]) => {
      const request = http.expectOne('/api/graphql')
      expect(request.request.body.operationName).toBe('MyMoleculeCollections')
      request.flush({ data: { myMoleculeCollections: items } })
      flushMicrotasks()
    }

    query()
    listResponse(first)
    query()
    http.expectNone('/api/graphql')
    expect(seen).toEqual([['Owner A'], ['Owner A']])

    apollo.mutate({ mutation: CreateMoleculeCollectionDocument, variables: { name: added.name } }).subscribe()
    flushMicrotasks()
    const mutation = http.expectOne('/api/graphql')
    expect(mutation.request.body.operationName).toBe('CreateMoleculeCollection')
    expect(mutation.request.body.variables).toEqual({ name: 'New collection' })
    mutation.flush({ data: { createMoleculeCollection: added } })
    flushMicrotasks()
    query()
    listResponse(first, added)
    expect(seen[2]).toEqual(['Owner A', 'New collection'])

    auth.logout()
    query()
    listResponse(replacement)
    expect(seen[3]).toEqual(['Owner B'])
    http.verify()
  }))
})
