import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LEAGUE_STATE } from '../../core/state/league-state';

@Component({
  selector: 'app-official-select',
  imports: [FormsModule],
  templateUrl: './official-select.html',
  styleUrl: './official-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfficialSelect {
  readonly position = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input('');
  readonly valueChange = output<string>();
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly adding = signal(false);
  protected readonly name = signal('');
  protected readonly options = computed(() => {
    const people = this.vm.work().officials.filter((p) => p.active);
    const recommended = people.filter((p) => p.roles.includes(this.position()));
    const others = people.filter((p) => !p.roles.includes(this.position()));
    return {
      recommended,
      others,
      legacy: this.value() && !people.some((p) => p.name === this.value()),
    };
  });
  protected create() {
    const match = this.vm.detail().match;
    void this.vm.run(async () => {
      const person = await this.vm.request<{ name: string }>('workspace/officials', 'POST', {
        name: this.name(),
        roles: [this.position()],
        tournamentId: match.tournamentId,
      });
      if (this.vm.detail()?.match.id === match.id && this.vm.section() === 'protocol')
        this.valueChange.emit(person.name);
      this.adding.set(false);
      this.name.set('');
      await this.vm.refresh();
    }, 'Профиль добавлен. Сохраните изменения в протоколе');
  }
}
