import { TestBed } from '@angular/core/testing'
import { CatalogComponent } from './catalog.component'

describe('Catalog tab navigation', () => {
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
