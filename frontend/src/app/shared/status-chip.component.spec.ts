import { TestBed } from '@angular/core/testing';
import { StatusChipComponent } from './status-chip.component';

describe('StatusChipComponent', () => {
  function render(status: string, text: string | null = null): HTMLElement {
    const fixture = TestBed.createComponent(StatusChipComponent);
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('text', text);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('span');
  }

  it.each([
    ['PENDING', 'Pendiente', 'warn'],
    ['PAID', 'Pagada', 'ok'],
    ['SHIPPED', 'Enviada', 'info'],
    ['CANCELLED', 'Cancelada', 'bad'],
    ['ACTIVE', 'Activo', 'ok'],
    ['INACTIVE', 'Inactivo', 'bad'],
    ['LOW', 'Stock bajo', 'bad'],
  ])('%s se muestra como "%s" con tono %s', (status, label, tone) => {
    const span = render(status);
    expect(span.textContent?.trim()).toBe(label);
    expect(span.classList).toContain(tone);
  });

  it('permite un texto personalizado', () => {
    expect(render('ACTIVE', 'OK').textContent?.trim()).toBe('OK');
  });
});
