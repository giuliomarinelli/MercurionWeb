import { provideZoneChangeDetection } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { provideRouter } from '@angular/router'
import { providePrimeNG } from 'primeng/config'
import { primeUiLicense } from '../app/config/primeui-license'
import { mercurionPrimeTheme } from '../app/config/primeui-theme'
import { CatalogComponent } from './catalog.component'

bootstrapApplication(CatalogComponent, {
  providers: [
    provideZoneChangeDetection(),
    provideRouter([]),
    providePrimeNG({ license: primeUiLicense, theme: mercurionPrimeTheme }),
  ],
}).catch(error => {
  // eslint-disable-next-line no-console
  console.error('Unable to start the Mercurion UI catalog', error)
})
