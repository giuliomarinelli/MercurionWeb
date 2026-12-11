import { inject, Injectable, NgZone } from '@angular/core'
import { ApolloLink } from '@apollo/client/core'
import { Apollo } from 'apollo-angular'
import { HttpLink } from 'apollo-angular/http'
import { CONTRACT_VERSION_HEADER, CURRENT_CONTRACT_MAJOR } from '@mercurion/rest-contracts'
import { createMercurionApolloCache } from './apollo-cache-policies'
import { GraphqlSessionCache } from './graphql-session-cache'
import { GRAPHQL_ENDPOINT } from './graphql-network-failure'
import { GRAPHQL_QUERY_FETCH_POLICY } from './graphql-query-policy'

// Only GraphQL consumers construct the client. All routes share this cache and transport.
@Injectable({ providedIn: 'root' })
export class MercurionApollo extends Apollo {
  constructor() {
    const httpLink = inject(HttpLink)
    const cache = createMercurionApolloCache()
    const contractVersionLink = new ApolloLink((operation, forward) => {
      operation.setContext(({ headers = {} }) => ({
        headers: { ...headers, [CONTRACT_VERSION_HEADER]: String(CURRENT_CONTRACT_MAJOR) }
      }))
      return forward(operation)
    })
    super(inject(NgZone), {
      link: ApolloLink.from([contractVersionLink, httpLink.create({ uri: GRAPHQL_ENDPOINT })]),
      cache,
      defaultOptions: {
        query: { fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.stableReference },
        watchQuery: {
          fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ownedReactive,
          notifyOnNetworkStatusChange: false
        }
      }
    })
    inject(GraphqlSessionCache).attach(cache)
  }
}
