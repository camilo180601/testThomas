import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { finalize } from 'rxjs';
import { DiscountSettings } from '../../core/models';
import { DiscountService } from '../../core/services/api.services';
import { NotificationService } from '../../core/services/notification.service';

/** El backend trabaja con LocalDateTime: 'yyyy-MM-ddTHH:mm[:ss]' sin zona. */
export function toInputDateTime(value: string): string {
  return value ? value.substring(0, 16) : '';
}

@Component({
  selector: 'app-discount-settings',
  imports: [ReactiveFormsModule, DatePipe, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule,
    MatSlideToggleModule, MatIconModule],
  templateUrl: './discount-settings.component.html',
})
export class DiscountSettingsComponent implements OnInit {
  private readonly service = inject(DiscountService);
  private readonly notify = inject(NotificationService);
  readonly saving = signal(false);
  readonly current = signal<DiscountSettings | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    rangeStart: ['', Validators.required],
    rangeEnd: ['', Validators.required],
    rangeDiscountPct: [10, [Validators.required, Validators.min(0), Validators.max(100)]],
    randomOrderDiscountPct: [50, [Validators.required, Validators.min(0), Validators.max(100)]],
    frequentCustomerDiscountPct: [5, [Validators.required, Validators.min(0), Validators.max(100)]],
    frequentCustomerMinOrders: [3, [Validators.required, Validators.min(1)]],
    enabled: [true],
  });

  ngOnInit(): void {
    this.service.settings().subscribe((s) => this.patch(s));
  }

  save(): void {
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.service
      .update({ ...v, rangeStart: `${v.rangeStart}:00`, rangeEnd: `${v.rangeEnd}:00` })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe((s) => {
        this.patch(s);
        this.notify.success('Configuración guardada');
      });
  }

  private patch(s: DiscountSettings): void {
    this.current.set(s);
    this.form.patchValue({ ...s, rangeStart: toInputDateTime(s.rangeStart), rangeEnd: toInputDateTime(s.rangeEnd) });
  }
}
