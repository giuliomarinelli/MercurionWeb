import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing'
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors'
import { CONTRACT_VERSION_HEADER, CURRENT_CONTRACT_MAJOR } from '@mercurion/rest-contracts'
import { MercurionApollo } from './mercurion-apollo'
import { appConfig } from '../../app.config'
import { editorRetryDelay } from '../../chemistry/editor-request-scheduler.service'
import { GetMoleculeDetailDocument } from '../../generated/graphql'
import { getApplicationErrorCode } from '../../utils/application-error.util'
import { GRAPHQL_ENDPOINT } from './graphql-network-failure'
import { extractGqlData, GqlDataError } from './graphql-helpers/v1/extract-gql-data.helper'
import { extractGqlDataV2 } from './graphql-helpers/v2/extract-gql-data-v2.helper'
import { GqlV2Error } from './graphql-helpers/v2/gql-v2.error'

describe('Apollo HTTP transport', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers, MercurionApollo, provideHttpClientTesting()] })
  })

  afterEach(() => TestBed.inject(HttpTestingController).verify())

  function startQuery(onError: (error: unknown) => void) {
    TestBed.inject(MercurionApollo).query({
      query: GetMoleculeDetailDocument, variables: { molregno: '42' }, fetchPolicy: 'no-cache'
    }).subscribe({ next: () => fail('Expected query failure'), error: onError })
    flushMicrotasks()
    const request = TestBed.inject(HttpTestingController).expectOne(GRAPHQL_ENDPOINT)
    expect(request.request.headers.get(CONTRACT_VERSION_HEADER)).toBe(String(CURRENT_CONTRACT_MAJOR))
    return request
  }

  it('preserves GraphQL error extensions and rejects partial data under the default policy', fakeAsync(() => {
    let failure: unknown
    const request = startQuery(error => { failure = error })
    request.flush({ data: { moleculeByMolregno: null }, errors: [{
      message: 'Overloaded', extensions: { code: 'SCIENTIFIC_RPC_OVERLOADED' }
    }] })
    flushMicrotasks()
    expect(CombinedGraphQLErrors.is(failure)).toBeTrue()
    expect(editorRetryDelay(failure, 1)).toBe(1000)
    expect(getApplicationErrorCode(failure)).toBe('SCIENTIFIC_RPC_OVERLOADED')
    if (!CombinedGraphQLErrors.is(failure)) return
    const partial = { data: { name: null }, error: failure }
    expect(() => extractGqlData(partial, 'name', true)).toThrowError(GqlDataError, 'Overloaded')
    expect(() => extractGqlDataV2(partial, 'name', true)).toThrowError(GqlV2Error)
  }))

  it('uses the HTTP status, retry header and application error from an MercurionApollo server error', fakeAsync(() => {
    let failure: unknown
    const request = startQuery(error => { failure = error })
    request.flush({ code: 'RATE_LIMITED' }, {
      status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '8' }
    })
    flushMicrotasks()
    expect(ServerError.is(failure)).toBeTrue()
    expect(editorRetryDelay(failure, 0)).toBe(8000)
    expect(getApplicationErrorCode(failure)).toBe('RATE_LIMITED')
  }))

  it('retains the retry policy when the browser receives no HTTP response', fakeAsync(() => {
    let failure: unknown
    const request = startQuery(error => { failure = error })
    request.error(new ProgressEvent('error'))
    flushMicrotasks()
    expect(ServerError.is(failure) && failure.statusCode).toBe(0)
    expect(editorRetryDelay(failure, 0)).toBe(1000)
  }))
})
