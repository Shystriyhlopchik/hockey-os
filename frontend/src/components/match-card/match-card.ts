import { TeamLink } from '../team-link/team-link';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LeagueMatch, Team } from '../../core/models/league';
import { matchDate, matchTime } from '../../core/format/match-format';
import { ScheduleStatus } from '../schedule-status/schedule-status';
import { hasPublicSchedule } from '../../features/calendar/schedule-status';
@Component({
  selector: 'app-match-card',
  standalone: true,
  imports: [RouterLink, ScheduleStatus, TeamLink],
  templateUrl: './match-card.html',
  styleUrl: './match-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchCard {
  readonly match = input.required<LeagueMatch>();
  readonly teams = input.required<readonly Team[]>();
  readonly tournamentName = input('');
  readonly office = input(false);
  protected readonly home = computed(() =>
    this.teams().find((team) => team.id === this.match().homeTeamId),
  );
  protected readonly away = computed(() =>
    this.teams().find((team) => team.id === this.match().awayTeamId),
  );
  protected readonly showSchedule = computed(
    () => this.office() || hasPublicSchedule(this.match()),
  );
  protected readonly date = matchDate;
  protected readonly time = matchTime;
}
