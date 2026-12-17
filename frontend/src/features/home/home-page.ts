import { BirthdayList } from '../../components/birthday-list/birthday-list';
import { NewsPreview } from '../../components/news-preview/news-preview';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { MatchCarousel } from '../../components/match-carousel/match-carousel';
import { SectionHeading } from '../../components/section-heading/section-heading';
import { StandingsTable } from '../../components/standings-table/standings-table';
import { LeaderBoard } from '../../components/leader-board/leader-board';
import { homeSummary } from './home-summary';
import { PartnerShowcase } from '../../components/partner-showcase/partner-showcase';
import { HOME_PARTNERS } from './home-partners';
import { HOME_ARENA } from './home-arena';
import { ArenaShowcase } from '../../components/arena-showcase/arena-showcase';
@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    MatchCarousel,
    SectionHeading,
    StandingsTable,
    LeaderBoard,
    PartnerShowcase,
    NewsPreview,
    BirthdayList,
    ArenaShowcase,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly partners = HOME_PARTNERS;
  protected readonly summary = computed(() =>
    homeSummary(this.vm.matches(), this.vm.tournamentStats(), this.vm.tournamentTeams().length),
  );
  protected readonly arena = HOME_ARENA;
}
