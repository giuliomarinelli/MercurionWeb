import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core'
import { provideRouter, TitleStrategy, withInMemoryScrolling } from '@angular/router'
import { routes } from './app.routes'
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptors, withInterceptorsFromDi } from '@angular/common/http'
import { APP_BASE_HREF } from '@angular/common'
import { AuthInterceptor } from './interceptors/auth.interceptor'
import { AuthFallbackInterceptor } from './interceptors/auth-fallback.interceptor'
import { CorrelationInterceptor } from './interceptors/correlation.interceptor'
import { ContractVersionInterceptor } from './interceptors/contract-version.interceptor'
import { ClientInstanceInterceptor } from './interceptors/client-instance.interceptor'
import { MercurionTitleStrategy } from './mercurion-title-strategy'
import { preserveGraphqlNetworkFailure } from './services/graphql/graphql-network-failure'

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
