import { TestBed } from '@angular/core/testing'
import { MercurionApollo } from './mercurion-apollo'
import { firstValueFrom, of, throwError } from 'rxjs'

import {
  GetMoleculeDetailDocument,
  MoleculeNameByCanonicalSmilesDocument,
  MoleculeNameByCanonicalSmilesPublicDocument
} from '../../generated/graphql'
import { GRAPHQL_QUERY_FETCH_POLICY } from './graphql-query-policy'
import { getApplicationErrorCode } from '../../utils/application-error.util'
import { GqlDataError } from './graphql-helpers/v1/extract-gql-data.helper'
import { MoleculeService } from './molecule.service'

describe('MoleculeService', () => {
  let service: MoleculeService
  let querySpy: jasmine.Spy

  const molecule = {
    id: 42,
    cmbId: 'CHEMBL42',
    preferredName: 'Reference molecule',
    preferredNameIt: null,
    canonicalSmiles: 'CCO',
    moleculeType: 'Small molecule',
    maxPhase: 4,
    naturalProduct: false,
    prodrug: false,
    blackBoxWarning: false,
    synonyms: [],
    administrationRoutes: {
      oral: true,
      parenteral: false,
      topical: false
    },
    properties: {
      mwFreebase: 46.07,
      alogp: null,
      hba: 1,
      hbd: 1,
      psa: 20.2,
      rtb: 0
    }
  }

  beforeEach(() => {
    querySpy = jasmine.createSpy('query').and.returnValue(of({
      data: { moleculeByMolregno: molecule }
    }))
    TestBed.configureTestingModule({
      providers: [{
        provide: MercurionApollo,
        useValue: { query: querySpy }
      }]
    })
    service = TestBed.inject(MoleculeService)
  })

  it('should be created', () => {
    expect(service).toBeTruthy()
  })

  it('uses a one-shot cache-first read for stable molecule reference data', async () => {
    await expectAsync(firstValueFrom(service.getMoleculeByMolregno('42')))
      .toBeResolvedTo(molecule)

    expect(querySpy).toHaveBeenCalledOnceWith({
      query: GetMoleculeDetailDocument,
      variables: { molregno: '42' },
      fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.stableReference,
      context: {
        credentials: 'include'
      }
    })
  })

  it('propagates a one-shot network failure without retaining a watcher', async () => {
    const networkError = new Error('network unavailable')
    querySpy.and.returnValue(throwError(() => networkError))

    await expectAsync(firstValueFrom(service.getMoleculeByMolregno('42')))
      .toBeRejectedWith(networkError)
    expect(querySpy).toHaveBeenCalledTimes(1)
  })

  it('distinguishes an absent response from an explicitly missing molecule', async () => {
    querySpy.and.returnValue(of({ data: undefined }))
    await expectAsync(firstValueFrom(service.getMoleculeByMolregno('42')))
      .toBeRejectedWithError(GqlDataError, 'GqlDataError::NoData')

    querySpy.and.returnValue(of({ data: { moleculeByMolregno: null } }))
    const code = await firstValueFrom(service.getMoleculeByMolregno('42')).catch(getApplicationErrorCode)
    expect(code).toBe('MOLECULE_NOT_FOUND')
  })

  it('returns the updated DTO from an authenticated name lookup', async () => {
    querySpy.and.returnValue(of({
      data: { moleculeNameByCanonicalSmiles: { name: 'Etanolo', type: 'chembl' } }
    }))

    await expectAsync(firstValueFrom(service.getPreferredNameItByCanonicalSmiles('CCO')))
      .toBeResolvedTo({ name: 'Etanolo', type: 'chembl' })
    expect(querySpy).toHaveBeenCalledOnceWith({
      query: MoleculeNameByCanonicalSmilesDocument,
      variables: { canonicalSmiles: 'CCO' },
      fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ephemeralLookup,
      context: { credentials: 'include' }
    })
  })

  it('reads the public response field and preserves the IUPAC source', async () => {
    querySpy.and.returnValue(of({
      data: { moleculeNameByCanonicalSmilesPublic: { name: 'ethanol', type: 'iupac' } }
    }))

    await expectAsync(firstValueFrom(service.getPreferredNameItByCanonicalSmiles('CCO', true)))
      .toBeResolvedTo({ name: 'ethanol', type: 'iupac' })
    expect(querySpy).toHaveBeenCalledOnceWith({
      query: MoleculeNameByCanonicalSmilesPublicDocument,
      variables: { canonicalSmiles: 'CCO' },
      fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ephemeralLookup,
      context: { credentials: 'include' }
    })
  })

  it('preserves a nullable name in either lookup mode', async () => {
    for (const isPublicMode of [false, true]) {
      const field = isPublicMode
        ? 'moleculeNameByCanonicalSmilesPublic'
        : 'moleculeNameByCanonicalSmiles'
      querySpy.and.returnValue(of({ data: { [field]: { name: null, type: 'custom' } } }))

      await expectAsync(firstValueFrom(service.getPreferredNameItByCanonicalSmiles('CCO', isPublicMode)))
        .toBeResolvedTo({ name: null, type: 'custom' })
    }
  })
})
