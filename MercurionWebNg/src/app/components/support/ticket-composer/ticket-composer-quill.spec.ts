import { TestBed } from '@angular/core/testing'
import type Quill from 'quill'
import { TicketComposerComponent } from './ticket-composer.component'

describe('TicketComposerComponent with ngx-quill', () => {
  it('sends the complete formatted document after consecutive edits', async () => {
    TestBed.configureTestingModule({ imports: [TicketComposerComponent] })
    const fixture = TestBed.createComponent(TicketComposerComponent)
    const composer = fixture.componentInstance
    const ready = new Promise<Quill>(resolve => {
      const configureEditor = composer.configureEditor.bind(composer)
      spyOn(composer, 'configureEditor').and.callFake(editor => {
        configureEditor(editor)
        resolve(editor)
      })
    })
    const send = jasmine.createSpy('send')
    composer.send.subscribe(send)
    fixture.detectChanges()
    const editor = await ready

    editor.setText('Prima', 'user')
    editor.insertText(5, 'Seconda', 'bold', true, 'user')
    await fixture.whenStable()
    composer.sendMsg()

    expect(send).toHaveBeenCalledOnceWith({
      html: '<p>Prima<strong>Seconda</strong></p>',
      delta: jasmine.objectContaining({ ops: [
        { insert: 'Prima' },
        { attributes: { bold: true }, insert: 'Seconda' },
        { insert: '\n' },
      ] }),
    })
  })
})
