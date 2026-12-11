import { NgZone } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { appConfig } from '../app.config'

describe('Zone.js change detection', () => {
  function checkAsyncCallback(done: DoneFn) {
    const zone = TestBed.inject(NgZone)
    zone.runOutsideAngular(() => {
      expect(NgZone.isInAngularZone()).toBeFalse()
      zone.run(() => {
        setTimeout(() => {
          expect(NgZone.isInAngularZone()).toBeTrue()
          done()
        })
      })
    })
  }

  it('runs asynchronous callbacks inside the shared test zone', checkAsyncCallback)

  it('runs asynchronous callbacks inside the application zone', done => {
    TestBed.configureTestingModule({ providers: appConfig.providers })
    checkAsyncCallback(done)
  })
})
