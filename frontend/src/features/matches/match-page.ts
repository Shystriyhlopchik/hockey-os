import { TeamLink } from '../../components/team-link/team-link';
import { goalSituationLabel, penaltyStart } from '../../../../shared/protocol-details.js';
import { PlayerLink } from '../../components/player-link/player-link';
import { OfficialCrew } from '../../components/official-crew/official-crew';
import { chronologicalGoals, sortRoster } from '../protocol/protocol-order';
import { ScheduleStatus } from '../../components/schedule-status/schedule-status';
import { hasPublicSchedule } from '../calendar/schedule-status';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATE } from '../../core/state/league-state';
@Component({
  selector: 'app-match-page',
  standalone: true,
  imports: [ScheduleStatus, RouterLink, PlayerLink, OfficialCrew, TeamLink],
  styles: [
    '.watch{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;padding:20px;gap:12px;background:linear-gradient(110deg,#35212b,#191f26);border-left:3px solid var(--accent);margin:18px 0;font:500 22px Oswald,sans-serif}@media print{.watch{display:none}}',
  ],
  templateUrl: './match-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchPage {
  protected readonly goalSituationLabel = goalSituationLabel;
  protected readonly penaltyStart = penaltyStart;
  protected readonly hasPublicSchedule = hasPublicSchedule;
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly goals = computed(() =>
    chronologicalGoals<any>(this.vm.detail()?.protocol?.goals || []),
  );
  protected readonly rosters = computed(() => [
    {
      teamId: this.vm.detail()?.match.homeTeamId,
      rows: sortRoster<any>(this.vm.detail()?.protocol?.homeRoster || []),
    },
    {
      teamId: this.vm.detail()?.match.awayTeamId,
      rows: sortRoster<any>(this.vm.detail()?.protocol?.awayRoster || []),
    },
  ]);
}
