import { TestBed } from '@angular/core/testing'
import { providePrimeNG } from 'primeng/config'
import { mercurionPrimeTheme } from '../app/config/primeui-theme'
import { CatalogComponent } from './catalog.component'

describe('Catalog tab navigation', () => {
  it('retains the tab hit area and underline in both catalog themes', async () => {
    TestBed.configureTestingModule({
      imports: [CatalogComponent],
      providers: [providePrimeNG({ theme: mercurionPrimeTheme })],
    })
    const fixture = TestBed.createComponent(CatalogComponent)
    const root: HTMLElement = fixture.nativeElement
    for (const dark of [false, true]) {
      fixture.componentInstance.darkTheme.set(dark)
      fixture.detectChanges()
      await fixture.whenStable()
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      const tab = root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!
      const style = getComputedStyle(tab)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      expect(parseFloat(style.paddingBlockStart)).toBe(rem)
      expect(parseFloat(style.paddingInlineStart)).toBe(1.125 * rem)
      expect(style.borderBottomWidth).toBe('1px')
      expect(parseFloat(style.lineHeight)).toBe(1.5 * rem)
      expect(tab.offsetHeight).toBe(Math.round(3.5 * rem + 1))
    }
  })

  it('moves focus past disabled tabs and activates the associated panel with Enter', async () => {
    TestBed.configureTestingModule({ imports: [CatalogComponent] })
    const fixture = TestBed.createComponent(CatalogComponent)
    fixture.detectChanges()
    await fixture.whenStable()
    const root: HTMLElement = fixture.nativeElement
    const [overview, history, disabled] = root.querySelectorAll<HTMLElement>('[role="tab"]')
    const press = (tab: HTMLElement, key: string) =>
      tab.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))

    overview.focus()
    press(overview, 'ArrowLeft')
    expect(document.activeElement).toBe(history)
    expect(overview.getAttribute('aria-selected')).toBe('true')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')

    press(history, 'Enter')
    fixture.detectChanges()
    expect(fixture.componentInstance.activeTab()).toBe(1)
    expect(history.getAttribute('aria-selected')).toBe('true')
    const panel = document.getElementById(history.getAttribute('aria-controls')!)
    expect(panel?.getAttribute('role')).toBe('tabpanel')
    expect(panel?.getAttribute('aria-labelledby')).toBe(history.id)
    expect(panel?.textContent).toContain('History content')

    press(history, 'ArrowRight')
    expect(document.activeElement).toBe(overview)
  })
})
