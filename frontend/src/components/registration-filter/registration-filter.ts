import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
@Component({
  selector: 'app-registration-filter',
  standalone: true,
  template: `<div class="tabs" role="group" aria-label="Статус заявок">
    <button
      type="button"
      [class.active]="value() === 'active'"
      [attr.aria-pressed]="value() === 'active'"
      (click)="changed.emit('active')"
    >
      Действующие
    </button>
    <button
      type="button"
      [class.active]="value() === 'inactive'"
      [attr.aria-pressed]="value() === 'inactive'"
      (click)="changed.emit('inactive')"
    >
      Отзаявленные
    </button>
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationFilter {
  readonly value = input<'active' | 'inactive'>('active');
  readonly changed = output<'active' | 'inactive'>();
}
