import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { PlayerAvatar } from '../../components/player-avatar/player-avatar';
import { PlayerCard } from '../../components/player-card/player-card';
import { TeamLink } from '../../components/team-link/team-link';
import { MatchCard } from '../../components/match-card/match-card';
import { ProfileMetrics } from '../../components/profile-metrics/profile-metrics';
import { GoalieTable } from '../../components/goalie-table/goalie-table';
import { createLeagueApi } from '../../core/api/league-api';
import type { LeagueMatch, PlayerStat } from '../../core/models/league';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { playerTotals } from '../profiles/profile-data';
import { formatGoalieTime } from '../../../../shared/goalie-statistics.js';
interface Appearance {
  match: LeagueMatch;
  stat: PlayerStat;
}
interface AppearanceState {
  loading: boolean;
  rows: Appearance[];
  error: string;
}
@Component({
  selector: 'app-players-page',
  standalone: true,
  imports: [
    PlayerAvatar,
    PlayerCard,
    TeamLink,
    MatchCard,
    ProfileMetrics,
    FormsModule,
    RouterLink,
    GoalieTable,
  ],
  templateUrl: './players-page.html',
  styleUrl: './players-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayersPage {
  protected readonly vm = inject(LEAGUE_STATE);
  private readonly api = createLeagueApi();
  protected readonly view = signal<'skaters' | 'goalies'>('skaters');
  protected readonly layout = signal<'cards' | 'table'>('cards');
  protected readonly reload = signal(0);
  protected readonly skaters = computed(() =>
    this.vm.stats().filter((row) => row.position !== 'G'),
  );
  protected readonly goalies = computed(() =>
    this.vm
      .tournamentStats()
      .filter(
        (row) =>
          row.position === 'G' &&
          (!this.vm.teamFilter() || row.teamId === this.vm.teamFilter()) &&
          row.name.toLowerCase().includes(this.vm.search().toLowerCase()),
      ),
  );
  protected readonly catalog = computed(() =>
    this.view() === 'goalies' ? this.goalies() : this.skaters(),
  );
  protected readonly allStats = computed(() =>
    this.vm
      .data()
      .stats.filter((row) => row.playerId === this.vm.player()?.id)
      .sort((a, b) => b.tournamentId - a.tournamentId || a.teamId - b.teamId),
  );
  protected readonly selectedStats = computed(() =>
    this.allStats().filter((row) => row.tournamentId === this.vm.tournament()?.id),
  );
  protected readonly summary = computed(() => playerTotals(this.selectedStats()));
  protected readonly profileRegistration = computed(() => this.currentRegistrations().at(0));
  protected readonly currentRegistrations = computed(() =>
    this.vm
      .data()
      .registrations.filter(
        (r) => r.playerId === this.vm.player()?.id && r.tournamentId === this.vm.tournament()?.id,
      ),
  );
  protected readonly metrics = computed(() => {
    const s = this.summary();
    return this.vm.player()?.position === 'G'
      ? [
          { label: 'Игры', value: s.games },
          {
            label: 'Время на льду',
            value: s.goalieTracked ? formatGoalieTime(s.goalieSeconds) : '—',
          },
          { label: 'Пропущено', value: s.goalsAgainst ?? '—' },
          {
            label: 'КН',
            value:
              s.goalsAgainstAverage == null
                ? '—'
                : s.goalsAgainstAverage.toLocaleString('ru-RU', { maximumFractionDigits: 2 }),
          },
        ]
      : [
          { label: 'Игры', value: s.games },
          { label: 'Шайбы', value: s.goals },
          { label: 'Передачи', value: s.assists },
          { label: 'Очки', value: s.points },
          {
            label: 'Очки за игру',
            value: s.pointsPerGame.toLocaleString('ru-RU', { maximumFractionDigits: 2 }),
          },
          { label: 'Штраф, мин', value: s.penaltyMinutes },
        ];
  });
  private readonly appearanceRequest = computed(() => ({
    id: this.vm.player()?.id || 0,
    reload: this.reload(),
  }));
  protected readonly appearanceState = toSignal(
    toObservable(this.appearanceRequest).pipe(
      switchMap(({ id }) =>
        !id
          ? of<AppearanceState>({ loading: false, rows: [], error: '' })
          : this.api.request$<{ matches: Appearance[] }>('players/' + id + '/matches').pipe(
              map((result) => ({ loading: false, rows: result.matches, error: '' })),
              catchError((error) =>
                of<AppearanceState>({ loading: false, rows: [], error: error.message }),
              ),
              startWith<AppearanceState>({ loading: true, rows: [], error: '' }),
            ),
      ),
    ),
    { initialValue: { loading: false, rows: [], error: '' } as AppearanceState },
  );
  protected readonly appearances = computed(() =>
    this.appearanceState().rows.filter(
      (row) => row.match.tournamentId === this.vm.tournament()?.id,
    ),
  );
  protected retry() {
    this.reload.update((value) => value + 1);
  }
  protected team(id: number) {
    return this.vm.data().teams.find((t) => t.id === id);
  }
  protected cardPlayer(row: PlayerStat) {
    return (
      this.vm.data().players.find((p) => p.id === row.playerId) || {
        id: row.playerId,
        name: row.name,
        position: row.position,
        photoUrl: row.photoUrl,
      }
    );
  }
  protected number(row: PlayerStat) {
    return this.vm
      .data()
      .registrations.find(
        (r) =>
          r.playerId === row.playerId &&
          r.teamId === row.teamId &&
          r.tournamentId === row.tournamentId,
      )?.number;
  }
}
