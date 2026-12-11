import { withXhr, provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideZoneChangeDetection } from '@angular/core'
import { getTestBed, TestBed } from '@angular/core/testing'
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing'
import { provideRouter } from '@angular/router'
import { MercurionApollo } from './app/services/graphql/mercurion-apollo'
import { NEVER } from 'rxjs'
import './app/testing/accessibility-canonical-ui.spec'

getTestBed().initTestEnvironment(
  BrowserTestingModule,
  platformBrowserTesting(),
  {
    errorOnUnknownElements: true,
    errorOnUnknownProperties: true
  }
)

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [
      provideZoneChangeDetection(),
      provideHttpClient(withXhr()),
      provideHttpClientTesting(),
      provideRouter([]),
      {
        provide: MercurionApollo,
        useValue: {
          mutate: jasmine.createSpy('Apollo.mutate').and.returnValue(NEVER),
          query: jasmine.createSpy('Apollo.query').and.returnValue(NEVER)
        }
      }
    ]
  })
})
