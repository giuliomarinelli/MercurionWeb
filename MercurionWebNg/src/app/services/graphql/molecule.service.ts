import { MoleculeSearchResult } from './../../Models/graphql/molecule-search/molecule-search-result.interface'
import { inject, Injectable } from '@angular/core'
import { MercurionApollo } from './mercurion-apollo'
import { map, Observable, of, switchMap, throwError } from 'rxjs'
import { MoleculeDetail } from '../../Models/graphql/molecule.detail.models'
import {
  GetMoleculeDetailDocument,
  GetMoleculeDetailQuery,
  GetMoleculeDetailQueryVariables,
  MoleculePreviewsByMolregnosDocument,
  MoleculePreviewsByMolregnosQuery,
  MoleculePreviewsByMolregnosQueryVariables,
  MoleculeNameByCanonicalSmilesDocument,
  MoleculeNameByCanonicalSmilesPublicDocument,
  MoleculeNameByCanonicalSmilesPublicQuery,
  MoleculeNameByCanonicalSmilesPublicQueryVariables,
  MoleculeNameByCanonicalSmilesQueryVariables,
  MoleculeNameByCanonicalSmilesQuery
} from '../../generated/graphql'
import {
  ApplicationClientError,
  ApplicationErrorCode
} from '../../utils/application-error.util'
import { GRAPHQL_QUERY_FETCH_POLICY } from './graphql-query-policy'
import { extractGqlData } from './graphql-helpers/v1/extract-gql-data.helper'
import { MoleculeNameByCanonicalSmilesDTO } from './molecule-name-by-canonical-smiles.dto'

@Injectable({
  providedIn: 'root'
})
export class MoleculeService {

  private readonly apollo = inject(MercurionApollo)

  getMoleculeByMolregno(molregno: string): Observable<MoleculeDetail> {
    return this.apollo
      .query<GetMoleculeDetailQuery, GetMoleculeDetailQueryVariables>({
        query: GetMoleculeDetailDocument,
        variables: { molregno },
        fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.stableReference,
        context: {
          credentials: 'include'
        }
      })
      .pipe(
        map(result => extractGqlData(result, 'moleculeByMolregno', true)),
        switchMap(mol => {
          if (mol == null) {
            return throwError(() =>
              new ApplicationClientError(ApplicationErrorCode.MOLECULE_NOT_FOUND)
            )
          }
          return of(mol)
        })
      )
  }

  getMoleculePreviewsByMolregnos(molregnos: string[]): Observable<MoleculeSearchResult[]> {
    return this.apollo
      .query<MoleculePreviewsByMolregnosQuery, MoleculePreviewsByMolregnosQueryVariables>({
        query: MoleculePreviewsByMolregnosDocument,
        variables: { molregnos },
        fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.stableReference,
        context: {
          credentials: 'include'
        }
      }).pipe(
        map(result => extractGqlData(result, 'moleculePreviewsByMolregnos'))
      )
  }

  getPreferredNameItByCanonicalSmiles(
    canonicalSmiles: string,
    isPublicMode = false
  ): Observable<MoleculeNameByCanonicalSmilesDTO> {
    const options = {
      variables: { canonicalSmiles },
      context: {
        credentials: 'include'
      }
    }
    const lookup = isPublicMode
      ? this.apollo.query<
        MoleculeNameByCanonicalSmilesPublicQuery,
        MoleculeNameByCanonicalSmilesPublicQueryVariables
      >({
        ...options,
        fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ephemeralLookup,
        query: MoleculeNameByCanonicalSmilesPublicDocument
      }).pipe(map(result => extractGqlData(result, 'moleculeNameByCanonicalSmilesPublic')))
      : this.apollo.query<
        MoleculeNameByCanonicalSmilesQuery,
        MoleculeNameByCanonicalSmilesQueryVariables
      >({
        ...options,
        fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ephemeralLookup,
        query: MoleculeNameByCanonicalSmilesDocument
      }).pipe(map(result => extractGqlData(result, 'moleculeNameByCanonicalSmiles')))

    return lookup
  }

}
