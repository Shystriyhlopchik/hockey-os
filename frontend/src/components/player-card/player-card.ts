import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlayerAvatar } from '../player-avatar/player-avatar';
import { TeamLink } from '../team-link/team-link';
import type { PlayerStat, Team } from '../../core/models/league';
@Component({
  selector: 'app-player-card',
  standalone: true,
  imports: [RouterLink, PlayerAvatar, TeamLink],
  templateUrl: './player-card.html',
  styleUrl: './player-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerCard {
  readonly player = input.required<{
    id: number;
    name: string;
    position: string;
    photoUrl?: string | null;
    birthYear?: string;
  }>();
  readonly number = input<number>();
  readonly captain = input('');
  readonly featured = input(false);
  readonly team = input<Team>();
  readonly tournamentId = input<number>();
  readonly stats =
    input<
      Pick<
        PlayerStat,
        | 'games'
        | 'goals'
        | 'assists'
        | 'points'
        | 'penaltyMinutes'
        | 'goalieSeconds'
        | 'goalieTracked'
        | 'goalsAgainst'
      >
    >();
  protected readonly positions: Record<string, string> = {
    G: 'Вратарь',
    D: 'Защитник',
    F: 'Нападающий',
  };
}
