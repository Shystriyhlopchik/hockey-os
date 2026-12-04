import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
@Component({
  selector: 'app-registration-controls',
  standalone: true,
  template: `
    <button type="button" class="btn compact secondary" [disabled]="busy()" (click)="edited.emit()">
      {{ active() ? 'Заявка · № ' + number() : 'Восстановить заявку' }}
    </button>
    @if (active()) {
      <button
        type="button"
        class="btn compact secondary"
        [disabled]="busy()"
        (click)="withdrawn.emit()"
      >
        Отзаявить
      </button>
    }
  `,
  styles: [':host {display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;}'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationControls {
  readonly active = input(true);
  readonly number = input.required<number>();
  readonly busy = input(false);
  readonly edited = output<void>();
  readonly withdrawn = output<void>();
}
