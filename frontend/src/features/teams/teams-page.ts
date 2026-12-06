import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TeamBadge } from '../../components/team-badge/team-badge';
import { PlayerCard } from '../../components/player-card/player-card';
import { MatchCard } from '../../components/match-card/match-card';
import { ProfileMetrics } from '../../components/profile-metrics/profile-metrics';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { rosterCards, teamMatches } from '../profiles/profile-data';
@Component({
  selector: 'app-teams-page',
  standalone: true,
  imports: [TeamBadge, PlayerCard, MatchCard, ProfileMetrics, FormsModule, RouterLink],
  templateUrl: './teams-page.html',
  styleUrl: './teams-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamsPage {
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly matchStatus = signal<'completed' | 'scheduled'>('completed');
  protected readonly photoError = signal<string | null>(null);
  protected readonly roster = computed(() =>
    rosterCards(this.vm.data(), this.vm.team()?.id || 0, this.vm.tournament()?.id || 0),
  );
  protected readonly games = computed(() =>
    teamMatches(
      this.vm.data().matches,
      this.vm.team()?.id || 0,
      this.vm.tournament()?.id || 0,
      this.matchStatus(),
    ),
  );
  protected readonly selectedStanding = computed(() =>
    this.vm.standings().find((row) => row.teamId === this.vm.team()?.id),
  );
  protected readonly metrics = computed(() => {
    const s = this.selectedStanding();
    return [
      { label: 'Матчи', value: s?.played || 0 },
      { label: 'Победы', value: s?.wins || 0 },
      { label: 'Ничьи', value: s?.draws || 0 },
      { label: 'Поражения', value: s?.losses || 0 },
      { label: 'Шайбы', value: (s?.goalsFor || 0) + ' : ' + (s?.goalsAgainst || 0) },
      { label: 'Очки', value: s?.points || 0 },
    ];
  });
  protected selectSeason(id: number) {
    this.vm.selectSeason(id);
    const first = this.availableTournaments()[0];
    if (first) this.vm.selectTournament(first.id);
  }
  protected readonly availableTournaments = computed(() =>
    this.vm.team()
      ? this.vm.tournaments().filter((t) => t.teamIds.includes(this.vm.team()!.id))
      : this.vm.tournaments(),
  );
}
