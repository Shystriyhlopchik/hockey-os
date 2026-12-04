import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LeagueMatch, Team } from '../../core/models/league';
import { matchDate, matchTime } from '../../core/format/match-format';
import { nearestArenaMatch } from '../../features/calendar/match-calendar';
import { PhotoGallery } from '../photo-gallery/photo-gallery';
import { TeamBadge } from '../team-badge/team-badge';
import { Arena } from './arena';

@Component({
  selector: 'app-arena-showcase',
  standalone: true,
  imports: [RouterLink, PhotoGallery, TeamBadge],
  templateUrl: './arena-showcase.html',
  styleUrl: './arena-showcase.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArenaShowcase {
  readonly arena = input.required<Arena>();
  readonly matches = input.required<readonly LeagueMatch[]>();
  readonly teams = input.required<readonly Team[]>();
  readonly tournaments =
    input.required<readonly { id: number; seasonId: number; status: string; name: string }[]>();

  protected readonly next = computed(() =>
    nearestArenaMatch(this.matches(), this.tournaments(), this.arena().venueAliases),
  );
  protected readonly home = computed(() =>
    this.teams().find((team) => team.id === this.next()?.homeTeamId),
  );
  protected readonly away = computed(() =>
    this.teams().find((team) => team.id === this.next()?.awayTeamId),
  );
  protected readonly tournamentName = computed(
    () =>
      this.tournaments().find((tournament) => tournament.id === this.next()?.tournamentId)?.name ||
      '',
  );
  protected readonly routeUrl = computed(
    () =>
      'https://yandex.ru/maps/?mode=routes&rtt=auto&rtext=~' +
      encodeURIComponent(this.arena().address),
  );
  protected readonly date = (value: string | null) =>
    matchDate(value, { day: 'numeric', month: 'long', weekday: 'short' });
  protected readonly time = matchTime;
}
