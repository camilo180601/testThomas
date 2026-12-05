import { Component, computed, input } from '@angular/core';
import { ORDER_STATUS_LABELS, OrderStatus } from '../core/models';

@Component({
  selector: 'app-status-chip',
  template: `<span class="chip" [class]="'chip ' + tone()">{{ label() }}</span>`,
})
export class StatusChipComponent {
  readonly status = input<OrderStatus | 'ACTIVE' | 'INACTIVE' | 'LOW'>('ACTIVE');
  readonly text = input<string | null>(null);

  readonly label = computed(() => {
    const s = this.status();
    if (this.text()) {
      return this.text();
    }
    if (s === 'ACTIVE') return 'Activo';
    if (s === 'INACTIVE') return 'Inactivo';
    if (s === 'LOW') return 'Stock bajo';
    return ORDER_STATUS_LABELS[s];
  });

  readonly tone = computed(() => {
    switch (this.status()) {
      case 'ACTIVE':
      case 'DELIVERED':
      case 'PAID':
        return 'ok';
      case 'INACTIVE':
      case 'CANCELLED':
      case 'LOW':
        return 'bad';
      case 'SHIPPED':
        return 'info';
      default:
        return 'warn';
    }
  });
}
