import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { PlayerAvatar } from '../player-avatar/player-avatar';
import { SectionHeading } from '../section-heading/section-heading';
import { TeamLink } from '../team-link/team-link';

@Component({
  selector: 'app-birthday-list',
  imports: [RouterLink, PlayerAvatar, SectionHeading, TeamLink],
  templateUrl: './birthday-list.html',
  styleUrl: './birthday-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BirthdayList {
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly players = computed(() => {
    const { birthdayIds, players, tournaments, registrations } = this.vm.data();
    const active = new Set(tournaments.filter((t) => t.status === 'active').map((t) => t.id));
    const ids = new Set(birthdayIds);
    return players
      .filter((p) => ids.has(p.id))
      .map((player) => ({
        player,
        teams: registrations.filter((r) => r.playerId === player.id && active.has(r.tournamentId)),
      }));
  });
}
