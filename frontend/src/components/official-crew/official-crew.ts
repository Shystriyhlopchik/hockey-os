import { ChangeDetectionStrategy, Component, computed, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { officialCrew, officialKey } from '../../../../shared/protocol-details.js';
@Component({
  selector: 'app-official-crew',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './official-crew.html',
  styleUrl: './official-crew.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfficialCrew {
  readonly protocol = input.required<any>();
  private readonly vm = inject(LEAGUE_STATE);
  protected readonly crew = computed(() => {
    const ids = new Map(
      this.vm.current().officials.map((person) => [officialKey(person.name), person.id]),
    );
    return officialCrew(this.protocol()).map((row) => ({
      ...row,
      id: ids.get(officialKey(row.name)),
    }));
  });
}
