import { ChangeDetectionStrategy, Component, input } from '@angular/core';
@Component({
  selector: 'app-profile-metrics',
  standalone: true,
  template: `<dl>
    @for (item of items(); track item.label) {
      <div>
        <dt>{{ item.label }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    }
  </dl>`,
  styles: [
    `
      :host {
        display: block;
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
        gap: 1px;
        margin: 0;
        background: var(--border);
        border: 1px solid var(--border);
      }
      div {
        background: var(--surface);
        padding: 18px;
      }
      dt {
        font-size: 11px;
        color: var(--muted);
      }
      dd {
        font:
          500 32px Oswald,
          sans-serif;
        margin: 7px 0 0;
      }
      @media (max-width: 500px) {
        dl {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        div {
          padding: 14px;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileMetrics {
  readonly items = input.required<readonly { label: string; value: string | number }[]>();
}
