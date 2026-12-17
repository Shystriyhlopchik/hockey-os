import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { OFFICIAL_ROLES } from '../../../../shared/protocol-details.js';
import { LEAGUE_STATE } from '../../core/state/league-state';
import type { LeagueOfficial } from '../../core/models/league';
import { PlayerAvatar } from '../../components/player-avatar/player-avatar';

@Component({
  selector: 'app-officials-page',
  imports: [FormsModule, RouterLink, PlayerAvatar],
  templateUrl: './officials-page.html',
  styleUrl: './officials-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfficialsPage {
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly roles = [['referee', 'Главный судья'] as const, ...OFFICIAL_ROLES];
  protected readonly profile = computed(() =>
    this.vm.data().officials.find((p) => p.id === this.vm.entityId()),
  );
  protected readonly people = computed(() =>
    this.vm.current().officials.filter((p) => p.active || this.vm.isOffice()),
  );
  protected readonly matches = computed(() => {
    const games = new Map(this.profile()?.games.map((g) => [g.matchId, g.roles]));
    return this.vm
      .data()
      .matches.filter((m) => games.has(m.id))
      .map((m) => ({ match: m, roles: this.labels(games.get(m.id) ?? []) }))
      .sort((a, b) => (b.match.startsAt ?? '').localeCompare(a.match.startsAt ?? ''));
  });
  protected readonly editing = signal<number | null>(null);
  protected readonly selected = signal<string[]>([]);
  protected readonly name = signal('');
  protected readonly active = signal(true);
  protected positions(keys: string[]) {
    const field = ['referee', 'referee2', 'linesman1', 'linesman2'];
    if (!field.every((key) => keys.includes(key))) return this.labels(keys);
    const others = this.labels(keys.filter((key) => !field.includes(key)));
    return others ? 'Судья в поле · ' + others : 'Судья в поле';
  }
  protected labels(keys: string[]) {
    return this.roles
      .filter(([key]) => keys.includes(key))
      .map(([, label]) => label)
      .join(' · ');
  }
  protected edit(person?: LeagueOfficial) {
    this.name.set(person?.name ?? '');
    this.selected.set(person?.roles ?? []);
    this.active.set(person?.active ?? true);
    this.editing.set(person?.id ?? 0);
  }
  protected toggle(key: string) {
    this.selected.update((list) =>
      list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
    );
  }
  protected save() {
    const id = this.editing();
    void this.vm.run(async () => {
      await this.vm.request('workspace/officials' + (id ? '/' + id : ''), id ? 'PATCH' : 'POST', {
        name: this.name(),
        roles: this.selected(),
        active: this.active(),
        tournamentId: this.vm.tournament()?.id,
      });
      this.editing.set(null);
      await this.vm.refresh();
    });
  }
}
