import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core'
import { provideRouter, TitleStrategy, withInMemoryScrolling } from '@angular/router'
import { routes } from './app.routes'
import { Apollo, provideApollo } from 'apollo-angular'
import { ApolloLink } from '@apollo/client/core'
import { HttpLink } from 'apollo-angular/http'
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptors, withInterceptorsFromDi } from '@angular/common/http'
import { APP_BASE_HREF } from '@angular/common'
import { AuthInterceptor } from './interceptors/auth.interceptor'
import { AuthFallbackInterceptor } from './interceptors/auth-fallback.interceptor'
import { CorrelationInterceptor } from './interceptors/correlation.interceptor'
import { ContractVersionInterceptor } from './interceptors/contract-version.interceptor'
import { ClientInstanceInterceptor } from './interceptors/client-instance.interceptor'
import { MercurionTitleStrategy } from './mercurion-title-strategy'
import { CONTRACT_VERSION_HEADER, CURRENT_CONTRACT_MAJOR } from '@mercurion/rest-contracts'
import { GRAPHQL_ENDPOINT, preserveGraphqlNetworkFailure } from './services/graphql/graphql-network-failure'
import { GRAPHQL_QUERY_FETCH_POLICY } from './services/graphql/graphql-query-policy'
import {
  createMercurionApolloCache,
  MERCURION_APOLLO_CACHE
} from './services/graphql/apollo-cache-policies'


export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withInMemoryScrolling({
        anchorScrolling: 'disabled',
        scrollPositionRestoration: 'enabled'
      })
    ),
    provideHttpClient(withInterceptors([preserveGraphqlNetworkFailure]), withInterceptorsFromDi()),
    provideApollo(() => {
      const httpLink = inject(HttpLink)
      const contractVersionLink = new ApolloLink((operation, forward) => {
        operation.setContext(({ headers = {} }) => ({
          headers: { ...headers, [CONTRACT_VERSION_HEADER]: String(CURRENT_CONTRACT_MAJOR) }
        }))
        return forward(operation)
      })
      return {
        link: ApolloLink.from([contractVersionLink, httpLink.create({ uri: GRAPHQL_ENDPOINT })]),
        cache: createMercurionApolloCache(),
        defaultOptions: {
          query: {
            fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.stableReference
          },
          watchQuery: {
            fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.ownedReactive,
            notifyOnNetworkStatusChange: false
          }
        }
      }
    }),
    {
      provide: MERCURION_APOLLO_CACHE,
      useFactory: () => inject(Apollo).client.cache
    },
    {
      provide: APP_BASE_HREF,
      useValue: '/'
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: ContractVersionInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: ClientInstanceInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthFallbackInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: CorrelationInterceptor,
      multi: true
    },
    {
      provide: TitleStrategy,
      useClass: MercurionTitleStrategy
    }
  ]
}
